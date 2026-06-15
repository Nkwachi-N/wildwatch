const Redis = require('ioredis')
const path = require('path')
require('dotenv').config()

// ── Lazy Redis client ────────────────────────────────────────────────────────
let redis = null
let redisAvailable = false

const getClient = () => {
  if (!redis) {
    redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 3) {
          redisAvailable = false
          console.warn('Redis unavailable after retries — switching to DLQ mode')
          return null
        }
        return Math.min(times * 200, 1000)
      },
    })

    redis.on('connect', () => {
      redisAvailable = true
      console.log('Redis connected')
      // When Redis comes back, attempt to replay pending events
      replayFailedEvents()
    })

    redis.on('error', (err) => {
      redisAvailable = false
      console.warn('Redis connection error:', err.message)
    })

    redis.on('close', () => {
      redisAvailable = false
    })
  }
  return redis
}

// ── Write failed event to Dead Letter Queue ──────────────────────────────────
const writeToDLQ = (channel, data, error) => {
  try {
    // Require db here to avoid circular dependency at module load time
    const { db } = require('../db/database')
    const stmt = db.prepare(`
      INSERT INTO failed_events (channel, payload, error, status)
      VALUES (?, ?, ?, 'PENDING')
    `)
    stmt.run(channel, JSON.stringify(data), error?.message || 'Unknown error')
    console.log(`Event written to DLQ → ${channel} | incident: ${data.incidentId}`)
  } catch (dlqErr) {
    console.error('Failed to write to DLQ:', dlqErr.message)
  }
}

// ── Replay pending events from DLQ when Redis reconnects ────────────────────
const replayFailedEvents = async () => {
  try {
    const { db } = require('../db/database')
    const pending = db.prepare(`
      SELECT * FROM failed_events
      WHERE status = 'PENDING'
      ORDER BY created_at ASC
      LIMIT 50
    `).all()

    if (pending.length === 0) return
    console.log(`Replaying ${pending.length} failed events from DLQ...`)

    for (const event of pending) {
      try {
        // Mark as retrying
        db.prepare(`
          UPDATE failed_events
          SET status = 'RETRYING',
              retry_count = retry_count + 1,
              last_attempted_at = datetime('now')
          WHERE id = ?
        `).run(event.id)

        const client = getClient()
        await client.publish(event.channel, event.payload)

        // Mark as delivered
        db.prepare(`
          UPDATE failed_events SET status = 'DELIVERED'
          WHERE id = ?
        `).run(event.id)

        console.log(`Replayed event → ${event.channel}`)

      } catch (replayErr) {
        // If retry count exceeds 5, mark as dead
        db.prepare(`
          UPDATE failed_events
          SET status = CASE WHEN retry_count >= 5 THEN 'DEAD' ELSE 'PENDING' END,
              error = ?
          WHERE id = ?
        `).run(replayErr.message, event.id)

        console.warn(`Failed to replay event ${event.id}:`, replayErr.message)
      }
    }
  } catch (err) {
    console.error('DLQ replay error:', err.message)
  }
}

// ── Main publish function ────────────────────────────────────────────────────
const publish = async (channel, data) => {
  const client = getClient()

  try {
    // Attempt to connect if not already
    if (client.status === 'wait' || client.status === 'close') {
      await client.connect().catch(() => {})
    }

    await client.publish(channel, JSON.stringify(data))
    console.log(`Event published → ${channel} | incident: ${data.incidentId}`)

  } catch (err) {
    console.warn(`Publish failed → ${channel}:`, err.message)
    // ── Fallback: write to Dead Letter Queue ──
    writeToDLQ(channel, data, err)
  }
}

// ── Export ───────────────────────────────────────────────────────────────────
module.exports = { publish, replayFailedEvents }

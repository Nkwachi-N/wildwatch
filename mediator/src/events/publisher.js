const Redis = require('ioredis')
require('dotenv').config()

let redis = null

const getClient = () => {
  if (!redis) {
    redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 3) {
          console.warn('Redis unavailable — mediator cannot publish commands')
          return null
        }
        return Math.min(times * 200, 1000)
      },
    })

    redis.on('connect', () => console.log('Mediator publisher connected to Redis'))
    redis.on('error', (err) => console.warn('Mediator publisher error:', err.message))
  }
  return redis
}

const publish = async (channel, data) => {
  const client = getClient()
  try {
    if (client.status === 'wait' || client.status === 'close') {
      await client.connect().catch(() => {})
    }
    await client.publish(channel, JSON.stringify(data))
    console.log(`Mediator published → ${channel} | incident: ${data.incidentId}`)
  } catch (err) {
    console.error(`Mediator publish failed → ${channel}:`, err.message)
    throw err
  }
}

module.exports = { publish }

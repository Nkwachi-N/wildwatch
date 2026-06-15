const Redis = require('ioredis')
require('dotenv').config()

// ── Channels the mediator listens on ─────────────────────────────────────────
const CHANNELS = [
  'incident.created',        // from gateway — starts workflow
  'processor.incident.done', // from incident processor
  'processor.classify.done', // from classification processor — Last Participant ACK
  'processor.notify.done',   // from notification processor
  'processor.step.failed',   // from any processor on error
]

const createSubscriber = (handlers) => {
  const subscriber = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    retryStrategy: (times) => {
      console.warn(`Mediator subscriber reconnecting... attempt ${times}`)
      return Math.min(times * 500, 5000)
    },
  })

  subscriber.on('connect', () => {
    console.log('Mediator subscriber connected to Redis')
    subscriber.subscribe(...CHANNELS, (err, count) => {
      if (err) {
        console.error('Failed to subscribe to channels:', err.message)
        return
      }
      console.log(`Mediator subscribed to ${count} channels: ${CHANNELS.join(', ')}`)
    })
  })

  subscriber.on('message', (channel, message) => {
    try {
      const data = JSON.parse(message)
      console.log(`Mediator received ← ${channel} | incident: ${data.incidentId}`)

      const handler = handlers[channel]
      if (handler) {
        handler(data)
      } else {
        console.warn(`No handler registered for channel: ${channel}`)
      }
    } catch (err) {
      console.error(`Failed to process message on ${channel}:`, err.message)
    }
  })

  subscriber.on('error', (err) => {
    console.warn('Mediator subscriber error:', err.message)
  })

  return subscriber
}

module.exports = { createSubscriber }

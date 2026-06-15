const Redis = require('ioredis')
require('dotenv').config()

const createSubscriber = (handlers) => {
  const subscriber = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    retryStrategy: (times) => {
      console.warn(`Incident processor subscriber reconnecting... attempt ${times}`)
      return Math.min(times * 500, 5000)
    },
  })

  subscriber.on('connect', () => {
    console.log('Incident processor subscriber connected to Redis')
    subscriber.subscribe('processor.incident.run', (err) => {
      if (err) {
        console.error('Failed to subscribe to processor.incident.run:', err.message)
        return
      }
      console.log('Incident processor subscribed to processor.incident.run')
    })
  })

  subscriber.on('message', (channel, message) => {
    try {
      const data = JSON.parse(message)
      console.log(`Incident processor received ← ${channel} | incident: ${data.incidentId}`)
      const handler = handlers[channel]
      if (handler) handler(data)
    } catch (err) {
      console.error(`Failed to process message on ${channel}:`, err.message)
    }
  })

  subscriber.on('error', (err) => {
    console.warn('Incident processor subscriber error:', err.message)
  })

  return subscriber
}

module.exports = { createSubscriber }

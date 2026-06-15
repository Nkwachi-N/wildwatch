const Redis = require('ioredis')
require('dotenv').config()

const createSubscriber = (handlers) => {
  const subscriber = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    retryStrategy: (times) => {
      console.warn(`Notification processor subscriber reconnecting... attempt ${times}`)
      return Math.min(times * 500, 5000)
    },
  })

  subscriber.on('connect', () => {
    console.log('Notification processor subscriber connected to Redis')
    subscriber.subscribe('processor.notify.run', (err) => {
      if (err) {
        console.error('Failed to subscribe to processor.notify.run:', err.message)
        return
      }
      console.log('Notification processor subscribed to processor.notify.run')
    })
  })

  subscriber.on('message', (channel, message) => {
    try {
      const data = JSON.parse(message)
      console.log(`Notification processor received ← ${channel} | incident: ${data.incidentId}`)
      const handler = handlers[channel]
      if (handler) handler(data)
    } catch (err) {
      console.error(`Failed to process message on ${channel}:`, err.message)
    }
  })

  subscriber.on('error', (err) => {
    console.warn('Notification processor subscriber error:', err.message)
  })

  return subscriber
}

module.exports = { createSubscriber }

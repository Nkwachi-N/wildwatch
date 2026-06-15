const Redis = require('ioredis')
require('dotenv').config()

const createSubscriber = (handlers) => {
  const subscriber = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    retryStrategy: (times) => {
      console.warn(`Classification processor subscriber reconnecting... attempt ${times}`)
      return Math.min(times * 500, 5000)
    },
  })

  subscriber.on('connect', () => {
    console.log('Classification processor subscriber connected to Redis')
    subscriber.subscribe('processor.classify.run', (err) => {
      if (err) {
        console.error('Failed to subscribe to processor.classify.run:', err.message)
        return
      }
      console.log('Classification processor subscribed to processor.classify.run')
    })
  })

  subscriber.on('message', (channel, message) => {
    try {
      const data = JSON.parse(message)
      console.log(`Classification processor received ← ${channel} | incident: ${data.incidentId}`)
      const handler = handlers[channel]
      if (handler) handler(data)
    } catch (err) {
      console.error(`Failed to process message on ${channel}:`, err.message)
    }
  })

  subscriber.on('error', (err) => {
    console.warn('Classification processor subscriber error:', err.message)
  })

  return subscriber
}

module.exports = { createSubscriber }

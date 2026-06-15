const { createSubscriber } = require('./events/subscriber')
const { notifyIncident } = require('./processor')

const handlers = {
  'processor.notify.run': (data) => notifyIncident(data),
}

createSubscriber(handlers)

console.log('Notification Processor running — waiting for processor.notify.run')

const { createSubscriber } = require('./events/subscriber')
const { classifyIncident } = require('./processor')

const handlers = {
  'processor.classify.run': (data) => classifyIncident(data),
}

createSubscriber(handlers)

console.log('Classification Processor running — waiting for processor.classify.run')

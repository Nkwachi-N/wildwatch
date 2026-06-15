const { createSubscriber } = require('./events/subscriber')
const { processIncident } = require('./processor')

const handlers = {
  'processor.incident.run': (data) => processIncident(data),
}

createSubscriber(handlers)

console.log('Incident Processor running — waiting for processor.incident.run')

const { initialise } = require('./db/database')
const { createSubscriber } = require('./events/subscriber')
const {
  startWorkflow,
  onIncidentProcessed,
  onClassified,
  onNotified,
  onStepFailed,
} = require('./orchestrator')

// ── Map Redis channels to orchestrator handlers ───────────────────────────────
const handlers = {
  'incident.created':        (data) => startWorkflow(data),
  'processor.incident.done': (data) => onIncidentProcessed(data),
  'processor.classify.done': (data) => onClassified(data),
  'processor.notify.done':   (data) => onNotified(data),
  'processor.step.failed':   (data) => onStepFailed(data),
}

// ── Boot ──────────────────────────────────────────────────────────────────────
initialise()
createSubscriber(handlers)

console.log('WildWatch Mediator running — waiting for events')

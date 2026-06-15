const { db } = require('./db/database')
const { publish } = require('./events/publisher')

const MAX_RETRIES = 3

// ── Workflow step names ───────────────────────────────────────────────────────
const STEPS = {
  INCIDENT_PROCESSING: 'INCIDENT_PROCESSING',
  CLASSIFYING:         'CLASSIFYING',
  NOTIFYING:           'NOTIFYING',
  COMPLETE:            'COMPLETE',
  FAILED:              'FAILED',
}

// ── Channel each step dispatches to ──────────────────────────────────────────
const STEP_CHANNEL = {
  [STEPS.INCIDENT_PROCESSING]: 'processor.incident.run',
  [STEPS.CLASSIFYING]:         'processor.classify.run',
  [STEPS.NOTIFYING]:           'processor.notify.run',
}

// ── Start a new workflow on incident.created ──────────────────────────────────
const startWorkflow = async (data) => {
  const { incidentId } = data

  // Idempotency guard — Redis Pub/Sub can occasionally deliver duplicates
  const existing = db.prepare(`SELECT id FROM workflows WHERE incident_id = ?`).get(incidentId)
  if (existing) {
    console.warn(`Workflow already exists for ${incidentId} — skipping duplicate event`)
    return
  }

  db.prepare(`
    INSERT INTO workflows (incident_id, status, current_step)
    VALUES (?, ?, ?)
  `).run(incidentId, STEPS.INCIDENT_PROCESSING, STEPS.INCIDENT_PROCESSING)

  console.log(`Workflow created for ${incidentId} — dispatching to incident processor`)

  await dispatchStep(incidentId, STEPS.INCIDENT_PROCESSING, data)
}

// ── Dispatch a step: publish command to the responsible processor ─────────────
const dispatchStep = async (incidentId, step, payload = {}) => {
  updateWorkflow(incidentId, { status: step, current_step: step })

  const channel = STEP_CHANNEL[step]
  if (!channel) return

  try {
    await publish(channel, { incidentId, ...payload })
  } catch (err) {
    // Publish failed — treat as a step failure and apply retry logic
    await handleStepFailed({ incidentId, step, error: err.message })
  }
}

// ── Handle: incident processor reports done ───────────────────────────────────
const onIncidentProcessed = async (data) => {
  const { incidentId } = data
  const workflow = getWorkflow(incidentId)

  if (!workflow || workflow.status !== STEPS.INCIDENT_PROCESSING) {
    console.warn(`Unexpected incident.done for ${incidentId} (status: ${workflow?.status})`)
    return
  }

  console.log(`Incident processor done for ${incidentId} — dispatching to classification processor`)
  resetRetries(incidentId)
  await dispatchStep(incidentId, STEPS.CLASSIFYING, data)
}

// ── Handle: classification processor reports done (Last Participant Support) ──
// This is the final ACK before we consider the core pipeline complete.
// The mediator marks the workflow as notifying only after this commit.
const onClassified = async (data) => {
  const { incidentId } = data
  const workflow = getWorkflow(incidentId)

  if (!workflow || workflow.status !== STEPS.CLASSIFYING) {
    console.warn(`Unexpected classify.done for ${incidentId} (status: ${workflow?.status})`)
    return
  }

  console.log(`Classification done for ${incidentId} — Last Participant ACK received`)
  resetRetries(incidentId)

  // Broadcast that the incident has been classified — admin app and other
  // subscribers can react to this without knowing about internal pipeline steps
  await publish('incident.classified', { incidentId, ...data }).catch((err) => {
    console.warn(`Could not broadcast incident.classified for ${incidentId}:`, err.message)
  })

  await dispatchStep(incidentId, STEPS.NOTIFYING, data)
}

// ── Handle: notification processor reports done ───────────────────────────────
const onNotified = async (data) => {
  const { incidentId } = data
  const workflow = getWorkflow(incidentId)

  if (!workflow || workflow.status !== STEPS.NOTIFYING) {
    console.warn(`Unexpected notify.done for ${incidentId} (status: ${workflow?.status})`)
    return
  }

  console.log(`Notification done for ${incidentId} — workflow COMPLETE`)
  updateWorkflow(incidentId, { status: STEPS.COMPLETE, current_step: STEPS.COMPLETE })
}

// ── Handle: a processor reports a step failure ────────────────────────────────
const onStepFailed = async (data) => {
  const { incidentId, step, error } = data
  await handleStepFailed({ incidentId, step, error })
}

const handleStepFailed = async ({ incidentId, step, error }) => {
  const workflow = getWorkflow(incidentId)
  if (!workflow) return

  const newRetryCount = workflow.retry_count + 1
  console.warn(`Step ${step} failed for ${incidentId} (attempt ${newRetryCount}/${MAX_RETRIES}): ${error}`)

  if (newRetryCount >= MAX_RETRIES) {
    console.error(`Workflow FAILED for ${incidentId} — exhausted ${MAX_RETRIES} retries on step ${step}`)
    updateWorkflow(incidentId, {
      status: STEPS.FAILED,
      current_step: step,
      retry_count: newRetryCount,
      error,
    })
    return
  }

  updateWorkflow(incidentId, { retry_count: newRetryCount, error })
  console.log(`Retrying step ${step} for ${incidentId} (attempt ${newRetryCount + 1}/${MAX_RETRIES})`)
  await dispatchStep(incidentId, step, { incidentId })
}

// ── DB helpers ────────────────────────────────────────────────────────────────
const getWorkflow = (incidentId) =>
  db.prepare(`SELECT * FROM workflows WHERE incident_id = ?`).get(incidentId)

const updateWorkflow = (incidentId, fields) => {
  const setClauses = Object.keys(fields).map((k) => `${k} = ?`).join(', ')
  const values = Object.values(fields)
  db.prepare(`
    UPDATE workflows
    SET ${setClauses}, updated_at = datetime('now')
    WHERE incident_id = ?
  `).run(...values, incidentId)
}

const resetRetries = (incidentId) =>
  db.prepare(`UPDATE workflows SET retry_count = 0, error = NULL WHERE incident_id = ?`).run(incidentId)

// ── Exports ───────────────────────────────────────────────────────────────────
module.exports = {
  startWorkflow,
  onIncidentProcessed,
  onClassified,
  onNotified,
  onStepFailed,
}

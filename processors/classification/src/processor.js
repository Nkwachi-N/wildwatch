const Database = require('better-sqlite3')
const path = require('path')
const { publish } = require('./events/publisher')
require('dotenv').config()

const gatewayDbPath = path.resolve(__dirname, '..', process.env.GATEWAY_DB_PATH || '../../gateway/database/wildwatch.db')
const db = new Database(gatewayDbPath)
db.pragma('journal_mode = WAL')

const BERT_URL   = process.env.BERT_CLASSIFIER_URL   || 'http://localhost:8001'
const VISION_URL = process.env.VISION_CLASSIFIER_URL || 'http://localhost:8002'

// ── Main entry point ─────────────────────────────────────────────────────────
const classifyIncident = async (data) => {
  const { incidentId, description, imagePath, hasImage, hasDescription } = data

  let incident
  try {
    incident = db.prepare(`SELECT * FROM incidents WHERE id = ?`).get(incidentId)
  } catch (err) {
    await publishFailure(incidentId, err.message)
    return
  }

  if (!incident) {
    await publishFailure(incidentId, `Incident ${incidentId} not found`)
    return
  }

  // ── Run classifiers in parallel where possible ────────────────────────────
  const textTask   = hasDescription ? callBert(incidentId, description)   : Promise.resolve(null)
  const visionTask = hasImage       ? callVision(incidentId, imagePath)    : Promise.resolve(null)

  const [textResult, visionResult] = await Promise.all([textTask, visionTask])

  // ── Write results back to gateway DB ─────────────────────────────────────
  // This is the commit step. The mediator waits for our ACK only after this write.
  try {
    db.prepare(`
      UPDATE incidents SET
        ai_text_label        = ?,
        ai_text_confidence   = ?,
        ai_species_label     = ?,
        ai_species_confidence = ?,
        status               = 'ASSIGNED',
        updated_at           = datetime('now')
      WHERE id = ?
    `).run(
      textResult?.label           ?? null,
      textResult?.confidence      ?? null,
      visionResult?.species       ?? null,
      visionResult?.confidence    ?? null,
      incidentId,
    )

    db.prepare(`
      INSERT INTO status_history (incident_id, old_status, new_status, changed_by)
      VALUES (?, 'TRIAGED', 'ASSIGNED', 'classification-processor')
    `).run(incidentId)

    console.log(`Incident ${incidentId} classified and status updated: TRIAGED → ASSIGNED`)
  } catch (err) {
    console.error(`DB write failed for ${incidentId}:`, err.message)
    await publishFailure(incidentId, err.message)
    return
  }

  // ── Last Participant ACK ──────────────────────────────────────────────────
  // Only published after the DB write above succeeds.
  // The mediator will not mark the workflow complete until it receives this.
  try {
    await publish('processor.classify.done', {
      incidentId,
      textLabel:       textResult?.label          ?? null,
      textConfidence:  textResult?.confidence     ?? null,
      species:         visionResult?.species      ?? null,
      speciesConfidence: visionResult?.confidence ?? null,
      protected:       visionResult?.protected    ?? false,
    })
  } catch (err) {
    console.error(`Failed to publish Last Participant ACK for ${incidentId}:`, err.message)
  }
}

// ── Call BERT text classifier ─────────────────────────────────────────────────
const callBert = async (incidentId, text) => {
  try {
    const res = await fetch(`${BERT_URL}/classify`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ text, incident_id: incidentId }),
    })

    if (!res.ok) {
      throw new Error(`BERT service returned ${res.status}`)
    }

    const result = await res.json()
    console.log(`BERT result for ${incidentId}: ${result.label} (${result.confidence})`)
    return result
  } catch (err) {
    // Non-fatal — log and continue. Pipeline proceeds without text classification.
    console.warn(`BERT classification failed for ${incidentId}: ${err.message}`)
    return null
  }
}

// ── Call Vision classifier ────────────────────────────────────────────────────
const callVision = async (incidentId, imagePath) => {
  try {
    const res = await fetch(`${VISION_URL}/classify`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ image_path: imagePath, incident_id: incidentId }),
    })

    if (!res.ok) {
      throw new Error(`Vision service returned ${res.status}`)
    }

    const result = await res.json()
    console.log(`Vision result for ${incidentId}: ${result.species} (${result.confidence}) protected=${result.protected}`)
    return result
  } catch (err) {
    // Non-fatal — log and continue. Pipeline proceeds without species identification.
    console.warn(`Vision classification failed for ${incidentId}: ${err.message}`)
    return null
  }
}

// ── Notify mediator of failure ────────────────────────────────────────────────
const publishFailure = async (incidentId, error) => {
  try {
    await publish('processor.step.failed', {
      incidentId,
      step: 'CLASSIFYING',
      error,
    })
  } catch (err) {
    console.error(`Could not publish step failure for ${incidentId}:`, err.message)
  }
}

module.exports = { classifyIncident }

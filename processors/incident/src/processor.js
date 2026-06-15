const Database = require('better-sqlite3')
const path = require('path')
const { publish } = require('./events/publisher')
require('dotenv').config()

// ── Open gateway DB (read + write) ────────────────────────────────────────────
// The gateway owns the incidents table. This processor is the only non-gateway
// service that writes to it — solely to update status and processing metadata.
const gatewayDbPath = path.resolve(__dirname, '..', process.env.GATEWAY_DB_PATH || '../../gateway/database/wildwatch.db')
const db = new Database(gatewayDbPath)
db.pragma('journal_mode = WAL')

// ── Process a single incident ─────────────────────────────────────────────────
const processIncident = async (data) => {
  const { incidentId } = data

  let incident
  try {
    incident = db.prepare(`SELECT * FROM incidents WHERE id = ?`).get(incidentId)
  } catch (err) {
    console.error(`Failed to fetch incident ${incidentId} from gateway DB:`, err.message)
    await publishFailure(incidentId, 'INCIDENT_PROCESSING', err.message)
    return
  }

  if (!incident) {
    console.error(`Incident ${incidentId} not found in gateway DB`)
    await publishFailure(incidentId, 'INCIDENT_PROCESSING', 'Incident record not found')
    return
  }

  // ── Validation ────────────────────────────────────────────────────────────
  // Incidents must have at minimum a description or image, a type, and urgency.
  // These are enforced at the gateway too, but we re-check here for pipeline integrity.
  if (!incident.description && !incident.image_path) {
    await publishFailure(incidentId, 'INCIDENT_PROCESSING', 'Incident has neither description nor image')
    return
  }

  if (!incident.incident_type || !incident.urgency) {
    await publishFailure(incidentId, 'INCIDENT_PROCESSING', 'Incident is missing type or urgency')
    return
  }

  // ── Enrichment ────────────────────────────────────────────────────────────
  const enriched = buildEnrichedPayload(incident)

  // ── Status update: REPORTED → TRIAGED ─────────────────────────────────────
  // "TRIAGED" means the incident has been validated and is entering the AI pipeline.
  try {
    db.prepare(`
      UPDATE incidents
      SET status = 'TRIAGED', updated_at = datetime('now')
      WHERE id = ?
    `).run(incidentId)

    db.prepare(`
      INSERT INTO status_history (incident_id, old_status, new_status, changed_by)
      VALUES (?, 'REPORTED', 'TRIAGED', 'incident-processor')
    `).run(incidentId)

    console.log(`Incident ${incidentId} status updated: REPORTED → TRIAGED`)
  } catch (err) {
    console.error(`Failed to update status for ${incidentId}:`, err.message)
    await publishFailure(incidentId, 'INCIDENT_PROCESSING', err.message)
    return
  }

  // ── ACK to mediator ───────────────────────────────────────────────────────
  try {
    await publish('processor.incident.done', {
      incidentId,
      ...enriched,
    })
  } catch (err) {
    console.error(`Failed to publish processor.incident.done for ${incidentId}:`, err.message)
  }
}

// ── Build the enriched payload passed to the next pipeline step ───────────────
const buildEnrichedPayload = (incident) => {
  return {
    incidentId: incident.id,
    description: incident.description,
    imagePath: incident.image_path,
    incidentType: incident.incident_type,
    urgency: incident.urgency,
    locationText: incident.location_text,
    locationLat: incident.location_lat,
    locationLng: incident.location_lng,
    hasImage: !!incident.image_path,
    hasDescription: !!incident.description,
    hasLocation: !!(incident.location_text || (incident.location_lat && incident.location_lng)),
    expedite: incident.urgency === 'CRITICAL' || incident.urgency === 'HIGH',
  }
}

// ── Notify mediator of failure so it can retry or fail the workflow ────────────
const publishFailure = async (incidentId, step, error) => {
  try {
    await publish('processor.step.failed', { incidentId, step, error })
  } catch (err) {
    console.error(`Could not publish step failure for ${incidentId}:`, err.message)
  }
}

module.exports = { processIncident }

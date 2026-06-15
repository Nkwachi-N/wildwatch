const Database = require('better-sqlite3')
const path = require('path')
const { publish } = require('./events/publisher')
require('dotenv').config()

const gatewayDbPath = path.resolve(__dirname, '..', process.env.GATEWAY_DB_PATH || '../../gateway/database/wildwatch.db')
const db = new Database(gatewayDbPath)
db.pragma('journal_mode = WAL')

// ── Main entry point ──────────────────────────────────────────────────────────
const notifyIncident = async (data) => {
  const { incidentId, textLabel, species, protected: isProtected } = data

  let incident
  try {
    incident = db.prepare(`
      SELECT id, reporter_email, wants_updates, incident_type, urgency,
             ai_text_label, ai_species_label, anonymous
      FROM incidents WHERE id = ?
    `).get(incidentId)
  } catch (err) {
    console.error(`Failed to fetch incident ${incidentId}:`, err.message)
    await publishFailure(incidentId, err.message)
    return
  }

  if (!incident) {
    await publishFailure(incidentId, `Incident ${incidentId} not found`)
    return
  }

  // ── Determine effective urgency ───────────────────────────────────────────
  // If the AI classified this as URGENT and the original report was not already
  // CRITICAL, flag it. In production this would page an on-call responder.
  const aiLabel        = incident.ai_text_label || textLabel
  const effectiveLabel = resolveEffectiveLabel(incident.urgency, aiLabel)

  // ── Log notification intent ───────────────────────────────────────────────
  // In production: send email via SendGrid/SES, push to responder mobile app,
  // page on-call if URGENT. For MVP: structured console log as proof of concept.
  const notification = buildNotificationSummary(incident, effectiveLabel, species, isProtected)
  logNotification(notification)

  // ── Update status: ASSIGNED → IN_PROGRESS ────────────────────────────────
  try {
    db.prepare(`
      UPDATE incidents
      SET status = 'IN_PROGRESS', updated_at = datetime('now')
      WHERE id = ?
    `).run(incidentId)

    db.prepare(`
      INSERT INTO status_history (incident_id, old_status, new_status, changed_by)
      VALUES (?, 'ASSIGNED', 'IN_PROGRESS', 'notification-processor')
    `).run(incidentId)

    console.log(`Incident ${incidentId} status updated: ASSIGNED → IN_PROGRESS`)
  } catch (err) {
    console.error(`Status update failed for ${incidentId}:`, err.message)
    await publishFailure(incidentId, err.message)
    return
  }

  // ── ACK to mediator ───────────────────────────────────────────────────────
  try {
    await publish('processor.notify.done', { incidentId })
  } catch (err) {
    console.error(`Failed to publish processor.notify.done for ${incidentId}:`, err.message)
  }
}

// ── Resolve the label that should drive notification priority ─────────────────
// AI classification can escalate urgency but never de-escalate it.
// A reporter who marked CRITICAL stays CRITICAL regardless of AI output.
const URGENCY_RANK = { CRITICAL: 3, HIGH: 2, STANDARD: 1, LOW: 0 }
const AI_TO_URGENCY = { URGENT: 'CRITICAL', HIGH: 'HIGH', STANDARD: 'STANDARD' }

const resolveEffectiveLabel = (reportedUrgency, aiLabel) => {
  if (!aiLabel) return reportedUrgency
  const mapped      = AI_TO_URGENCY[aiLabel] || reportedUrgency
  const reportedRank = URGENCY_RANK[reportedUrgency] ?? 0
  const aiRank       = URGENCY_RANK[mapped]           ?? 0
  return aiRank > reportedRank ? mapped : reportedUrgency
}

// ── Build a structured notification summary ───────────────────────────────────
const buildNotificationSummary = (incident, effectiveLabel, species, isProtected) => {
  const channels = []

  if (incident.wants_updates && incident.reporter_email) {
    channels.push(`email → ${incident.reporter_email}`)
  }

  if (effectiveLabel === 'CRITICAL') {
    channels.push('pager → on-call responder')
  } else if (effectiveLabel === 'HIGH') {
    channels.push('push → field responder app')
  }

  if (isProtected || incident.ai_species_label) {
    const sp = species || incident.ai_species_label
    channels.push(`wildlife-crime-unit → protected species alert (${sp})`)
  }

  return {
    incidentId:     incident.id,
    incidentType:   incident.incident_type,
    reportedUrgency: incident.urgency,
    effectiveLabel,
    aiTextLabel:    incident.ai_text_label,
    aiSpecies:      incident.ai_species_label || species || null,
    protectedSpecies: isProtected ?? false,
    notificationChannels: channels,
  }
}

// ── Structured log — production would replace this with real dispatch ─────────
const logNotification = (n) => {
  console.log('─────────────────────────────────────────────')
  console.log(`NOTIFICATION SUMMARY — ${n.incidentId}`)
  console.log(`  Type:           ${n.incidentType}`)
  console.log(`  Reported urgency: ${n.reportedUrgency}`)
  console.log(`  Effective label:  ${n.effectiveLabel}`)
  if (n.aiTextLabel)  console.log(`  AI text label:  ${n.aiTextLabel}`)
  if (n.aiSpecies)    console.log(`  Species:        ${n.aiSpecies}${n.protectedSpecies ? ' ⚠ PROTECTED' : ''}`)
  if (n.notificationChannels.length) {
    console.log(`  Dispatching to:`)
    n.notificationChannels.forEach((ch) => console.log(`    • ${ch}`))
  } else {
    console.log(`  No external notifications (anonymous, no email, standard urgency)`)
  }
  console.log('─────────────────────────────────────────────')
}

// ── Notify mediator of failure ────────────────────────────────────────────────
const publishFailure = async (incidentId, error) => {
  try {
    await publish('processor.step.failed', { incidentId, step: 'NOTIFYING', error })
  } catch (err) {
    console.error(`Could not publish step failure for ${incidentId}:`, err.message)
  }
}

module.exports = { notifyIncident }

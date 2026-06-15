const express = require('express')
const multer = require('multer')
const path = require('path')
const { v4: uuidv4 } = require('uuid')
const { db } = require('../db/database')
const { publish } = require('../events/publisher')
require('dotenv').config()

const router = express.Router()

// ── File upload config ──────────────────────────────────────────────────────
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, process.env.UPLOADS_PATH || './uploads')
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname)
        const unique = `${Date.now()}-${uuidv4()}${ext}`
        cb(null, unique)
    },
})

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/heic', 'image/webp']
        if (allowed.includes(file.mimetype)) {
            cb(null, true)
        } else {
            cb(new Error('Only image files are allowed'))
        }
    },
})

// ── Helper: generate incident ID ────────────────────────────────────────────
const generateIncidentId = () => {
    const year = new Date().getFullYear()
    const num = Math.floor(Math.random() * 90000) + 10000
    return `INC-${year}-${num}`
}

// ── POST /api/incidents ─────────────────────────────────────────────────────
router.post('/', upload.single('photo'), (req, res, next) => {
    try {
        const {
            description,
            locationText,
            locationLat,
            locationLng,
            incidentType,
            urgency,
            anonymous,
            wantsUpdates,
            reporterName,
            reporterEmail,
        } = req.body

        // Validate minimum requirements
        if (!description && !req.file) {
            return res.status(400).json({
                error: 'Validation failed',
                message: 'At least a photo or description is required',
            })
        }

        if (!incidentType || !urgency) {
            return res.status(400).json({
                error: 'Validation failed',
                message: 'Incident type and urgency are required',
            })
        }

        const incidentId = generateIncidentId()
        const imagePath = req.file ? req.file.filename : null
        const isAnonymous = anonymous === 'true' ? 1 : 0
        const isWantsUpdates = wantsUpdates === 'true' ? 1 : 0

        // ── Synchronous Send: write to DB before publishing event ──
        // This ensures data is persisted before we tell anyone about it
        const insert = db.prepare(`
      INSERT INTO incidents (
        id, description, image_path,
        location_text, location_lat, location_lng,
        incident_type, urgency,
        anonymous, wants_updates,
        reporter_name, reporter_email,
        status
      ) VALUES (
        ?, ?, ?,
        ?, ?, ?,
        ?, ?,
        ?, ?,
        ?, ?,
        'REPORTED'
      )
    `)

        insert.run(
            incidentId,
            description || null,
            imagePath,
            locationText || null,
            locationLat ? parseFloat(locationLat) : null,
            locationLng ? parseFloat(locationLng) : null,
            incidentType,
            urgency,
            isAnonymous,
            isWantsUpdates,
            isAnonymous ? null : (reporterName || null),
            isAnonymous ? null : (reporterEmail || null),
        )

        // Log initial status in audit trail
        const logStatus = db.prepare(`
      INSERT INTO status_history (incident_id, old_status, new_status, changed_by)
      VALUES (?, ?, ?, ?)
    `)
        logStatus.run(incidentId, null, 'REPORTED', 'system')

        // ── Client Acknowledge Mode: publish event AFTER DB write succeeds ──
        // If DB write failed we never reach this line — no phantom events
        publish('incident.created', {
            incidentId,
            description: description || null,
            imagePath,
            incidentType,
            urgency,
            reporterEmail: isAnonymous ? null : (reporterEmail || null),
        })

        // ── Return confirmation immediately — don't wait for AI pipeline ──
        return res.status(201).json({
            success: true,
            incidentId,
            message: 'Incident report received',
            status: 'REPORTED',
        })

    } catch (err) {
        next(err)
    }
})

// ── GET /api/incidents — list all (admin) ───────────────────────────────────
router.get('/', (req, res, next) => {
    try {
        const incidents = db.prepare(`
      SELECT
        id, incident_type, urgency, status,
        description, location_text,
        ai_text_label, ai_text_confidence,
        ai_species_label, ai_species_confidence,
        image_path, anonymous, wants_updates,
        reporter_name,
        created_at, updated_at
      FROM incidents
      ORDER BY
        CASE urgency
          WHEN 'CRITICAL' THEN 0
          WHEN 'HIGH'     THEN 1
          WHEN 'STANDARD' THEN 2
          ELSE 3
        END,
        created_at DESC
    `).all()
        return res.json(incidents)
    } catch (err) {
        next(err)
    }
})

// ── PATCH /api/incidents/:id/status — advance status (admin) ────────────────
router.patch('/:id/status', (req, res, next) => {
    try {
        const { status } = req.body
        const VALID = ['TRIAGED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']
        if (!VALID.includes(status)) {
            return res.status(400).json({ error: 'Invalid status', valid: VALID })
        }

        const incident = db.prepare(`SELECT status FROM incidents WHERE id = ?`).get(req.params.id)
        if (!incident) {
            return res.status(404).json({ error: 'Not found' })
        }

        db.prepare(`
      UPDATE incidents SET status = ?, updated_at = datetime('now') WHERE id = ?
    `).run(status, req.params.id)

        db.prepare(`
      INSERT INTO status_history (incident_id, old_status, new_status, changed_by)
      VALUES (?, ?, ?, 'admin')
    `).run(req.params.id, incident.status, status)

        return res.json({ success: true, id: req.params.id, status })
    } catch (err) {
        next(err)
    }
})

// ── GET /api/incidents/:id/history ──────────────────────────────────────────
router.get('/:id/history', (req, res, next) => {
    try {
        const history = db.prepare(`
      SELECT old_status, new_status, changed_by, changed_at
      FROM status_history
      WHERE incident_id = ?
      ORDER BY changed_at ASC
    `).all(req.params.id)
        return res.json(history)
    } catch (err) {
        next(err)
    }
})

// ── GET /api/incidents/dlq/status — inspect failed events ───────────────────
// Must be above /:id to prevent Express matching 'dlq' as an incident ID
router.get('/dlq/status', (req, res, next) => {
    try {
        const summary = db.prepare(`
      SELECT status, COUNT(*) as count
      FROM failed_events
      GROUP BY status
    `).all()

        const events = db.prepare(`
      SELECT id, channel, error, retry_count, status, created_at, last_attempted_at
      FROM failed_events
      WHERE status != 'DELIVERED'
      ORDER BY created_at DESC
      LIMIT 20
    `).all()

        res.json({ summary, events })
    } catch (err) {
        next(err)
    }
})

// ── GET /api/incidents/health ───────────────────────────────────────────────
router.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'incidents' })
})

// ── GET /api/incidents/:id ──────────────────────────────────────────────────
router.get('/:id', (req, res, next) => {
    try {
        const incident = db.prepare(`
      SELECT
        id, incident_type, urgency, status,
        description, location_text,
        ai_text_label, ai_text_confidence,
        ai_species_label, ai_species_confidence,
        anonymous, created_at, updated_at
      FROM incidents
      WHERE id = ?
    `).get(req.params.id)

        if (!incident) {
            return res.status(404).json({
                error: 'Not found',
                message: `No incident found with ID ${req.params.id}`,
            })
        }

        const history = db.prepare(`
      SELECT new_status, changed_by, changed_at
      FROM status_history
      WHERE incident_id = ?
      ORDER BY changed_at ASC
    `).all(req.params.id)

        return res.json({
            ...incident,
            statusHistory: history,
        })

    } catch (err) {
        next(err)
    }
})

module.exports = router
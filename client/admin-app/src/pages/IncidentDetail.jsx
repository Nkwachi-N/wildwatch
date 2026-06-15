import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getIncident, patchStatus, imageUrl } from '../api'
import UrgencyBadge from '../components/UrgencyBadge'
import StatusBadge from '../components/StatusBadge'

const STATUS_TRANSITIONS = {
  REPORTED:    ['TRIAGED'],
  TRIAGED:     ['ASSIGNED'],
  ASSIGNED:    ['IN_PROGRESS'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED:    ['CLOSED'],
  CLOSED:      [],
}

export default function IncidentDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [incident, setIncident] = useState(null)
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const [updating, setUpdating] = useState(false)

  const load = () => {
    getIncident(id)
      .then(data => { setIncident(data); setLoading(false) })
      .catch(() => { setError('Could not load incident.'); setLoading(false) })
  }

  useEffect(() => { load() }, [id])

  const advance = async (newStatus) => {
    setUpdating(true)
    try {
      await patchStatus(id, newStatus)
      await load()
    } catch {
      setError('Status update failed.')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) return <p className="text-slate-400 text-sm">Loading...</p>
  if (error)   return <p className="text-red-400 text-sm">{error}</p>
  if (!incident) return null

  const nextStatuses = STATUS_TRANSITIONS[incident.status] || []
  const hasAI = incident.ai_text_label || incident.ai_species_label

  return (
    <div className="max-w-4xl space-y-5">
      {/* Back + header */}
      <div className="flex items-start gap-4">
        <button
          onClick={() => navigate(-1)}
          className="text-slate-400 hover:text-white text-sm transition-colors mt-0.5"
        >
          ← Back
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-white font-semibold text-xl font-mono">{incident.id}</h1>
            <UrgencyBadge urgency={incident.urgency} />
            <StatusBadge status={incident.status} />
          </div>
          <p className="text-slate-400 text-xs mt-1">{incident.incident_type} · Reported {fmtDate(incident.created_at)}</p>
        </div>

        {/* Status advance button */}
        {nextStatuses.length > 0 && (
          <button
            onClick={() => advance(nextStatuses[0])}
            disabled={updating}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium px-4 py-1.5 rounded transition-colors"
          >
            {updating ? 'Updating…' : `Mark ${nextStatuses[0]}`}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: incident details */}
        <div className="space-y-4">
          {/* Description */}
          {incident.description && (
            <Card title="Description">
              <p className="text-slate-300 text-sm leading-relaxed">{incident.description}</p>
            </Card>
          )}

          {/* Image */}
          {incident.image_path && (
            <Card title="Photo">
              <img
                src={imageUrl(incident.image_path)}
                alt="Incident"
                className="w-full rounded-md object-cover max-h-64"
              />
            </Card>
          )}

          {/* Location */}
          <Card title="Location">
            {incident.location_text
              ? <p className="text-slate-300 text-sm">{incident.location_text}</p>
              : <p className="text-slate-500 text-sm">No location provided</p>}
            {incident.location_lat && incident.location_lng && (
              <p className="text-slate-500 text-xs font-mono mt-1">
                {incident.location_lat.toFixed(5)}, {incident.location_lng.toFixed(5)}
              </p>
            )}
          </Card>

          {/* Reporter */}
          <Card title="Reporter">
            {incident.anonymous
              ? <p className="text-slate-500 text-sm">Anonymous submission</p>
              : (
                <div className="text-sm space-y-1">
                  {incident.reporter_name && <Row label="Name">{incident.reporter_name}</Row>}
                  <Row label="Updates">{incident.wants_updates ? 'Requested' : 'Not requested'}</Row>
                </div>
              )}
          </Card>
        </div>

        {/* Right: AI + status history */}
        <div className="space-y-4">
          {/* AI Classification */}
          <Card title="AI Classification">
            {!hasAI && (
              <p className="text-slate-500 text-sm">Not yet classified</p>
            )}
            {incident.ai_text_label && (
              <div className="space-y-2">
                <Row label="Text label">
                  <span className="font-mono text-purple-300">{incident.ai_text_label}</span>
                </Row>
                <Row label="Confidence">
                  <ConfidenceBar value={incident.ai_text_confidence} colour="bg-purple-500" />
                </Row>
              </div>
            )}
            {incident.ai_species_label && (
              <div className="space-y-2 mt-3 pt-3 border-t border-white/10">
                <Row label="Species">
                  <span className="text-sky-300">{incident.ai_species_label}</span>
                </Row>
                <Row label="Confidence">
                  <ConfidenceBar value={incident.ai_species_confidence} colour="bg-sky-500" />
                </Row>
              </div>
            )}
            {incident.ai_advisory && (
              <div className="mt-3 pt-3 border-t border-white/10">
                <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Advisory</p>
                <p className="text-slate-300 text-sm leading-relaxed">{incident.ai_advisory}</p>
              </div>
            )}
          </Card>

          {/* Status History */}
          <Card title="Status History">
            {(!incident.statusHistory || incident.statusHistory.length === 0) && (
              <p className="text-slate-500 text-sm">No history</p>
            )}
            <ol className="space-y-2">
              {(incident.statusHistory || []).map((h, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                  <div>
                    <StatusBadge status={h.new_status} />
                    <p className="text-slate-500 text-xs mt-0.5">
                      {h.changed_by} · {fmtDate(h.changed_at)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  )
}

// ── Small components ──────────────────────────────────────────────────────────

function Card({ title, children }) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-lg p-4">
      <h3 className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-3">{title}</h3>
      {children}
    </div>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-500 text-xs shrink-0">{label}</span>
      <span className="text-slate-300 text-sm text-right">{children}</span>
    </div>
  )
}

function ConfidenceBar({ value, colour }) {
  const pct = value ? Math.round(value * 100) : 0
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-white/10 rounded-full h-1.5">
        <div className={`${colour} h-1.5 rounded-full`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-400 font-mono w-8 text-right">{pct}%</span>
    </div>
  )
}

const fmtDate = (s) => {
  if (!s) return '—'
  return new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

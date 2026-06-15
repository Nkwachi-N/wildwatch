import { useEffect, useState } from 'react'
import { getIncidents } from '../api'
import UrgencyBadge from '../components/UrgencyBadge'
import StatusBadge from '../components/StatusBadge'

const STATUS_ORDER = ['REPORTED', 'TRIAGED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']

export default function Dashboard() {
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    getIncidents()
      .then(data => {
        setIncidents(Array.isArray(data) ? data : [])
        setLoading(false)
      })
      .catch(err => {
        setError('Could not reach gateway. Is it running on port 3001?')
        setLoading(false)
      })
  }, [])

  if (loading) return <p className="text-slate-400 text-sm">Loading...</p>
  if (error)   return <p className="text-red-400 text-sm">{error}</p>

  // ── Stats ──────────────────────────────────────────────────────────────────
  const total    = incidents.length
  const active   = incidents.filter(i => !['RESOLVED','CLOSED'].includes(i.status)).length
  const critical = incidents.filter(i => i.urgency === 'CRITICAL').length
  const aiLabelled = incidents.filter(i => i.ai_text_label).length

  const byStatus = STATUS_ORDER.reduce((acc, s) => {
    acc[s] = incidents.filter(i => i.status === s).length
    return acc
  }, {})

  return (
    <div className="space-y-6">
      <h1 className="text-white font-semibold text-xl">Dashboard</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total incidents" value={total} />
        <StatCard label="Active"          value={active}   colour="text-blue-300" />
        <StatCard label="Critical"        value={critical} colour="text-red-300" />
        <StatCard label="AI labelled"     value={aiLabelled} colour="text-emerald-300" />
      </div>

      {/* Status pipeline */}
      <div>
        <h2 className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-2">Pipeline</h2>
        <div className="flex gap-2 flex-wrap">
          {STATUS_ORDER.map(s => (
            <div key={s} className="bg-white/5 border border-white/10 rounded px-3 py-2 text-center min-w-[80px]">
              <div className="text-white font-semibold text-lg">{byStatus[s]}</div>
              <div className="text-slate-400 text-xs font-mono">{s}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent incidents */}
      <div>
        <h2 className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-2">Recent Incidents</h2>
        <div className="rounded-lg border border-white/10 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                <Th>ID</Th>
                <Th>Type</Th>
                <Th>Urgency</Th>
                <Th>Status</Th>
                <Th>AI Label</Th>
                <Th>Species</Th>
                <Th>Reported</Th>
              </tr>
            </thead>
            <tbody>
              {incidents.length === 0 && (
                <tr><td colSpan={7} className="text-center text-slate-500 py-8 text-sm">No incidents yet</td></tr>
              )}
              {incidents.slice(0, 50).map(inc => (
                <tr
                  key={inc.id}
                  className="border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer"
                  onClick={() => window.location.href = `/incidents/${inc.id}`}
                >
                  <Td><span className="font-mono text-emerald-400 text-xs">{inc.id}</span></Td>
                  <Td>{inc.incident_type}</Td>
                  <Td><UrgencyBadge urgency={inc.urgency} /></Td>
                  <Td><StatusBadge status={inc.status} /></Td>
                  <Td>
                    {inc.ai_text_label
                      ? <span className="font-mono text-xs text-purple-300">{inc.ai_text_label}</span>
                      : <span className="text-slate-600">—</span>}
                  </Td>
                  <Td>
                    {inc.ai_species_label
                      ? <span className="text-xs text-sky-300">{inc.ai_species_label}</span>
                      : <span className="text-slate-600">—</span>}
                  </Td>
                  <Td><span className="text-slate-400 text-xs">{fmtDate(inc.created_at)}</span></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, colour = 'text-white' }) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-lg px-4 py-3">
      <div className={`text-2xl font-semibold ${colour}`}>{value}</div>
      <div className="text-slate-400 text-xs mt-0.5">{label}</div>
    </div>
  )
}

const Th = ({ children }) => (
  <th className="text-left text-xs font-medium text-slate-400 px-3 py-2 uppercase tracking-wide">{children}</th>
)
const Td = ({ children }) => (
  <td className="px-3 py-2.5">{children}</td>
)

const fmtDate = (s) => {
  if (!s) return '—'
  return new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

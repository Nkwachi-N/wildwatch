import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getIncidents } from '../api'
import UrgencyBadge from '../components/UrgencyBadge'
import StatusBadge from '../components/StatusBadge'

const URGENCY_ORDER = { CRITICAL: 0, HIGH: 1, STANDARD: 2, LOW: 3 }

export default function IncidentList() {
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState(null)
  const [filterStatus, setFilterStatus] = useState('ALL')
  const [filterUrgency, setFilterUrgency] = useState('ALL')
  const [search, setSearch]       = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    getIncidents()
      .then(data => { setIncidents(Array.isArray(data) ? data : []); setLoading(false) })
      .catch(() => { setError('Could not reach gateway.'); setLoading(false) })
  }, [])

  if (loading) return <p className="text-slate-400 text-sm">Loading...</p>
  if (error)   return <p className="text-red-400 text-sm">{error}</p>

  const filtered = incidents
    .filter(i => filterStatus  === 'ALL' || i.status  === filterStatus)
    .filter(i => filterUrgency === 'ALL' || i.urgency === filterUrgency)
    .filter(i => {
      if (!search) return true
      const q = search.toLowerCase()
      return (
        i.id.toLowerCase().includes(q) ||
        (i.description || '').toLowerCase().includes(q) ||
        (i.incident_type || '').toLowerCase().includes(q) ||
        (i.location_text || '').toLowerCase().includes(q)
      )
    })
    .sort((a, b) => {
      const ua = URGENCY_ORDER[a.urgency] ?? 99
      const ub = URGENCY_ORDER[b.urgency] ?? 99
      if (ua !== ub) return ua - ub
      return new Date(b.created_at) - new Date(a.created_at)
    })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-white font-semibold text-xl">Incidents</h1>
        <span className="text-slate-400 text-sm">{filtered.length} of {incidents.length}</span>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <input
          type="text"
          placeholder="Search ID, description, type, location…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="bg-white/5 border border-white/10 rounded px-3 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 w-72"
        />
        <Select value={filterStatus} onChange={setFilterStatus} options={[
          'ALL','REPORTED','TRIAGED','ASSIGNED','IN_PROGRESS','RESOLVED','CLOSED'
        ]} />
        <Select value={filterUrgency} onChange={setFilterUrgency} options={[
          'ALL','CRITICAL','HIGH','STANDARD','LOW'
        ]} />
      </div>

      {/* Table */}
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
              <Th>Location</Th>
              <Th>Reported</Th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="text-center text-slate-500 py-10 text-sm">No incidents match</td></tr>
            )}
            {filtered.map(inc => (
              <tr
                key={inc.id}
                onClick={() => navigate(`/incidents/${inc.id}`)}
                className="border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer"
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
                <Td><span className="text-slate-400 text-xs">{inc.location_text || '—'}</span></Td>
                <Td><span className="text-slate-400 text-xs">{fmtDate(inc.created_at)}</span></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Select({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="bg-white/5 border border-white/10 rounded px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
    >
      {options.map(o => <option key={o} value={o} className="bg-[#1a1d27]">{o}</option>)}
    </select>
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

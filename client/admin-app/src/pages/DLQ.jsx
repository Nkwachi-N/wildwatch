import { useEffect, useState } from 'react'
import { getDlqStatus } from '../api'

const STATUS_COLOURS = {
  PENDING:   'text-yellow-300',
  RETRYING:  'text-orange-300',
  DELIVERED: 'text-emerald-300',
  DEAD:      'text-red-300',
}

export default function DLQ() {
  const [data, setData]     = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]   = useState(null)

  useEffect(() => {
    getDlqStatus()
      .then(d => { setData(d); setLoading(false) })
      .catch(() => { setError('Could not load DLQ status.'); setLoading(false) })
  }, [])

  if (loading) return <p className="text-slate-400 text-sm">Loading...</p>
  if (error)   return <p className="text-red-400 text-sm">{error}</p>

  const { summary = [], events = [] } = data

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between">
        <h1 className="text-white font-semibold text-xl">Dead Letter Queue</h1>
        <button
          onClick={() => { setLoading(true); getDlqStatus().then(d => { setData(d); setLoading(false) }) }}
          className="text-sm text-slate-400 hover:text-white transition-colors"
        >
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="flex gap-3 flex-wrap">
        {summary.length === 0 && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-4 py-3">
            <p className="text-emerald-300 text-sm">No failed events — queue is clear</p>
          </div>
        )}
        {summary.map(s => (
          <div key={s.status} className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-center min-w-[100px]">
            <div className={`text-2xl font-semibold ${STATUS_COLOURS[s.status] || 'text-white'}`}>{s.count}</div>
            <div className="text-slate-400 text-xs font-mono mt-0.5">{s.status}</div>
          </div>
        ))}
      </div>

      {/* Event list */}
      {events.length > 0 && (
        <div>
          <h2 className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-2">Failed Events</h2>
          <div className="rounded-lg border border-white/10 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-white/5">
                  <Th>ID</Th>
                  <Th>Channel</Th>
                  <Th>Status</Th>
                  <Th>Retries</Th>
                  <Th>Error</Th>
                  <Th>Created</Th>
                  <Th>Last attempt</Th>
                </tr>
              </thead>
              <tbody>
                {events.map(ev => (
                  <tr key={ev.id} className="border-b border-white/5">
                    <Td><span className="font-mono text-xs text-slate-400">{ev.id}</span></Td>
                    <Td><span className="font-mono text-xs text-sky-300">{ev.channel}</span></Td>
                    <Td><span className={`font-mono text-xs ${STATUS_COLOURS[ev.status] || 'text-white'}`}>{ev.status}</span></Td>
                    <Td><span className="text-slate-300">{ev.retry_count}</span></Td>
                    <Td><span className="text-red-300 text-xs truncate max-w-xs block">{ev.error || '—'}</span></Td>
                    <Td><span className="text-slate-400 text-xs">{fmtDate(ev.created_at)}</span></Td>
                    <Td><span className="text-slate-400 text-xs">{ev.last_attempted_at ? fmtDate(ev.last_attempted_at) : '—'}</span></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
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

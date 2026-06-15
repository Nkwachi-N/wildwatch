const COLOURS = {
  REPORTED:    'bg-slate-500/20 text-slate-300 border-slate-500/30',
  TRIAGED:     'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  ASSIGNED:    'bg-purple-500/20 text-purple-300 border-purple-500/30',
  IN_PROGRESS: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  RESOLVED:    'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  CLOSED:      'bg-slate-600/20 text-slate-400 border-slate-600/30',
}

export default function StatusBadge({ status }) {
  const cls = COLOURS[status] || COLOURS.REPORTED
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium font-mono ${cls}`}>
      {status}
    </span>
  )
}

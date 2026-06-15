const COLOURS = {
  CRITICAL: 'bg-red-500/20 text-red-300 border-red-500/30',
  HIGH:     'bg-orange-500/20 text-orange-300 border-orange-500/30',
  STANDARD: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  LOW:      'bg-slate-500/20 text-slate-300 border-slate-500/30',
}

export default function UrgencyBadge({ urgency }) {
  const cls = COLOURS[urgency] || COLOURS.LOW
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium font-mono ${cls}`}>
      {urgency}
    </span>
  )
}

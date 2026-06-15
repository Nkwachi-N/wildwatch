import { NavLink, useLocation } from 'react-router-dom'

const NAV = [
  { to: '/',        label: 'Dashboard' },
  { to: '/incidents', label: 'Incidents' },
  { to: '/dlq',     label: 'DLQ' },
]

export default function Layout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#0f1117]">
      {/* Top bar */}
      <header className="border-b border-white/10 px-6 py-3 flex items-center gap-8">
        <span className="font-semibold text-white tracking-wide text-sm">
          WildWatch <span className="text-emerald-400">Admin</span>
        </span>
        <nav className="flex gap-1">
          {NAV.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded text-sm transition-colors ${
                  isActive
                    ? 'bg-white/10 text-white font-medium'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="flex-1 p-6">{children}</main>
    </div>
  )
}

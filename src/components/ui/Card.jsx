export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-border bg-surface shadow-xs ${className}`}
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      {children}
    </div>
  )
}

export function StatCard({ label, value, caption }) {
  return (
    <Card className="p-4 lg:p-5">
      <p className="eyebrow">{label}</p>
      <div className="stat-number mt-1.5">{value}</div>
      {caption ? <p className="mt-1 text-xs text-text-muted">{caption}</p> : null}
    </Card>
  )
}

export function PageHeader({ eyebrow, title, subtitle, actions, className = '' }) {
  return (
    <header className={`border-b border-border pb-5 ${className}`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1 className="page-title mt-1">{title}</h1>
          {subtitle ? <p className="mt-1.5 text-sm lg:text-base text-text-muted">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  )
}

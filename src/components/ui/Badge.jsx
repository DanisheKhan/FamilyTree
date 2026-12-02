export function Chip({ children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-text shadow-xs ${className}`}
    >
      {children}
    </span>
  )
}

export function Badge({ tone = 'neutral', children, className = '' }) {
  const tones = {
    living: 'bg-success-bg text-success-text border-transparent',
    deceased: 'bg-surface-muted text-text-muted border-border',
    warning: 'bg-warning/10 text-warning border-warning/25',
    danger: 'bg-danger/10 text-danger border-danger/25',
    primary: 'bg-primary text-white border-transparent',
    neutral: 'bg-surface-muted text-text-muted border-border',
  }
  const hasUrdu = className.includes('font-urdu')

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 text-xs font-medium ${
        hasUrdu ? 'pt-0.5 pb-1 leading-[1.5]' : 'py-0.5'
      } ${tones[tone] || tones.neutral} ${className}`}
    >
      {children}
    </span>
  )
}

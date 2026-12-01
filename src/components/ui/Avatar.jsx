import { getInitials } from '../../lib/format'

export function Avatar({ person, name, size = 'md', showStatusDot = false, className = '' }) {
  const label = name || (person ? `${person.first_name} ${person.last_name}` : '?')
  const initials = getInitials(label)
  const isFemale = person?.gender === 'female'
  const isDeceased = person && person.is_living === false

  const sizes = {
    xs: 'h-7 w-7 text-[11px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-xs',
    lg: 'h-14 w-14 text-base',
  }

  const paletteStyle = isDeceased
    ? {
        backgroundColor: 'var(--surface-muted)',
        color: isFemale ? 'var(--female-text)' : 'var(--text-muted)',
      }
    : {
        backgroundColor: isFemale ? 'var(--female-tint)' : 'var(--male-tint)',
        color: isFemale ? 'var(--female-text)' : 'var(--male-text)',
      }

  return (
    <div
      style={paletteStyle}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-xl border border-border/80 font-mono font-semibold ${
        sizes[size] || sizes.md
      } ${className}`}
      aria-hidden="true"
    >
      {initials}
      {showStatusDot && person ? (
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface ${
            person.is_living ? 'bg-accent' : 'bg-text-muted/60'
          }`}
        />
      ) : null}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
      {Icon ? (
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-muted text-primary">
          <Icon className="h-5 w-5" />
        </div>
      ) : null}
      <h3 className="mt-4 text-base font-semibold text-text">{title}</h3>
      {description ? <p className="mt-1 max-w-md text-sm text-text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

import { getInitials } from '../../lib/format'

export function Avatar({ person, name, size = 'md', className = '' }) {
  const label = name || (person ? `${person.first_name} ${person.last_name}` : '?')
  const initials = getInitials(label)
  const isFemale = person?.gender === 'female'

  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-xs',
    lg: 'h-14 w-14 text-base',
  }

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-border font-mono font-semibold ${
        isFemale ? 'bg-surface-muted text-primary' : 'bg-success-bg text-success-text'
      } ${sizes[size] || sizes.md} ${className}`}
      aria-hidden="true"
    >
      {initials}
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

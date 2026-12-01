import { Link2 } from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { formatLifespan, getFullName } from '../../lib/format'

export function PersonCard({
  card,
  selected = false,
  highlighted = false,
  onSelect,
}) {
  const { person, isLinkedDuplicate, canonicalLabel, roleTag, isCenter } = card
  const isFemale = person.gender === 'female'

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onSelect?.(card)
      }}
      style={{
        left: `${card.x}px`,
        top: `${card.y}px`,
        width: `${card.width}px`,
        height: `${card.height}px`,
        boxShadow: 'var(--shadow-card)',
      }}
      className={`group absolute flex cursor-pointer items-center gap-2.5 overflow-hidden rounded-xl bg-surface pr-3 pl-4 text-left transition-all focus:outline-none ${
        isLinkedDuplicate
          ? 'border border-dashed border-primary/55'
          : selected || isCenter
            ? 'border border-primary ring-2 ring-primary/20'
            : highlighted
              ? 'border border-accent ring-2 ring-accent/25'
              : 'border border-border hover:border-primary/45'
      }`}
    >
      {/* 3px gender accent left bar */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 z-10 w-[3px]"
        style={{ backgroundColor: isFemale ? 'var(--female-bar)' : 'var(--primary)' }}
      />

      <Avatar person={person} size="sm" />

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span
            className={`truncate text-sm font-semibold ${
              person.is_living ? 'text-text' : 'text-text-muted'
            }`}
          >
            {getFullName(person)}
          </span>
          {isLinkedDuplicate ? (
            <Link2
              className="h-3.5 w-3.5 shrink-0 text-primary"
              aria-label="Linked duplicate card"
            />
          ) : null}
        </div>

        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="truncate font-mono text-xs text-text-muted">
            {formatLifespan(person)}
          </span>
          {!person.is_living ? (
            <Badge tone="deceased" className="px-1.5 py-0 text-[10px]">
              Deceased
            </Badge>
          ) : roleTag && roleTag !== 'Parent' && roleTag !== 'Child' && roleTag !== 'married' ? (
            <span className="truncate text-[10px] font-medium capitalize text-text-muted">
              · {roleTag}
            </span>
          ) : null}
        </div>

        {isLinkedDuplicate && canonicalLabel ? (
          <div className="truncate text-[10px] font-medium text-accent">{canonicalLabel}</div>
        ) : null}
      </div>
    </button>
  )
}

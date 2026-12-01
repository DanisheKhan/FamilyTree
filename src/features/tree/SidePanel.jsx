import { Link } from 'react-router-dom'
import { Crosshair, ExternalLink, Pencil, X } from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { formatPrecisionDate, getFullName } from '../../lib/format'
import { computePersonRelatives } from '../../lib/relations/kinship'

export function SidePanel({
  person,
  graph,
  canEdit,
  compact = false,
  onClose,
  onLocate,
  onSetFocusCenter,
  onSelectPerson,
}) {
  if (!person) return null

  const rels = computePersonRelatives(graph, person.id)

  return (
    <aside
      className={
        compact
          ? 'flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-xl border border-primary/25 bg-surface p-3 shadow-xs'
          : 'flex w-full flex-col rounded-2xl border border-border bg-surface p-4 shadow-xs'
      }
    >
      <div className="flex shrink-0 items-start justify-between gap-2 border-b border-border pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar person={person} size={compact ? 'sm' : 'md'} />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-text">{getFullName(person)}</h3>
            {person.nickname ? (
              <p className="truncate text-xs text-text-muted">&ldquo;{person.nickname}&rdquo;</p>
            ) : null}
            <div className="mt-1">
              <Badge tone={person.is_living ? 'living' : 'deceased'}>
                {person.is_living ? 'Living' : 'Deceased'}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {onLocate ? (
            <button
              type="button"
              onClick={onLocate}
              aria-label="Center selected person on tree"
              title="Center on tree"
              className="cursor-pointer rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-muted hover:text-primary"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close side panel"
            className="cursor-pointer rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex-1 min-h-0 space-y-3 overflow-y-auto pr-0.5 text-sm">
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-surface-muted/70 p-2.5 text-xs">
          <div>
            <dt className="eyebrow">Born</dt>
            <dd className="mt-0.5 font-mono text-text">
              {person.birth_date
                ? formatPrecisionDate(person.birth_date, person.birth_precision)
                : 'Unknown'}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">{person.is_living ? 'City' : 'Died'}</dt>
            <dd className="mt-0.5 font-mono text-text">
              {person.is_living
                ? person.current_city || person.birth_place || '—'
                : person.death_date
                  ? formatPrecisionDate(person.death_date, 'day')
                  : 'Unknown'}
            </dd>
          </div>
          {person.occupation ? (
            <div className="col-span-2">
              <dt className="eyebrow">Occupation</dt>
              <dd className="mt-0.5 text-text">{person.occupation}</dd>
            </div>
          ) : null}
        </dl>

        {rels.parents.length > 0 ? (
          <div>
            <p className="eyebrow">PARENTS</p>
            <div className="mt-1.5 space-y-1">
              {rels.parents.map((p) => (
                <button
                  key={p.parentId}
                  type="button"
                  onClick={() => onSelectPerson?.(p.parentId)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs font-medium text-text hover:bg-surface-muted"
                >
                  <span>{getFullName(p.person)}</span>
                  {p.kind !== 'biological' ? (
                    <Badge tone="neutral" className="text-[10px] capitalize">
                      {p.kind}
                    </Badge>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {rels.spouses.length > 0 ? (
          <div>
            <p className="eyebrow">SPOUSE(S)</p>
            <div className="mt-1.5 space-y-1.5">
              {rels.spouses.map((sp) => (
                <button
                  key={sp.union.id}
                  type="button"
                  onClick={() => onSelectPerson?.(sp.spouseId)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-surface-muted"
                >
                  <span className="truncate font-medium text-text">{getFullName(sp.person)}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {sp.bloodRelation ? (
                      <Badge tone="warning" className="text-[10px]">
                        {sp.bloodRelation}
                      </Badge>
                    ) : null}
                    <Badge tone="neutral" className="text-[10px] capitalize">
                      {sp.union.status}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {rels.childrenByUnion.length > 0 ? (
          <div>
            <p className="eyebrow">CHILDREN</p>
            <div className="mt-1.5 space-y-1">
              {rels.childrenByUnion.flatMap((group) =>
                group.children.map((c) => (
                  <button
                    key={c.childId}
                    type="button"
                    onClick={() => onSelectPerson?.(c.childId)}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs font-medium text-text hover:bg-surface-muted"
                  >
                    <span>{getFullName(c.person)}</span>
                    {c.kind !== 'biological' ? (
                      <Badge tone="neutral" className="text-[10px] capitalize">
                        {c.kind}
                      </Badge>
                    ) : null}
                  </button>
                )),
              )}
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-3 shrink-0 space-y-1.5 border-t border-border pt-2.5">
        <Link to={`/people/${person.id}`} className="block">
          <Button className="w-full" size="sm">
            <ExternalLink className="h-3.5 w-3.5" />
            <span>View Profile</span>
          </Button>
        </Link>

        <div className={canEdit ? 'grid grid-cols-2 gap-1.5' : ''}>
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => onSetFocusCenter?.(person.id)}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{canEdit ? 'Focus' : 'Set as Centre (Focus)'}</span>
          </Button>

          {canEdit ? (
            <Link to={`/people/${person.id}/edit`} className="block">
              <Button variant="secondary" size="sm" className="w-full">
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Person</span>
              </Button>
            </Link>
          ) : null}
        </div>
      </div>
    </aside>
  )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeftRight,
  Camera,
  Crosshair,
  ExternalLink,
  GitFork,
  Heart,
  Pencil,
  Plus,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { formatPrecisionDate, getFullName, getPersonAgeLabel } from '../../lib/format'
import { computePersonRelatives } from '../../lib/relations/kinship'

function RelativeMiniRow({ person, badge, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-transparent px-2.5 py-1.5 text-left text-xs transition-colors hover:border-border hover:bg-surface-muted/70"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Avatar person={person} size="xs" showStatusDot />
        <span className="truncate font-medium text-text">{getFullName(person)}</span>
      </div>
      {badge}
    </button>
  )
}

export function SidePanel({
  person,
  graph,
  generation,
  viewMode,
  isFocusCenter = false,
  canEdit,
  onClose,
  onLocate,
  onSetFocusCenter,
  onBackToDescendants,
  onSelectPerson,
  onCompareRelation,
  onOpenRelModal,
  onOpenPhotoModal,
}) {
  const [activeTab, setActiveTab] = useState('overview')

  if (!person) return null

  const rels = computePersonRelatives(graph, person.id)
  const ageLabel = getPersonAgeLabel(person)
  const totalRelatives =
    rels.parents.length +
    rels.spouses.length +
    rels.childrenByUnion.reduce((acc, g) => acc + g.children.length, 0) +
    rels.siblings.length

  return (
    <aside
      aria-label={`Inspector for ${getFullName(person)}`}
      className="flex h-full w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface/98 shadow-2xl backdrop-blur-sm lg:rounded-2xl"
    >
      {/* Mobile sheet grab handle */}
      <div className="flex justify-center pt-2 lg:hidden" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-border" />
      </div>

      {/* Header */}
      <div className="flex shrink-0 items-start justify-between gap-2 border-b border-border px-4 pt-3 pb-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative shrink-0">
            <Avatar person={person} size="lg" showStatusDot previewOnClick />
            {canEdit && onOpenPhotoModal ? (
              <button
                type="button"
                onClick={() => onOpenPhotoModal(person.id)}
                title="Upload or change photo"
                aria-label={`Upload photo for ${getFullName(person)}`}
                className="absolute -right-1 -top-1 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-text-muted shadow-xs transition-colors hover:border-primary hover:text-primary"
              >
                <Camera className="h-2.5 w-2.5" />
              </button>
            ) : null}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-base font-semibold text-text">{getFullName(person)}</h3>
              {generation ? (
                <span className="shrink-0 rounded-md bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-muted">
                  G{generation}
                </span>
              ) : null}
            </div>
            {person.nickname ? (
              <p className="truncate text-xs text-text-muted">&ldquo;{person.nickname}&rdquo;</p>
            ) : null}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge tone={person.is_living ? 'living' : 'deceased'}>
                {person.is_living ? 'Living' : 'Deceased'}
              </Badge>
              {ageLabel ? (
                <span className="font-mono text-[11px] text-text-muted">{ageLabel}</span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onLocate ? (
            <button
              type="button"
              onClick={onLocate}
              aria-label="Center selected person on tree"
              title="Center on tree"
              className="cursor-pointer rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-muted hover:text-primary"
            >
              <Crosshair className="h-4 w-4" />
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

      {/* Editor Quick-Add Bar directly on the Tree */}
      {canEdit ? (
        <div className="shrink-0 border-b border-border bg-surface-muted/40 px-4 py-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="eyebrow text-[10px]">QUICK LINK</span>
            <Link
              to={`/people/${person.id}/edit`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
            >
              <Pencil className="h-3 w-3" />
              <span>Edit Bio</span>
            </Link>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => onOpenRelModal?.('child')}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-surface px-1.5 py-1.5 text-[11px] font-medium text-text hover:border-primary/40 hover:bg-surface-muted"
            >
              <UserPlus className="h-3 w-3 text-primary" />
              <span>Child</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenRelModal?.('spouse')}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-surface px-1.5 py-1.5 text-[11px] font-medium text-text hover:border-primary/40 hover:bg-surface-muted"
            >
              <Heart className="h-3 w-3 text-primary" />
              <span>Spouse</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenRelModal?.('parent')}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-surface px-1.5 py-1.5 text-[11px] font-medium text-text hover:border-primary/40 hover:bg-surface-muted"
            >
              <Plus className="h-3 w-3 text-primary" />
              <span>Parent</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenRelModal?.('sibling')}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-surface px-1.5 py-1.5 text-[11px] font-medium text-text hover:border-primary/40 hover:bg-surface-muted"
            >
              <Users className="h-3 w-3 text-primary" />
              <span>Sibling</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Overview / Family Tabs */}
      <div className="shrink-0 border-b border-border px-4 py-2">
        <div className="grid grid-cols-2 rounded-xl border border-border bg-surface-muted/70 p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`h-7 cursor-pointer rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'overview'
                ? 'bg-surface font-semibold text-text shadow-xs'
                : 'text-text-muted hover:text-text'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('family')}
            className={`h-7 cursor-pointer rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'family'
                ? 'bg-surface font-semibold text-text shadow-xs'
                : 'text-text-muted hover:text-text'
            }`}
          >
            Family ({totalRelatives})
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3.5 text-sm">
        {activeTab === 'overview' ? (
          <>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-border/80 bg-surface-muted/45 p-3 text-xs">
              <div>
                <dt className="eyebrow">Born</dt>
                <dd className="mt-0.5 font-mono text-text">
                  {person.birth_date
                    ? formatPrecisionDate(person.birth_date, person.birth_precision)
                    : 'Unknown'}
                </dd>
              </div>
              <div>
                <dt className="eyebrow">{person.is_living ? 'Current city' : 'Died'}</dt>
                <dd className="mt-0.5 font-mono text-text">
                  {person.is_living
                    ? person.current_city || person.birth_place || '—'
                    : person.death_date
                      ? formatPrecisionDate(person.death_date, 'day')
                      : 'Unknown'}
                </dd>
              </div>
              {person.birth_place ? (
                <div>
                  <dt className="eyebrow">Birth place</dt>
                  <dd className="mt-0.5 text-text">{person.birth_place}</dd>
                </div>
              ) : null}
              {person.occupation ? (
                <div>
                  <dt className="eyebrow">Occupation</dt>
                  <dd className="mt-0.5 text-text">{person.occupation}</dd>
                </div>
              ) : null}
            </dl>

            {person.notes ? (
              <div className="rounded-xl border border-border/70 bg-surface-muted/35 p-3">
                <p className="eyebrow">NOTES</p>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">{person.notes}</p>
              </div>
            ) : null}

            {/* Compact family highlights in Overview for quick one-tap navigation */}
            {rels.spouses.length > 0 || rels.parents.length > 0 ? (
              <div className="space-y-3">
                {rels.parents.length > 0 ? (
                  <div>
                    <p className="eyebrow px-1">PARENTS</p>
                    <div className="mt-1 space-y-0.5">
                      {rels.parents.map((p) => (
                        <RelativeMiniRow
                          key={p.parentId}
                          person={p.person}
                          onClick={() => onSelectPerson?.(p.parentId)}
                          badge={
                            p.kind !== 'biological' ? (
                              <Badge tone="warning" className="text-[10px] capitalize">
                                {p.kind}
                              </Badge>
                            ) : null
                          }
                        />
                      ))}
                    </div>
                  </div>
                ) : null}

                {rels.spouses.length > 0 ? (
                  <div>
                    <p className="eyebrow px-1">SPOUSE(S)</p>
                    <div className="mt-1 space-y-0.5">
                      {rels.spouses.map((sp) => (
                        <RelativeMiniRow
                          key={sp.union.id}
                          person={sp.person}
                          onClick={() => onSelectPerson?.(sp.spouseId)}
                          badge={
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
                          }
                        />
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <div className="space-y-4">
            {rels.parents.length > 0 ? (
              <div>
                <p className="eyebrow px-1">PARENTS</p>
                <div className="mt-1 space-y-0.5">
                  {rels.parents.map((p) => (
                    <RelativeMiniRow
                      key={p.parentId}
                      person={p.person}
                      onClick={() => onSelectPerson?.(p.parentId)}
                      badge={
                        p.kind !== 'biological' ? (
                          <Badge tone="warning" className="text-[10px] capitalize">
                            {p.kind}
                          </Badge>
                        ) : null
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {rels.spouses.length > 0 ? (
              <div>
                <p className="eyebrow px-1">SPOUSE(S)</p>
                <div className="mt-1 space-y-0.5">
                  {rels.spouses.map((sp) => (
                    <RelativeMiniRow
                      key={sp.union.id}
                      person={sp.person}
                      onClick={() => onSelectPerson?.(sp.spouseId)}
                      badge={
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
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {rels.childrenByUnion.length > 0 ? (
              <div>
                <p className="eyebrow px-1">CHILDREN</p>
                <div className="mt-1 space-y-2">
                  {rels.childrenByUnion.map((group) => (
                    <div key={group.key} className="space-y-0.5">
                      {group.otherParent ? (
                        <p className="px-2 text-[11px] font-medium text-text-muted">
                          With {getFullName(group.otherParent)}
                        </p>
                      ) : null}
                      {group.children.map((c) => (
                        <RelativeMiniRow
                          key={c.childId}
                          person={c.person}
                          onClick={() => onSelectPerson?.(c.childId)}
                          badge={
                            c.kind !== 'biological' ? (
                              <Badge tone="warning" className="text-[10px] capitalize">
                                {c.kind}
                              </Badge>
                            ) : null
                          }
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {rels.siblings.length > 0 ? (
              <div>
                <p className="eyebrow px-1">SIBLINGS</p>
                <div className="mt-1 space-y-0.5">
                  {rels.siblings.map((sib) => (
                    <RelativeMiniRow
                      key={sib.person.id}
                      person={sib.person}
                      onClick={() => onSelectPerson?.(sib.person.id)}
                      badge={
                        <Badge
                          tone={sib.siblingType === 'Half' ? 'warning' : 'neutral'}
                          className="text-[10px]"
                        >
                          {sib.siblingType}
                        </Badge>
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {totalRelatives === 0 ? (
              <p className="py-6 text-center text-xs text-text-muted">
                No parents, spouses, siblings, or children linked yet.
              </p>
            ) : null}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="shrink-0 space-y-2 border-t border-border bg-surface px-4 py-3">
        <div className="grid grid-cols-2 gap-2">
          <Link to={`/people/${person.id}`} className="block">
            <Button className="w-full" size="sm">
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Profile</span>
            </Button>
          </Link>

          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => onCompareRelation?.(person.id)}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Compare</span>
          </Button>
        </div>

        {viewMode === 'focus' && isFocusCenter ? (
          <Button
            variant="ghost"
            size="sm"
            className="w-full border border-border/70"
            onClick={onBackToDescendants}
          >
            <GitFork className="h-3.5 w-3.5" />
            <span>Back to Full Descendants Tree</span>
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => onSetFocusCenter?.(person.id)}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>Set as Centre (Focus)</span>
          </Button>
        )}
      </div>
    </aside>
  )
}

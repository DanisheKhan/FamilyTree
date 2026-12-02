import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowLeftRight,
  Calendar,
  Camera,
  GitFork,
  Heart,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { Avatar, EmptyState } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, PageHeader } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import {
  formatLifespan,
  formatPrecisionDate,
  getFullName,
  getPersonAgeLabel,
} from '../../lib/format'
import { computePersonRelatives } from '../../lib/relations/kinship'
import { useSession } from '../auth/useSession'
import {
  AddChildModal,
  AddParentModal,
  AddSiblingModal,
  SpouseUnionModal,
} from '../links/RelationshipModals'
import { useLinkMutations } from '../links/useLinkMutations'
import { useTreeView } from '../tree/treeSidebarContext'
import { useUnionMutations } from '../unions/useUnionMutations'
import { PersonPhotoModal } from './PersonPhotoModal'
import { useFamilyData } from './useFamilyData'

function RelativeLinkRow({ person, badge, subtext, action }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 transition-colors hover:bg-surface-muted/40">
      <Link to={`/people/${person.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar person={person} size="sm" showStatusDot />
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-text">{getFullName(person)}</div>
          <div className="truncate font-mono text-xs text-text-muted">
            {subtext || formatLifespan(person)}
          </div>
        </div>
      </Link>
      <div className="flex shrink-0 items-center gap-2">
        {badge}
        {action}
      </div>
    </div>
  )
}

function RelativeSection({ title, children }) {
  return (
    <Card className="p-5">
      <p className="eyebrow">{title}</p>
      <div className="mt-3 space-y-2.5">{children}</div>
    </Card>
  )
}

export function PersonProfilePage() {
  const { id } = useParams()
  const { canEdit, isAdmin } = useSession()
  const { persons, graph, isLoading } = useFamilyData()
  const { generationByPersonId, openRelationFinder } = useTreeView()
  const { removeParentChildLink } = useLinkMutations()
  const { deleteUnion } = useUnionMutations()
  const { toast } = useToast()

  const [modalState, setModalState] = useState(null)
  const [unlinkConfirm, setUnlinkConfirm] = useState(null)

  const person = graph.personById.get(id)

  const timelineEvents = useMemo(() => {
    if (!person) return []
    const events = []
    if (person.birth_date) {
      events.push({
        key: 'birth',
        date: person.birth_date,
        label: 'Born',
        detail: [
          formatPrecisionDate(person.birth_date, person.birth_precision),
          person.birth_place,
        ]
          .filter(Boolean)
          .join(' in '),
      })
    }
    for (const sp of graph.spousesOf.get(person.id) || []) {
      if (sp.union.start_date) {
        events.push({
          key: `m-${sp.union.id}`,
          date: sp.union.start_date,
          label: 'Marriage',
          detail: `Married ${getFullName(sp.person)} (${formatPrecisionDate(sp.union.start_date, 'day')})`,
        })
      }
    }
    for (const c of graph.childrenOf.get(person.id) || []) {
      if (c.person.birth_date) {
        events.push({
          key: `c-${c.childId}`,
          date: c.person.birth_date,
          label: 'Child Born',
          detail: `${getFullName(c.person)} (${formatPrecisionDate(c.person.birth_date, c.person.birth_precision)})`,
        })
      }
    }
    if (!person.is_living && person.death_date) {
      events.push({
        key: 'death',
        date: person.death_date,
        label: 'Passed Away',
        detail: formatPrecisionDate(person.death_date, 'day'),
      })
    }
    return events.sort((a, b) => a.date.localeCompare(b.date))
  }, [person, graph])

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-sm text-text-muted">
        Loading profile...
      </div>
    )
  }

  if (!person) {
    return (
      <EmptyState
        icon={Users}
        title="Person not found"
        description="This person does not exist in the archive."
        action={
          <Link to="/people">
            <Button variant="secondary">Back to People</Button>
          </Link>
        }
      />
    )
  }

  const rels = computePersonRelatives(graph, person.id)
  const generation = generationByPersonId.get(person.id)
  const ageLabel = getPersonAgeLabel(person)

  const handleConfirmUnlink = async () => {
    if (!unlinkConfirm) return
    try {
      if (unlinkConfirm.type === 'parent') {
        await removeParentChildLink.mutateAsync({
          child_id: person.id,
          parent_id: unlinkConfirm.parentId,
        })
        toast({ title: 'Parent link removed' })
      } else if (unlinkConfirm.type === 'child') {
        await removeParentChildLink.mutateAsync({
          child_id: unlinkConfirm.childId,
          parent_id: person.id,
        })
        toast({ title: 'Child link removed' })
      } else if (unlinkConfirm.type === 'union') {
        await deleteUnion.mutateAsync(unlinkConfirm.unionId)
        toast({ title: 'Marriage record removed' })
      }
    } catch (err) {
      toast({ tone: 'error', title: 'Unable to unlink', description: err.message })
    } finally {
      setUnlinkConfirm(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
        <Link to="/people" className="inline-flex items-center gap-1 hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>People Directory</span>
        </Link>
        <span>/</span>
        {generation ? <span>Generation {generation}</span> : <span>Member Profile</span>}
      </div>

      <PageHeader
        eyebrow={generation ? `KHAN FAMILY · GENERATION ${generation}` : 'KHAN FAMILY · PROFILE'}
        title={getFullName(person)}
        subtitle={
          [
            person.nickname ? `Known as "${person.nickname}"` : null,
            formatLifespan(person),
            ageLabel,
          ]
            .filter(Boolean)
            .join(' · ')
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => openRelationFinder(person.id)}>
              <ArrowLeftRight className="h-4 w-4" />
              <span>Compare Relation</span>
            </Button>
            <Link to={`/?focus=${person.id}`}>
              <Button variant="secondary">
                <GitFork className="h-4 w-4" />
                <span>Focus in Tree</span>
              </Button>
            </Link>
            {canEdit ? (
              <Link to={`/people/${person.id}/edit`}>
                <Button>
                  <Pencil className="h-4 w-4" />
                  <span>Edit Person</span>
                </Button>
              </Link>
            ) : null}
          </>
        }
      />

      {/* Top identity summary card */}
      <Card className="p-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4">
            <div className="relative shrink-0">
              <Avatar person={person} size="xl" showStatusDot previewOnClick />
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setModalState({ type: 'photo' })}
                  title="Upload or change photo"
                  aria-label={`Upload photo for ${getFullName(person)}`}
                  className="absolute -right-1.5 -top-1.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-text-muted shadow-xs transition-colors hover:border-primary hover:text-primary"
                >
                  <Camera className="h-3 w-3" />
                </button>
              ) : null}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={person.is_living ? 'living' : 'deceased'}>
                  {person.is_living ? 'Living' : 'Deceased'}
                </Badge>
                <Badge tone="neutral" className="capitalize">
                  {person.gender}
                </Badge>
                {generation ? <Badge tone="primary">Generation {generation}</Badge> : null}
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="eyebrow">Born</dt>
                  <dd className="mt-0.5 font-mono text-text">
                    {person.birth_date
                      ? formatPrecisionDate(person.birth_date, person.birth_precision)
                      : 'Unknown'}
                  </dd>
                </div>

                {!person.is_living ? (
                  <div>
                    <dt className="eyebrow">Died</dt>
                    <dd className="mt-0.5 font-mono text-text">
                      {person.death_date ? formatPrecisionDate(person.death_date, 'day') : 'Unknown'}
                    </dd>
                  </div>
                ) : null}

                <div>
                  <dt className="eyebrow">Birth place</dt>
                  <dd className="mt-0.5 text-text">{person.birth_place || '—'}</dd>
                </div>

                <div>
                  <dt className="eyebrow">Current city</dt>
                  <dd className="mt-0.5 text-text">{person.current_city || '—'}</dd>
                </div>

                <div>
                  <dt className="eyebrow">Occupation</dt>
                  <dd className="mt-0.5 text-text">{person.occupation || '—'}</dd>
                </div>
              </dl>

              {person.notes ? (
                <p className="mt-4 max-w-2xl rounded-xl bg-surface-muted/60 px-4 py-3 text-sm text-text-muted">
                  {person.notes}
                </p>
              ) : null}
            </div>
          </div>

          {canEdit ? (
            <div className="flex flex-wrap gap-2 md:flex-col md:items-stretch">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setModalState({ type: 'parent' })}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Parent</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setModalState({ type: 'spouse' })}
              >
                <Heart className="h-3.5 w-3.5" />
                <span>Add Spouse</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setModalState({ type: 'child' })}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Child</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setModalState({ type: 'sibling' })}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Add Sibling</span>
              </Button>
            </div>
          ) : null}
        </div>
      </Card>

      {/* Chronological Life Timeline */}
      {timelineEvents.length > 1 ? (
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <p className="eyebrow">LIFE TIMELINE</p>
          </div>
          <ol className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {timelineEvents.map((ev) => (
              <li
                key={ev.key}
                className="rounded-xl border border-border bg-surface-muted/35 px-3.5 py-2.5 text-xs"
              >
                <div className="font-semibold text-primary">{ev.label}</div>
                <div className="mt-0.5 text-text-muted">{ev.detail}</div>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      {/* Relative sections */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {rels.parents.length > 0 ? (
          <RelativeSection title="PARENTS">
            {rels.parents.map((p) => (
              <RelativeLinkRow
                key={p.parentId}
                person={p.person}
                badge={
                  p.kind !== 'biological' ? (
                    <Badge tone="neutral" className="capitalize">
                      {p.kind}
                    </Badge>
                  ) : null
                }
                action={
                  isAdmin ? (
                    <button
                      type="button"
                      title="Remove parent link"
                      onClick={() =>
                        setUnlinkConfirm({
                          type: 'parent',
                          parentId: p.parentId,
                          label: getFullName(p.person),
                        })
                      }
                      className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null
                }
              />
            ))}
          </RelativeSection>
        ) : null}

        {rels.spouses.length > 0 ? (
          <RelativeSection title="SPOUSES">
            {rels.spouses.map((sp) => {
              const startText = sp.union.start_date
                ? formatPrecisionDate(sp.union.start_date, 'day')
                : null
              const endText = sp.union.end_date
                ? formatPrecisionDate(sp.union.end_date, 'day')
                : null
              const unionDates = startText
                ? endText
                  ? `${startText} – ${endText}`
                  : `m. ${startText}`
                : formatLifespan(sp.person)

              return (
                <RelativeLinkRow
                  key={sp.union.id}
                  person={sp.person}
                  subtext={unionDates}
                  badge={
                    <div className="flex items-center gap-1.5">
                      {sp.bloodRelation ? (
                        <Badge tone="warning">{sp.bloodRelation}</Badge>
                      ) : null}
                      <Badge tone="neutral" className="capitalize">
                        {sp.union.status}
                      </Badge>
                    </div>
                  }
                  action={
                    canEdit ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit marriage"
                          onClick={() =>
                            setModalState({ type: 'edit-union', union: sp.union })
                          }
                          className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-text"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {isAdmin ? (
                          <button
                            type="button"
                            title="Delete marriage"
                            onClick={() =>
                              setUnlinkConfirm({
                                type: 'union',
                                unionId: sp.union.id,
                                label: getFullName(sp.person),
                              })
                            }
                            className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    ) : null
                  }
                />
              )
            })}
          </RelativeSection>
        ) : null}

        {rels.childrenByUnion.length > 0 ? (
          <RelativeSection title="CHILDREN">
            {rels.childrenByUnion.map((group) => (
              <div key={group.key} className="space-y-2">
                {group.otherParent ? (
                  <p className="text-xs font-medium text-text-muted">
                    With {getFullName(group.otherParent)}
                  </p>
                ) : rels.childrenByUnion.length > 1 ? (
                  <p className="text-xs font-medium text-text-muted">Other / single parent</p>
                ) : null}
                {group.children.map((c) => (
                  <RelativeLinkRow
                    key={c.childId}
                    person={c.person}
                    badge={
                      c.kind !== 'biological' ? (
                        <Badge tone="neutral" className="capitalize">
                          {c.kind}
                        </Badge>
                      ) : null
                    }
                    action={
                      isAdmin ? (
                        <button
                          type="button"
                          title="Remove child link"
                          onClick={() =>
                            setUnlinkConfirm({
                              type: 'child',
                              childId: c.childId,
                              label: getFullName(c.person),
                            })
                          }
                          className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null
                    }
                  />
                ))}
              </div>
            ))}
          </RelativeSection>
        ) : null}

        {rels.siblings.length > 0 ? (
          <RelativeSection title="SIBLINGS">
            {rels.siblings.map((sib) => (
              <RelativeLinkRow
                key={sib.person.id}
                person={sib.person}
                badge={
                  <Badge tone={sib.siblingType === 'Half' ? 'warning' : 'neutral'}>
                    {sib.siblingType === 'Sibling' ? 'Sibling' : `${sib.siblingType} sibling`}
                  </Badge>
                }
              />
            ))}
          </RelativeSection>
        ) : null}

        {rels.unclesAunts.length > 0 ? (
          <RelativeSection title="UNCLES & AUNTS">
            {rels.unclesAunts.map((ua) => (
              <RelativeLinkRow
                key={ua.person.id}
                person={ua.person}
                badge={<Badge tone="neutral">{ua.side}</Badge>}
              />
            ))}
          </RelativeSection>
        ) : null}

        {rels.cousins.length > 0 ? (
          <RelativeSection title="COUSINS">
            {rels.cousins.map((c) => (
              <RelativeLinkRow
                key={c.person.id}
                person={c.person}
                badge={<Badge tone="neutral">{c.label}</Badge>}
              />
            ))}
          </RelativeSection>
        ) : null}

        {rels.grandparents.length > 0 ? (
          <RelativeSection title="GRANDPARENTS">
            {rels.grandparents.map((gp) => (
              <RelativeLinkRow key={gp.id} person={gp} />
            ))}
          </RelativeSection>
        ) : null}

        {rels.grandchildren.length > 0 ? (
          <RelativeSection title="GRANDCHILDREN">
            {rels.grandchildren.map((gc) => (
              <RelativeLinkRow key={gc.id} person={gc} />
            ))}
          </RelativeSection>
        ) : null}
      </div>

      {/* Relationship modals */}
      <AddParentModal
        key={`parent-${person.id}`}
        open={modalState?.type === 'parent'}
        onClose={() => setModalState(null)}
        person={person}
        persons={persons}
        graph={graph}
      />

      <SpouseUnionModal
        key={`spouse-${person.id}-${modalState?.union?.id || 'new'}`}
        open={modalState?.type === 'spouse' || modalState?.type === 'edit-union'}
        onClose={() => setModalState(null)}
        person={person}
        persons={persons}
        graph={graph}
        editingUnion={modalState?.type === 'edit-union' ? modalState.union : null}
      />

      <AddChildModal
        key={`child-${person.id}`}
        open={modalState?.type === 'child'}
        onClose={() => setModalState(null)}
        person={person}
        persons={persons}
        graph={graph}
      />

      <AddSiblingModal
        key={`sibling-${person.id}`}
        open={modalState?.type === 'sibling'}
        onClose={() => setModalState(null)}
        person={person}
        persons={persons}
        graph={graph}
      />

      <PersonPhotoModal
        key={`photo-${person.id}`}
        open={modalState?.type === 'photo'}
        onClose={() => setModalState(null)}
        person={person}
      />

      <ConfirmDialog
        open={Boolean(unlinkConfirm)}
        onClose={() => setUnlinkConfirm(null)}
        onConfirm={handleConfirmUnlink}
        title="Remove relationship link?"
        description={
          unlinkConfirm?.type === 'parent'
            ? `Unlink ${unlinkConfirm.label} as a parent of ${getFullName(person)}?`
            : unlinkConfirm?.type === 'child'
              ? `Unlink ${unlinkConfirm.label} as a child of ${getFullName(person)}?`
              : `Remove the marriage record with ${unlinkConfirm?.label || ''}?`
        }
        confirmLabel="Remove Link"
      />
    </div>
  )
}

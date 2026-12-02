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
  UsersRound,
} from 'lucide-react'
import { Avatar, EmptyState } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, PageHeader } from '../../components/ui/Card'
import { CulturalRelationBadge } from '../../components/ui/CulturalRelationBadge'
import { Select } from '../../components/ui/FormFields'
import { ConfirmDialog } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import {
  formatLifespan,
  formatPrecisionDate,
  getFullName,
  getPersonAgeLabel,
} from '../../lib/format'
import { getCulturalRelation, listPersonRelativesWithRelations } from '../../lib/relations/culturalKinship'
import { computePersonRelatives } from '../../lib/relations/kinship'
import { useSession } from '../auth/useSession'
import {
  translateAgeLabel,
  translateBloodLabel,
  translateLineageKind,
  translateSideLabel,
  translateUnionStatus,
} from '../i18n/translations'
import { useLanguage } from '../i18n/useLanguage'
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
  const { canEdit, isAdmin, profile } = useSession()
  const { persons, graph, isLoading } = useFamilyData()
  const { generationByPersonId, openRelationFinder, openRelativesDirectory } = useTreeView()
  const { isUrdu, language, t } = useLanguage()
  const { updateParentChildKind, removeParentChildLink } = useLinkMutations()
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
          detail: `Married ${getFullName(sp.person)} (${formatPrecisionDate(sp.union.start_date, sp.union.start_precision || 'day')})`,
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
        detail: formatPrecisionDate(person.death_date, person.death_precision || 'day'),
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
  const relationByPersonId = new Map(
    listPersonRelativesWithRelations(graph, person.id).map((r) => [r.person.id, r.relation]),
  )
  const myPersonId = profile?.person_id || ''
  const relationToMe =
    myPersonId && myPersonId !== person.id
      ? getCulturalRelation(graph, myPersonId, person.id)
      : null
  const generation = generationByPersonId.get(person.id)
  const ageLabel = translateAgeLabel(language, getPersonAgeLabel(person))

  const handleChangeLinkKind = async (childId, parentId, nextKind) => {
    try {
      await updateParentChildKind.mutateAsync({
        child_id: childId,
        parent_id: parentId,
        kind: nextKind,
      })
      toast({ title: 'Lineage kind updated' })
    } catch (err) {
      toast({ tone: 'error', title: 'Could not update lineage kind', description: err.message })
    }
  }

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
          <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
            {t('peopleDirectory')}
          </span>
        </Link>
        <span>/</span>
        {generation ? (
          <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
            {t('generationN', { count: generation })}
          </span>
        ) : (
          <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>{t('profileBtn')}</span>
        )}
      </div>

      <PageHeader
        eyebrow={
          generation
            ? `${t('brandName')} · ${t('generationN', { count: generation })}`
            : `${t('brandName')} · ${t('profileBtn')}`
        }
        title={getFullName(person)}
        subtitle={
          [
            person.nickname ? t('knownAs', { nick: person.nickname }) : null,
            formatLifespan(person),
            ageLabel,
          ]
            .filter(Boolean)
            .join(' · ')
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => openRelativesDirectory(person.id)}>
              <UsersRound className="h-4 w-4" />
              <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                {t('relativesTitle')}
              </span>
            </Button>
            <Button variant="secondary" onClick={() => openRelationFinder(person.id)}>
              <ArrowLeftRight className="h-4 w-4" />
              <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                {t('compareRelation')}
              </span>
            </Button>
            <Link to={`/?focus=${person.id}`}>
              <Button variant="secondary">
                <GitFork className="h-4 w-4" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {t('focusInTree')}
                </span>
              </Button>
            </Link>
            {canEdit ? (
              <Link to={`/people/${person.id}/edit`}>
                <Button>
                  <Pencil className="h-4 w-4" />
                  <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                    {t('editPerson')}
                  </span>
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
                <Badge tone={person.is_living ? 'living' : 'deceased'} className={isUrdu ? 'font-urdu text-xs' : ''}>
                  {person.is_living ? t('living') : t('deceased')}
                </Badge>
                <Badge tone="neutral" className={`capitalize ${isUrdu ? 'font-urdu text-xs' : ''}`}>
                  {person.gender === 'female' ? t('female') : t('male')}
                </Badge>
                {generation ? (
                  <Badge tone="primary" className={isUrdu ? 'font-urdu text-xs' : ''}>
                    {t('generationN', { count: generation })}
                  </Badge>
                ) : null}
                {relationToMe ? (
                  <span className="inline-flex items-center gap-1 text-xs text-text-muted">
                    <span>Your relation:</span>
                    <CulturalRelationBadge relation={relationToMe} compact />
                  </span>
                ) : null}
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                    {t('born')}
                  </dt>
                  <dd className="mt-0.5 font-mono text-text">
                    {person.birth_date
                      ? formatPrecisionDate(person.birth_date, person.birth_precision)
                      : t('unknown')}
                  </dd>
                </div>

                {!person.is_living ? (
                  <div>
                    <dt className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                      {t('died')}
                    </dt>
                    <dd className="mt-0.5 font-mono text-text">
                      {person.death_date
                        ? formatPrecisionDate(person.death_date, person.death_precision || 'day')
                        : t('unknown')}
                    </dd>
                  </div>
                ) : null}

                <div>
                  <dt className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                    {t('birthPlace')}
                  </dt>
                  <dd className="mt-0.5 text-text">{person.birth_place || '—'}</dd>
                </div>

                <div>
                  <dt className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                    {t('currentCity')}
                  </dt>
                  <dd className="mt-0.5 text-text">{person.current_city || '—'}</dd>
                </div>

                <div>
                  <dt className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                    {t('occupation')}
                  </dt>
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
                onClick={() => setModalState({ type: 'add-parent' })}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                  {t('addParent')}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setModalState({ type: 'add-spouse' })}
              >
                <Heart className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                  {t('addSpouse')}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setModalState({ type: 'add-child' })}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                  {t('addChild')}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setModalState({ type: 'add-sibling' })}
              >
                <Users className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                  {t('addSibling')}
                </span>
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
            <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
              {t('lifeTimeline')}
            </p>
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
          <RelativeSection title={language === 'en' ? 'PARENTS' : t('parents')}>
            {rels.parents.map((p) => (
              <RelativeLinkRow
                key={p.parentId}
                person={p.person}
                badge={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CulturalRelationBadge relation={relationByPersonId.get(p.parentId)} compact />
                    {p.kind !== 'biological' ? (
                      <Badge tone="neutral" className={`capitalize ${isUrdu ? 'font-urdu text-xs' : ''}`}>
                        {translateLineageKind(language, p.kind)}
                      </Badge>
                    ) : null}
                  </div>
                }
                action={
                  canEdit ? (
                    <div className="flex items-center gap-1.5">
                      <Select
                        aria-label={`Lineage kind for ${getFullName(p.person)}`}
                        value={p.kind || 'biological'}
                        fullWidth={false}
                        onChange={(e) => handleChangeLinkKind(person.id, p.parentId, e.target.value)}
                        className="h-7 w-26 text-[11px]"
                      >
                        <option value="biological">{translateLineageKind(language, 'biological')}</option>
                        <option value="adopted">{translateLineageKind(language, 'adopted')}</option>
                        <option value="step">{translateLineageKind(language, 'step')}</option>
                        <option value="foster">{translateLineageKind(language, 'foster')}</option>
                      </Select>
                      {isAdmin ? (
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
                      ) : null}
                    </div>
                  ) : null
                }
              />
            ))}
          </RelativeSection>
        ) : null}

        {rels.spouses.length > 0 ? (
          <RelativeSection title={language === 'en' ? 'SPOUSES' : t('spouses')}>
            {rels.spouses.map((sp) => {
              const startText = sp.union.start_date
                ? formatPrecisionDate(sp.union.start_date, sp.union.start_precision || 'day')
                : null
              const endText = sp.union.end_date
                ? formatPrecisionDate(sp.union.end_date, sp.union.end_precision || 'day')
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
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CulturalRelationBadge relation={relationByPersonId.get(sp.spouseId)} compact />
                      {sp.bloodRelation ? (
                        <Badge tone="warning" className={isUrdu ? 'font-urdu text-xs' : ''}>
                          {translateBloodLabel(language, sp.bloodRelation)}
                        </Badge>
                      ) : null}
                      <Badge tone="neutral" className={`capitalize ${isUrdu ? 'font-urdu text-xs' : ''}`}>
                        {language === 'en'
                          ? sp.union.status
                          : translateUnionStatus(language, sp.union.status)}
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
          <RelativeSection title={language === 'en' ? 'CHILDREN' : t('children')}>
            {rels.childrenByUnion.map((group) => (
              <div key={group.key} className="space-y-2">
                {group.otherParent ? (
                  <p className={`text-xs font-medium text-text-muted ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                    {t('withOtherParent', { name: getFullName(group.otherParent) })}
                  </p>
                ) : rels.childrenByUnion.length > 1 ? (
                  <p className={`text-xs font-medium text-text-muted ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                    {t('otherSingleParent')}
                  </p>
                ) : null}
                {group.children.map((c) => (
                  <RelativeLinkRow
                    key={c.childId}
                    person={c.person}
                    badge={
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CulturalRelationBadge relation={relationByPersonId.get(c.childId)} compact />
                        {c.kind !== 'biological' ? (
                          <Badge tone="neutral" className={`capitalize ${isUrdu ? 'font-urdu text-xs' : ''}`}>
                            {translateLineageKind(language, c.kind)}
                          </Badge>
                        ) : null}
                      </div>
                    }
                    action={
                      canEdit ? (
                        <div className="flex items-center gap-1.5">
                          <Select
                            aria-label={`Lineage kind for ${getFullName(c.person)}`}
                            value={c.kind || 'biological'}
                            fullWidth={false}
                            onChange={(e) => handleChangeLinkKind(c.childId, person.id, e.target.value)}
                            className="h-7 w-26 text-[11px]"
                          >
                            <option value="biological">{translateLineageKind(language, 'biological')}</option>
                            <option value="adopted">{translateLineageKind(language, 'adopted')}</option>
                            <option value="step">{translateLineageKind(language, 'step')}</option>
                            <option value="foster">{translateLineageKind(language, 'foster')}</option>
                          </Select>
                          {isAdmin ? (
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
                          ) : null}
                        </div>
                      ) : null
                    }
                  />
                ))}
              </div>
            ))}
          </RelativeSection>
        ) : null}

        {rels.siblings.length > 0 ? (
          <RelativeSection title={language === 'en' ? 'SIBLINGS' : t('siblings')}>
            {rels.siblings.map((sib) => (
              <RelativeLinkRow
                key={sib.person.id}
                person={sib.person}
                badge={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CulturalRelationBadge relation={relationByPersonId.get(sib.person.id)} compact />
                    <Badge tone={sib.siblingType === 'Half' || !sib.isBiological ? 'warning' : 'neutral'} className={isUrdu ? 'font-urdu text-xs' : ''}>
                      {!sib.isBiological
                        ? translateLineageKind(language, sib.siblingType.toLowerCase())
                        : language === 'en'
                          ? sib.siblingType === 'Sibling'
                            ? 'Sibling'
                            : `${sib.siblingType} sibling`
                          : translateBloodLabel(
                              language,
                              sib.siblingType === 'Half' ? 'Half siblings' : 'Full siblings',
                            )}
                    </Badge>
                  </div>
                }
              />
            ))}
          </RelativeSection>
        ) : null}

        {rels.unclesAunts.length > 0 ? (
          <RelativeSection title={language === 'en' ? 'UNCLES & AUNTS' : t('unclesAunts')}>
            {rels.unclesAunts.map((ua) => (
              <RelativeLinkRow
                key={ua.person.id}
                person={ua.person}
                badge={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CulturalRelationBadge relation={relationByPersonId.get(ua.person.id)} compact />
                    <Badge tone="neutral" className={isUrdu ? 'font-urdu text-[11px] leading-[1.35]' : ''}>
                      {translateSideLabel(language, ua.side)}
                    </Badge>
                  </div>
                }
              />
            ))}
          </RelativeSection>
        ) : null}

        {rels.cousins.length > 0 ? (
          <RelativeSection title={language === 'en' ? 'COUSINS' : t('cousins')}>
            {rels.cousins.map((c) => (
              <RelativeLinkRow
                key={c.person.id}
                person={c.person}
                badge={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CulturalRelationBadge relation={relationByPersonId.get(c.person.id)} compact />
                    <Badge tone="neutral" className={isUrdu ? 'font-urdu text-xs' : ''}>
                      {translateBloodLabel(language, c.label)}
                    </Badge>
                  </div>
                }
              />
            ))}
          </RelativeSection>
        ) : null}

        {rels.grandparents.length > 0 ? (
          <RelativeSection title={language === 'en' ? 'GRANDPARENTS' : t('grandparents')}>
            {rels.grandparents.map((gp) => (
              <RelativeLinkRow
                key={gp.id}
                person={gp}
                badge={<CulturalRelationBadge relation={relationByPersonId.get(gp.id)} compact />}
              />
            ))}
          </RelativeSection>
        ) : null}

        {rels.grandchildren.length > 0 ? (
          <RelativeSection title={language === 'en' ? 'GRANDCHILDREN' : t('grandchildren')}>
            {rels.grandchildren.map((gc) => (
              <RelativeLinkRow
                key={gc.id}
                person={gc}
                badge={<CulturalRelationBadge relation={relationByPersonId.get(gc.id)} compact />}
              />
            ))}
          </RelativeSection>
        ) : null}
      </div>

      {/* Relationship & Photo Modals */}
      <AddParentModal
        key={`add-parent-${person.id}`}
        open={modalState?.type === 'add-parent'}
        onClose={() => setModalState(null)}
        person={person}
        persons={persons}
        graph={graph}
        origin="profile"
      />

      <SpouseUnionModal
        key={`spouse-${person.id}-${modalState?.union?.id || 'new'}`}
        open={modalState?.type === 'edit-union' || modalState?.type === 'add-spouse'}
        onClose={() => setModalState(null)}
        person={person}
        persons={persons}
        graph={graph}
        editingUnion={modalState?.type === 'edit-union' ? modalState.union : null}
        origin="profile"
      />

      <AddChildModal
        key={`add-child-${person.id}`}
        open={modalState?.type === 'add-child'}
        onClose={() => setModalState(null)}
        person={person}
        persons={persons}
        graph={graph}
        origin="profile"
      />

      <AddSiblingModal
        key={`add-sibling-${person.id}`}
        open={modalState?.type === 'add-sibling'}
        onClose={() => setModalState(null)}
        person={person}
        persons={persons}
        graph={graph}
        origin="profile"
        onSwitchToAddParent={() => setModalState({ type: 'add-parent' })}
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

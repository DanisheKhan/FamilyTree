import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Camera,
  Code2,
  ExternalLink,
  Heart,
  LocateFixed,
  Pencil,
  Plus,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { CulturalRelationBadge } from '../../components/ui/CulturalRelationBadge'
import { formatPrecisionDate, getFullName, getPersonAgeLabel } from '../../lib/format'
import { listPersonRelativesWithRelations } from '../../lib/relations/culturalKinship'
import { computePersonRelatives } from '../../lib/relations/kinship'
import {
  translateAgeLabel,
  translateBloodLabel,
  translateLineageKind,
} from '../i18n/translations'
import { useLanguage } from '../i18n/useLanguage'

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

function RelativeGroup({ title, isUrdu, children }) {
  return (
    <div>
      <p className={`eyebrow px-1 text-[10px] ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
        {title}
      </p>
      <div className="mt-1 space-y-0.5">{children}</div>
    </div>
  )
}

export function SidePanel({
  person,
  graph,
  generation,
  isCreator = false,
  canEdit,
  onClose,
  onLocate,
  onSelectPerson,
  onOpenRelModal,
  onOpenPhotoModal,
  onEditPerson,
}) {
  const [activeTab, setActiveTab] = useState('overview')
  const { isUrdu, language, t } = useLanguage()

  if (!person) return null

  const rels = computePersonRelatives(graph, person.id)
  const relationByPersonId = new Map(
    listPersonRelativesWithRelations(graph, person.id).map((r) => [r.person.id, r.relation]),
  )
  const ageLabel = translateAgeLabel(language, getPersonAgeLabel(person))
  const totalRelatives =
    rels.parents.length +
    rels.spouses.length +
    rels.childrenByUnion.reduce((acc, g) => acc + g.children.length, 0) +
    rels.siblings.length +
    rels.unclesAunts.length +
    rels.grandparents.length

  const parentsSection =
    rels.parents.length > 0 ? (
      <RelativeGroup title={t('parents')} isUrdu={isUrdu}>
        {rels.parents.map((p) => (
          <RelativeMiniRow
            key={p.parentId}
            person={p.person}
            onClick={() => onSelectPerson?.(p.parentId)}
            badge={
              <div className="flex shrink-0 items-center gap-1">
                <CulturalRelationBadge
                  relation={relationByPersonId.get(p.parentId)}
                  compact
                />
                {p.kind !== 'biological' ? (
                  <Badge tone="warning" className={`text-[10px] capitalize ${isUrdu ? 'font-urdu text-[11px] leading-[1.35]' : ''}`}>
                    {translateLineageKind(language, p.kind)}
                  </Badge>
                ) : null}
              </div>
            }
          />
        ))}
      </RelativeGroup>
    ) : null

  const spousesSection =
    rels.spouses.length > 0 ? (
      <RelativeGroup title={t('spouses')} isUrdu={isUrdu}>
        {rels.spouses.map((sp) => (
          <RelativeMiniRow
            key={sp.union.id}
            person={sp.person}
            onClick={() => onSelectPerson?.(sp.spouseId)}
            badge={
              <div className="flex shrink-0 items-center gap-1">
                <CulturalRelationBadge
                  relation={relationByPersonId.get(sp.spouseId)}
                  compact
                />
                {sp.bloodRelation ? (
                  <Badge tone="warning" className={`text-[10px] ${isUrdu ? 'font-urdu text-[11px] leading-[1.35]' : ''}`}>
                    {translateBloodLabel(language, sp.bloodRelation)}
                  </Badge>
                ) : null}
              </div>
            }
          />
        ))}
      </RelativeGroup>
    ) : null

  return (
    <aside
      aria-label={`Inspector for ${getFullName(person)}`}
      className="flex h-full w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-2xl lg:rounded-2xl"
    >
      {/* Mobile sheet grab handle */}
      <div
        data-sheet-handle="true"
        className="flex touch-none justify-center pt-2.5 pb-1 lg:hidden"
        aria-hidden="true"
      >
        <span className="h-1 w-10 rounded-full bg-border" />
      </div>

      {/* Header */}
      <div className="shrink-0 border-b border-border px-4 pt-3 pb-3.5">
        <div className="flex items-start justify-between gap-2">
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
                <Badge
                  tone={person.is_living ? 'living' : 'deceased'}
                  className={isUrdu ? 'font-urdu pt-0.5 pb-1 text-[11px] leading-[1.5]' : ''}
                >
                  {person.is_living ? t('living') : t('deceased')}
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
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-muted hover:text-primary lg:h-8 lg:w-8"
              >
                <LocateFixed className="h-4 w-4" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close side panel"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-muted hover:text-text lg:h-8 lg:w-8"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {isCreator ? (
          <div className="mt-2.5">
            <Badge
              tone="warning"
              className={`inline-flex max-w-full items-center gap-1.5 whitespace-nowrap text-[11px] ${isUrdu ? 'font-urdu pt-0.5 pb-1 text-xs leading-[1.5]' : ''}`}
            >
              <Code2 className="h-3 w-3 shrink-0" />
              <span className="truncate">{t('creatorBadge')}</span>
            </Badge>
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:flex lg:flex-col lg:overflow-hidden">
        {/* Editor Quick-Link Bar directly on the Tree */}
        {canEdit ? (
          <div className="shrink-0 border-b border-border bg-surface-muted/35 px-4 py-2.5">
            <p className={`eyebrow text-[10px] ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
              {t('quickLink')}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {[
                { type: 'child', icon: UserPlus, label: t('child') },
                { type: 'spouse', icon: Heart, label: t('spouse') },
                { type: 'parent', icon: Plus, label: t('parent') },
                { type: 'sibling', icon: Users, label: t('sibling') },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => onOpenRelModal?.(item.type)}
                    className={`inline-flex h-8.5 cursor-pointer items-center justify-start gap-2 whitespace-nowrap rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:border-primary/45 hover:bg-surface-muted/70 ${isUrdu ? 'font-urdu text-[12px] leading-[1.35]' : ''}`}
                  >
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="h-3 w-3" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        {/* Overview / Family Tabs (sticky on mobile scroll, pinned on desktop) */}
        <div className="sticky top-0 z-10 shrink-0 border-b border-border bg-surface px-4 py-2 lg:static">
          <div className="grid grid-cols-2 rounded-xl border border-border bg-surface-muted/70 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`h-7 cursor-pointer rounded-lg text-xs font-medium transition-colors ${
                isUrdu ? 'font-urdu text-sm leading-none' : ''
              } ${
                activeTab === 'overview'
                  ? 'bg-surface font-semibold text-text shadow-xs'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              {t('overview')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('family')}
              className={`h-7 cursor-pointer rounded-lg text-xs font-medium transition-colors ${
                isUrdu ? 'font-urdu text-sm leading-none' : ''
              } ${
                activeTab === 'family'
                  ? 'bg-surface font-semibold text-text shadow-xs'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              {t('family')} ({totalRelatives})
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="space-y-4 px-4 py-3.5 text-sm lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {activeTab === 'overview' ? (
          <>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-border/80 bg-surface-muted/45 p-3 text-xs">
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
              <div>
                <dt className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                  {person.is_living ? t('currentCity') : t('died')}
                </dt>
                <dd className="mt-0.5 font-mono text-text">
                  {person.is_living
                    ? person.current_city || person.birth_place || '—'
                    : person.death_date
                      ? formatPrecisionDate(person.death_date, 'day')
                      : t('unknown')}
                </dd>
              </div>
              {person.birth_place ? (
                <div>
                  <dt className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                    {t('birthPlace')}
                  </dt>
                  <dd className="mt-0.5 text-text">{person.birth_place}</dd>
                </div>
              ) : null}
              {person.occupation ? (
                <div>
                  <dt className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                    {t('occupation')}
                  </dt>
                  <dd className="mt-0.5 text-text">{person.occupation}</dd>
                </div>
              ) : null}
            </dl>

            {person.notes ? (
              <div className="rounded-xl border border-border/70 bg-surface-muted/35 p-3">
                <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                  {t('notes')}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">{person.notes}</p>
              </div>
            ) : null}

            {/* Compact family highlights in Overview for quick one-tap navigation */}
            {parentsSection || spousesSection ? (
              <div className="space-y-3">
                {parentsSection}
                {spousesSection}
              </div>
            ) : null}
          </>
        ) : (
          <div className="space-y-4">
            {parentsSection}
            {spousesSection}

            {rels.childrenByUnion.length > 0 ? (
              <div>
                <p className={`eyebrow px-1 ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                  {t('children')}
                </p>
                <div className="mt-1 space-y-2">
                  {rels.childrenByUnion.map((group) => (
                    <div key={group.key} className="space-y-0.5">
                      {group.otherParent ? (
                        <p className={`px-2 text-[11px] font-medium text-text-muted ${isUrdu ? 'font-urdu text-xs' : ''}`}>
                          {t('withOtherParent', { name: getFullName(group.otherParent) })}
                        </p>
                      ) : null}
                      {group.children.map((c) => (
                        <RelativeMiniRow
                          key={c.childId}
                          person={c.person}
                          onClick={() => onSelectPerson?.(c.childId)}
                          badge={
                            <div className="flex shrink-0 items-center gap-1">
                              <CulturalRelationBadge
                                relation={relationByPersonId.get(c.childId)}
                                compact
                              />
                              {c.kind !== 'biological' ? (
                                <Badge tone="warning" className={`text-[10px] capitalize ${isUrdu ? 'font-urdu text-[11px] leading-[1.35]' : ''}`}>
                                  {translateLineageKind(language, c.kind)}
                                </Badge>
                              ) : null}
                            </div>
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
                <p className={`eyebrow px-1 ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                  {t('siblings')}
                </p>
                <div className="mt-1 space-y-0.5">
                  {rels.siblings.map((sib) => (
                    <RelativeMiniRow
                      key={sib.person.id}
                      person={sib.person}
                      onClick={() => onSelectPerson?.(sib.person.id)}
                      badge={
                        <div className="flex shrink-0 items-center gap-1">
                          <CulturalRelationBadge
                            relation={relationByPersonId.get(sib.person.id)}
                            compact
                          />
                          {sib.siblingType === 'Half' ? (
                            <Badge tone="warning" className={`text-[10px] ${isUrdu ? 'font-urdu text-[11px] leading-[1.35]' : ''}`}>
                              {language === 'en' ? 'Half' : translateBloodLabel(language, 'Half siblings')}
                            </Badge>
                          ) : null}
                        </div>
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {rels.unclesAunts.length > 0 ? (
              <div>
                <p className={`eyebrow px-1 ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                  {t('unclesAunts')}
                </p>
                <div className="mt-1 space-y-0.5">
                  {rels.unclesAunts.map((ua) => (
                    <RelativeMiniRow
                      key={ua.person.id}
                      person={ua.person}
                      onClick={() => onSelectPerson?.(ua.person.id)}
                      badge={
                        <CulturalRelationBadge
                          relation={relationByPersonId.get(ua.person.id)}
                          compact
                        />
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {rels.grandparents.length > 0 ? (
              <div>
                <p className={`eyebrow px-1 ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                  {t('grandparents')}
                </p>
                <div className="mt-1 space-y-0.5">
                  {rels.grandparents.map((gp) => (
                    <RelativeMiniRow
                      key={gp.id}
                      person={gp}
                      onClick={() => onSelectPerson?.(gp.id)}
                      badge={
                        <CulturalRelationBadge
                          relation={relationByPersonId.get(gp.id)}
                          compact
                        />
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {totalRelatives === 0 ? (
              <p className={`py-6 text-center text-xs text-text-muted ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                {t('noRelativesLinked')}
              </p>
            ) : null}
          </div>
        )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="shrink-0 border-t border-border bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {canEdit ? (
          <div className="grid grid-cols-2 gap-2">
            {onEditPerson ? (
              <Button
                type="button"
                className="w-full shadow-sm ring-2 ring-primary/15"
                size="sm"
                onClick={() => onEditPerson(person.id)}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {t('editBio')}
                </span>
              </Button>
            ) : (
              <Link to={`/people/${person.id}/edit`} className="block">
                <Button
                  className="w-full shadow-sm ring-2 ring-primary/15"
                  size="sm"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                    {t('editBio')}
                  </span>
                </Button>
              </Link>
            )}
            <Link to={`/people/${person.id}`} className="block">
              <Button variant="secondary" className="w-full" size="sm">
                <ExternalLink className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {t('viewProfile')}
                </span>
              </Button>
            </Link>
          </div>
        ) : (
          <Link to={`/people/${person.id}`} className="block">
            <Button className="w-full" size="sm">
              <ExternalLink className="h-3.5 w-3.5" />
              <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                {t('viewProfile')}
              </span>
            </Button>
          </Link>
        )}
      </div>
    </aside>
  )
}

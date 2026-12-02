import { useContext, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Crosshair,
  GitFork,
  Search,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { CulturalRelationBadge } from '../../components/ui/CulturalRelationBadge'
import { Modal } from '../../components/ui/Modal'
import { formatLifespan, getFullName } from '../../lib/format'
import { getCulturalRelation } from '../../lib/relations/culturalKinship'
import { computeGenerationDepths, findRelationshipPath } from '../../lib/relations/kinship'
import { translateBloodLabel, translateStepLabel } from '../i18n/translations'
import { useLanguage } from '../i18n/useLanguage'
import { TreeViewContext } from './treeSidebarContext'

function PersonSlotCard({ label, clearAriaLabel, person, generation, isActive, onClick, onClear }) {
  const { isUrdu, t } = useLanguage()
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
      className={`group relative flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl border p-3 text-left transition-all ${
        isActive
          ? 'border-primary bg-surface ring-2 ring-primary/20 shadow-xs'
          : person
            ? 'border-border bg-surface hover:border-primary/45'
            : 'border-dashed border-border bg-surface-muted/40 hover:border-primary/45'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {person ? (
          <Avatar person={person} size="sm" showStatusDot />
        ) : (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-dashed border-border bg-surface text-text-muted">
            <UserCheck className="h-4 w-4" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className={`eyebrow text-[10px] ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
              {label}
            </span>
            {generation ? (
              <span className="rounded bg-surface-muted px-1 py-0 font-mono text-[9.5px] font-semibold text-text-muted">
                G{generation}
              </span>
            ) : null}
          </div>
          {person ? (
            <>
              <div className="truncate text-sm font-semibold text-text">{getFullName(person)}</div>
              <div className="truncate font-mono text-[11px] text-text-muted">
                {formatLifespan(person)}
              </div>
            </>
          ) : (
            <div className={`mt-0.5 truncate text-xs font-medium text-text-muted ${isUrdu ? 'font-urdu' : ''}`}>
              {t('clickToChooseMember')}
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {person && onClear ? (
          <button
            type="button"
            aria-label={clearAriaLabel}
            onClick={(e) => {
              e.stopPropagation()
              onClear()
            }}
            className="rounded-lg p-1 text-text-muted opacity-75 transition-colors hover:bg-surface-muted hover:text-text hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <span
          className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
            isUrdu ? 'font-urdu text-xs leading-none' : ''
          } ${
            isActive
              ? 'bg-primary text-white'
              : 'bg-surface-muted text-text-muted group-hover:text-text'
          }`}
        >
          {isActive ? t('picking') : person ? t('change') : t('select')}
        </span>
      </div>
    </div>
  )
}

function RelationFinderBody({
  persons,
  graph,
  initialPersonAId,
  initialPersonBId,
  onClose,
  onFocusPerson,
}) {
  const navigate = useNavigate()
  const { language, isUrdu, t } = useLanguage()
  const [personAId, setPersonAId] = useState(initialPersonAId || persons[0]?.id || '')
  const [personBId, setPersonBId] = useState(initialPersonBId || '')
  const [pickingSlot, setPickingSlot] = useState(() =>
    initialPersonBId ? null : initialPersonAId || persons[0]?.id ? 'B' : 'A',
  )
  const [query, setQuery] = useState('')

  const treeCtx = useContext(TreeViewContext)
  const generationMap = useMemo(() => {
    if (treeCtx?.generationByPersonId && treeCtx.generationByPersonId.size > 0) {
      return treeCtx.generationByPersonId
    }
    const dated = [...persons]
      .filter((p) => p.birth_date)
      .sort((a, b) => a.birth_date.localeCompare(b.birth_date))
    const rootId = dated[0]?.id || persons[0]?.id
    return computeGenerationDepths(graph, rootId)
  }, [treeCtx?.generationByPersonId, persons, graph])

  const personA = personAId ? graph.personById.get(personAId) : null
  const personB = personBId ? graph.personById.get(personBId) : null

  const result = useMemo(() => {
    if (!personAId || !personBId) return null
    return findRelationshipPath(graph, personAId, personBId)
  }, [graph, personAId, personBId])

  const culturalRelation = useMemo(() => {
    if (!personAId || !personBId || personAId === personBId) return null
    return getCulturalRelation(graph, personAId, personBId)
  }, [graph, personAId, personBId])

  const excludedId = pickingSlot === 'A' ? personBId : pickingSlot === 'B' ? personAId : ''
  const selectedInSlot = pickingSlot === 'A' ? personAId : personBId

  const filteredPeople = useMemo(() => {
    const q = query.trim().toLowerCase()
    return persons
      .filter((p) => p.id !== excludedId)
      .filter((p) => {
        if (!q) return true
        const full = getFullName(p).toLowerCase()
        const nick = (p.nickname || '').toLowerCase()
        const city = (p.current_city || '').toLowerCase()
        const place = (p.birth_place || '').toLowerCase()
        return full.includes(q) || nick.includes(q) || city.includes(q) || place.includes(q)
      })
  }, [persons, excludedId, query])

  const handleSwap = () => {
    setPersonAId(personBId)
    setPersonBId(personAId)
  }

  const handlePickPerson = (pid) => {
    if (pickingSlot === 'A') {
      setPersonAId(pid)
      setQuery('')
      setPickingSlot(personBId ? null : 'B')
    } else {
      setPersonBId(pid)
      setQuery('')
      setPickingSlot(personAId ? null : 'A')
    }
  }

  const getParentsSummary = (personId) => {
    const parents = graph?.parentsOf.get(personId) || []
    if (parents.length === 0) return ''
    return `of ${parents.map((p) => getFullName(p.person)).join(' & ')}`
  }

  return (
    <div className="space-y-4">
      {/* Two-slot Person Selector Header */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        <PersonSlotCard
          label={t('firstPerson')}
          clearAriaLabel="Clear first person"
          person={personA}
          generation={personA ? generationMap.get(personA.id) : null}
          isActive={pickingSlot === 'A'}
          onClick={() => {
            setQuery('')
            setPickingSlot((prev) => (prev === 'A' && personA && personB ? null : 'A'))
          }}
          onClear={() => {
            setPersonAId('')
            setPickingSlot('A')
          }}
        />

        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleSwap}
            title="Swap people"
            aria-label="Swap first and second person"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
        </div>

        <PersonSlotCard
          label={t('secondPerson')}
          clearAriaLabel="Clear second person"
          person={personB}
          generation={personB ? generationMap.get(personB.id) : null}
          isActive={pickingSlot === 'B'}
          onClick={() => {
            setQuery('')
            setPickingSlot((prev) => (prev === 'B' && personA && personB ? null : 'B'))
          }}
          onClear={() => {
            setPersonBId('')
            setPickingSlot('B')
          }}
        />
      </div>

      {/* In-Flow Selector OR Relationship Result (never overlapping!) */}
      {pickingSlot ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-muted/45 px-3.5 py-2.5">
            <span className={`text-xs font-semibold text-text ${isUrdu ? 'font-urdu text-sm' : ''}`}>
              {pickingSlot === 'A' ? t('chooseFirstPerson') : t('chooseSecondPerson')}
            </span>
            {personA && personB ? (
              <button
                type="button"
                onClick={() => setPickingSlot(null)}
                className={`cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-surface ${isUrdu ? 'font-urdu' : ''}`}
              >
                {t('backToResult')}
              </button>
            ) : null}
          </div>

          <div className="border-b border-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('filterMembersToCompare')}
                dir={isUrdu ? 'rtl' : 'ltr'}
                aria-label="Filter family members to compare"
                className={`h-9 w-full rounded-xl border border-border bg-surface-muted/55 pr-3 pl-9 text-sm text-text placeholder:text-text-muted/70 focus:border-primary focus:bg-surface focus:outline-none ${isUrdu ? 'font-urdu' : ''}`}
              />
            </div>
          </div>

          <div className="max-h-64 divide-y divide-border overflow-y-auto">
            {filteredPeople.length === 0 ? (
              <div className={`px-4 py-8 text-center text-sm text-text-muted ${isUrdu ? 'font-urdu' : ''}`}>
                {t('noMatchFound')}
              </div>
            ) : (
              filteredPeople.map((p) => {
                const isSelected = selectedInSlot === p.id
                const gen = generationMap.get(p.id)
                const parentHint = getParentsSummary(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePickPerson(p.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-muted/70 ${
                      isSelected ? 'bg-surface-muted/60' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar person={p} size="sm" showStatusDot />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-text">
                            {getFullName(p)}
                          </span>
                          {gen ? (
                            <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-muted">
                              G{gen}
                            </span>
                          ) : null}
                        </div>
                        <div className="truncate text-xs text-text-muted">
                          {parentHint || p.current_city || p.birth_place || 'Khan Family'}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs text-text-muted">
                        {formatLifespan(p)}
                      </span>
                      {isSelected ? <Check className="h-4 w-4 text-primary" /> : null}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      ) : result && personA && personB ? (
        <div className="rounded-2xl border border-border bg-surface-muted/45 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                {t('relationshipSummary')}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <span className={`text-lg font-bold text-text ${isUrdu ? 'font-urdu text-xl' : ''}`}>
                  {result.bloodLabel
                    ? translateBloodLabel(language, result.bloodLabel)
                    : t('connectedRelatives')}
                </span>
              </div>
              {culturalRelation ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                  <span>
                    <strong className="text-text">{getFullName(personB)}</strong> is{' '}
                    <strong className="text-text">{getFullName(personA)}</strong>&apos;s
                  </span>
                  <CulturalRelationBadge relation={culturalRelation} />
                </div>
              ) : null}
            </div>
            {result.steps.length > 0 ? (
              <Badge tone="primary" className={isUrdu ? 'font-urdu text-xs' : ''}>
                {result.steps.length}{' '}
                {result.steps.length === 1 ? t('stepSingular') : t('stepPlural')}
              </Badge>
            ) : null}
          </div>

          {result.steps.length > 0 ? (
            <div className="mt-4 space-y-2">
              <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                {t('connectionPath')}
              </p>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                {result.steps.map((step, idx) => (
                  <div
                    key={`${step.from.id}-${step.to.id}-${idx}`}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        navigate(`/people/${step.from.id}`)
                        onClose()
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-text hover:text-primary"
                    >
                      <Avatar person={step.from} size="xs" />
                      <span>{getFullName(step.from)}</span>
                    </button>

                    <span className={`inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-primary ${isUrdu ? 'font-urdu text-xs leading-none' : ''}`}>
                      <ArrowRight className="h-3 w-3" />
                      <span>{translateStepLabel(language, step.relationLabel)}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        navigate(`/people/${step.to.id}`)
                        onClose()
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-text hover:text-primary"
                    >
                      <Avatar person={step.to} size="xs" />
                      <span>{getFullName(step.to)}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className={`mt-3 text-sm text-text-muted ${isUrdu ? 'font-urdu' : ''}`}>
              {result.summary ? t('noPathRecorded') : ''}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onFocusPerson(personA.id)
                onClose()
              }}
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                {t('focusPersonBtn', { name: personA.first_name })}
              </span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                onFocusPerson(personB.id)
                onClose()
              }}
            >
              <GitFork className="h-3.5 w-3.5" />
              <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                {t('focusPersonBtn', { name: personB.first_name })}
              </span>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function RelationFinderModal({
  open,
  onClose,
  persons,
  graph,
  initialPersonAId,
  initialPersonBId,
  onFocusPerson,
}) {
  const { isUrdu, t } = useLanguage()
  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-2xl"
      title={
        <span className={isUrdu ? 'font-urdu text-xl' : ''}>{t('relationshipFinder')}</span>
      }
      subtitle={
        <span className={isUrdu ? 'font-urdu text-sm' : ''}>
          {t('relationshipFinderSubtitle')}
        </span>
      }
    >
      {open ? (
        <RelationFinderBody
          key={`${initialPersonAId || ''}-${initialPersonBId || ''}`}
          persons={persons}
          graph={graph}
          initialPersonAId={initialPersonAId}
          initialPersonBId={initialPersonBId}
          onClose={onClose}
          onFocusPerson={onFocusPerson}
        />
      ) : null}
    </Modal>
  )
}

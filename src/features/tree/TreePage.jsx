import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUp, Check, ChevronDown, Expand, GitFork, Layers, RotateCcw, Users } from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { Avatar, EmptyState } from '../../components/ui/Avatar'
import { formatLifespan, getFullName } from '../../lib/format'
import { useSession } from '../auth/useSession'
import { useLanguage } from '../i18n/useLanguage'
import {
  AddChildModal,
  AddParentModal,
  AddSiblingModal,
  SpouseUnionModal,
} from '../links/RelationshipModals'
import { PersonPhotoModal } from '../people/PersonPhotoModal'
import { SidePanel } from './SidePanel'
import { TreeCanvas } from './TreeCanvas'
import { useTreeView } from './treeSidebarContext'

function DepthSelector({ generationsCount, maxDepth, onChange }) {
  const { isUrdu, t } = useLanguage()
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const options = [
    { value: null, label: t('allGensLabel', { count: generationsCount }) },
    ...Array.from({ length: generationsCount - 1 }, (_, i) => ({
      value: i + 2,
      label: t('nGenerations', { count: i + 2 }),
    })),
  ]

  const activeLabel =
    maxDepth === null
      ? t('allGensLabel', { count: generationsCount })
      : t('nGensShort', { count: maxDepth })

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Visible generations"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted/60"
      >
        <Layers className="h-3.5 w-3.5 text-text-muted" />
        <span className={`whitespace-nowrap ${isUrdu ? 'font-urdu text-sm leading-none' : ''}`}>
          {activeLabel}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
      </button>

      {open ? (
        <div className="absolute top-full left-0 z-40 mt-1.5 w-44 space-y-0.5 overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-xl">
          {options.map((opt) => {
            const isSelected = opt.value === maxDepth
            return (
              <button
                key={opt.value ?? 'all'}
                type="button"
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-primary/10 font-semibold text-primary'
                    : 'text-text hover:bg-surface-muted'
                }`}
              >
                <span>{opt.label}</span>
                {isSelected ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function OutsideTreePopover({ people, graph, onFocusPerson, onSelectRoot }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  if (!people || people.length === 0) return null

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Members outside the active descendants root (e.g. married-in parents or unlinked people)"
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-warning/40 bg-warning/10 px-2.5 text-xs font-medium text-[#8A5A00] transition-colors hover:bg-warning/20"
      >
        <Users className="h-3.5 w-3.5" />
        <span className="whitespace-nowrap">Outside Tree ({people.length})</span>
        <ChevronDown className="h-3 w-3 opacity-80" />
      </button>

      {open ? (
        <div className="absolute top-full left-0 z-40 mt-1.5 w-72 overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
          <div className="border-b border-border bg-surface-muted/50 px-3.5 py-2 text-[11px] text-text-muted">
            Not under the active root (married-in parents or unlinked members):
          </div>
          <div className="max-h-64 divide-y divide-border overflow-y-auto">
            {people.map((p) => {
              const hasParents = (graph.parentsOf.get(p.id) || []).length > 0
              const hasChildren = (graph.childrenOf.get(p.id) || []).length > 0
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-surface-muted/50"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar person={p} size="xs" showStatusDot />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-text">{getFullName(p)}</div>
                      <div className="truncate font-mono text-[10.5px] text-text-muted">
                        {formatLifespan(p)}
                        {!hasParents && !hasChildren ? ' · Unlinked' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {hasChildren ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRoot(p.id)
                          setOpen(false)
                        }}
                        className="cursor-pointer rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-text hover:border-primary/40 hover:text-primary"
                      >
                        Root
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        onFocusPerson(p.id)
                        setOpen(false)
                      }}
                      className="cursor-pointer rounded-lg bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary hover:text-white"
                    >
                      Focus
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function TreePage() {
  const navigate = useNavigate()
  const { canEdit } = useSession()
  const { isUrdu, t } = useLanguage()
  const {
    persons,
    graph,
    isLoading,
    error,
    viewMode,
    defaultRootId,
    activeRootId,
    activeFocusId,
    activeSelectedId,
    highlightedPersonId,
    lineageTrace,
    layout,
    outsideTreePeople,
    generationByPersonId,
    generationsCount,
    collapsedIds,
    maxDepth,
    selectedPerson,
    setRootPersonId,
    setHoveredPersonId,
    setMaxDepth,
    toggleCollapseHost,
    expandAllBranches,
    resetToDefaultRoot,
    switchToDescendants,
    switchToFocus,
    selectPerson,
    locatePerson,
    handleSelectCard,
    handleDoubleClickCard,
    registerControls,
    openRelationFinder,
    openRelativesDirectory,
    openGuide,
  } = useTreeView()

  const [relModal, setRelModal] = useState(null)

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !relModal && activeSelectedId) {
        selectPerson('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [relModal, activeSelectedId, selectPerson])

  if (error) {
    return (
      <div className="p-6">
        <EmptyState
          icon={GitFork}
          title="Unable to load family tree"
          description={error.message || 'Check your connection and refresh.'}
        />
      </div>
    )
  }

  const hasCustomTreeState =
    viewMode === 'descendants' &&
    (activeRootId !== defaultRootId || collapsedIds.size > 0 || maxDepth !== null)

  const rootParents =
    viewMode === 'descendants' && activeRootId ? graph.parentsOf.get(activeRootId) || [] : []
  const primaryRootParent =
    rootParents.find((p) => p.person?.gender === 'male') || rootParents[0] || null

  const modalTargetPerson = relModal?.personId ? graph.personById.get(relModal.personId) : selectedPerson

  const openQuickRelModal = (relationType, personId) => {
    setRelModal({ type: relationType, personId })
  }

  return (
    <div className="relative flex flex-1 min-h-0 flex-col">
      <h1 className="sr-only">The Khan Family Tree</h1>

      {/* Floating Top-Left Tree Control Bar */}
      {!isLoading && persons.length > 0 ? (
        <div
          className={`pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-wrap items-center gap-2 transition-all duration-200 ${
            selectedPerson ? 'lg:pr-[376px]' : ''
          }`}
        >
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-1.5 shadow-sm sm:flex-nowrap">
            <div className="grid h-8 shrink-0 grid-cols-2 items-center rounded-xl border border-border/80 bg-surface-muted/75 p-0.5">
              <button
                type="button"
                onClick={switchToDescendants}
                className={`flex h-full cursor-pointer items-center justify-center rounded-lg px-2.5 text-xs font-medium transition-all ${
                  isUrdu ? 'font-urdu text-sm leading-none' : ''
                } ${
                  viewMode === 'descendants'
                    ? 'bg-surface font-semibold text-text shadow-xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                {t('descendants')}
              </button>
              <button
                type="button"
                onClick={() => switchToFocus()}
                className={`flex h-full cursor-pointer items-center justify-center rounded-lg px-2.5 text-xs font-medium transition-all ${
                  isUrdu ? 'font-urdu text-sm leading-none' : ''
                } ${
                  viewMode === 'focus'
                    ? 'bg-surface font-semibold text-text shadow-xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                {t('focus')}
              </button>
            </div>

            <div className="w-44 shrink-0 sm:w-48">
              <PersonPicker
                compact
                allowClear={false}
                prefixLabel={viewMode === 'descendants' ? t('rootPrefix') : t('focusPrefix')}
                persons={persons}
                graph={graph}
                value={viewMode === 'descendants' ? activeRootId : activeFocusId}
                onChange={(nextId) => {
                  if (!nextId) return
                  if (viewMode === 'descendants') {
                    setRootPersonId(nextId)
                  } else {
                    switchToFocus(nextId)
                  }
                }}
                placeholder={t('selectMember')}
              />
            </div>

            {viewMode === 'descendants' && primaryRootParent ? (
              <button
                type="button"
                onClick={() => setRootPersonId(primaryRootParent.parentId)}
                title={`Go up to parent: ${getFullName(primaryRootParent.person)}`}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:border-primary/40 hover:text-primary"
              >
                <ArrowUp className="h-3.5 w-3.5 text-primary" />
                <span className="hidden md:inline whitespace-nowrap">
                  {primaryRootParent.person.first_name}
                </span>
              </button>
            ) : null}

            {viewMode === 'descendants' && generationsCount > 2 ? (
              <DepthSelector
                generationsCount={generationsCount}
                maxDepth={maxDepth}
                onChange={setMaxDepth}
              />
            ) : null}

            {viewMode === 'descendants' && outsideTreePeople?.length > 0 ? (
              <OutsideTreePopover
                people={outsideTreePeople}
                graph={graph}
                onFocusPerson={(pid) => switchToFocus(pid)}
                onSelectRoot={(pid) => setRootPersonId(pid)}
              />
            ) : null}

            {collapsedIds.size > 0 || maxDepth !== null ? (
              <button
                type="button"
                onClick={expandAllBranches}
                title={t('expandAll')}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-primary hover:bg-surface-muted"
              >
                <Expand className="h-3.5 w-3.5" />
                <span className={`hidden md:inline ${isUrdu ? 'font-urdu text-sm leading-none' : ''}`}>
                  {t('expandAll')}
                </span>
              </button>
            ) : null}

            {hasCustomTreeState ? (
              <button
                type="button"
                onClick={resetToDefaultRoot}
                title={t('reset')}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text-muted hover:bg-surface-muted hover:text-text"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className={`hidden md:inline ${isUrdu ? 'font-urdu text-sm leading-none' : ''}`}>
                  {t('reset')}
                </span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className={`flex flex-1 min-h-[480px] items-center justify-center bg-surface-muted text-sm text-text-muted ${isUrdu ? 'font-urdu text-base' : ''}`}>
          {t('loadingTree')}
        </div>
      ) : persons.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={GitFork}
            title={t('noFamilyMembersYet')}
            description={t('addFirstPersonHint')}
          />
        </div>
      ) : (
        <div className="relative flex flex-1 min-h-0 flex-col">
          <TreeCanvas
            mode={viewMode}
            graph={graph}
            layout={layout}
            selectedPersonId={activeSelectedId}
            highlightedPersonId={highlightedPersonId}
            lineageTrace={lineageTrace}
            generationByPersonId={generationByPersonId}
            canEdit={canEdit}
            hasInspectorOpen={Boolean(selectedPerson)}
            onSelectCard={handleSelectCard}
            onDoubleClickCard={handleDoubleClickCard}
            onHoverPerson={setHoveredPersonId}
            onFocusPerson={(pid) => switchToFocus(pid)}
            onOpenProfile={(pid) => navigate(`/people/${pid}`)}
            onOpenPhoto={(pid) => setRelModal({ type: 'photo', personId: pid })}
            onQuickAdd={(pid) => openQuickRelModal('child', pid)}
            onToggleCollapseHost={toggleCollapseHost}
            onClearSelection={() => {
              if (activeSelectedId) selectPerson('')
            }}
            onOpenGuide={openGuide}
            registerControls={registerControls}
          />

          {/* Slide-over Inspector Drawer */}
          {selectedPerson ? (
            <div className="fixed inset-x-0 bottom-0 z-30 h-[62vh] max-h-[540px] lg:absolute lg:inset-x-auto lg:top-3 lg:right-3 lg:bottom-3 lg:h-auto lg:max-h-none lg:w-[360px]">
              <SidePanel
                key={selectedPerson.id}
                person={selectedPerson}
                graph={graph}
                generation={generationByPersonId.get(selectedPerson.id)}
                viewMode={viewMode}
                isFocusCenter={viewMode === 'focus' && activeFocusId === selectedPerson.id}
                canEdit={canEdit}
                onClose={() => selectPerson('')}
                onLocate={() => locatePerson(selectedPerson.id)}
                onSelectPerson={(pid) => selectPerson(pid)}
                onSetFocusCenter={(pid) => switchToFocus(pid)}
                onBackToDescendants={switchToDescendants}
                onCompareRelation={(pid) => openRelationFinder(pid)}
                onOpenRelatives={(pid) => openRelativesDirectory(pid)}
                onOpenRelModal={(type) => openQuickRelModal(type, selectedPerson.id)}
                onOpenPhotoModal={(pid) => setRelModal({ type: 'photo', personId: pid })}
              />
            </div>
          ) : null}
        </div>
      )}

      {/* Portrait Photo & Quick-Link Modals */}
      {modalTargetPerson ? (
        <>
          <PersonPhotoModal
            key={`photo-${modalTargetPerson.id}`}
            open={relModal?.type === 'photo'}
            onClose={() => setRelModal(null)}
            person={modalTargetPerson}
          />
          <AddParentModal
            key={`add-parent-${modalTargetPerson.id}`}
            open={relModal?.type === 'parent'}
            onClose={() => setRelModal(null)}
            person={modalTargetPerson}
            persons={persons}
            graph={graph}
            origin="tree"
          />
          <SpouseUnionModal
            key={`add-spouse-${modalTargetPerson.id}`}
            open={relModal?.type === 'spouse'}
            onClose={() => setRelModal(null)}
            person={modalTargetPerson}
            persons={persons}
            graph={graph}
            origin="tree"
          />
          <AddChildModal
            key={`add-child-${modalTargetPerson.id}`}
            open={relModal?.type === 'child'}
            onClose={() => setRelModal(null)}
            person={modalTargetPerson}
            persons={persons}
            graph={graph}
            origin="tree"
          />
          <AddSiblingModal
            key={`add-sibling-${modalTargetPerson.id}`}
            open={relModal?.type === 'sibling'}
            onClose={() => setRelModal(null)}
            person={modalTargetPerson}
            persons={persons}
            graph={graph}
            origin="tree"
            onSwitchToAddParent={() => setRelModal({ type: 'parent', personId: modalTargetPerson.id })}
          />
        </>
      ) : null}
    </div>
  )
}

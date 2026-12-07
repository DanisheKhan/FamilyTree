import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronDown, Expand, GitFork, Layers, RotateCcw } from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { EmptyState } from '../../components/ui/Avatar'
import { getFullName } from '../../lib/format'
import { useSession } from '../auth/useSession'
import { useLanguage } from '../i18n/useLanguage'
import { PersonFormEditor } from '../people/PersonFormPage'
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
        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2 text-[11px] font-medium text-text transition-colors hover:bg-surface-muted/60 sm:h-8 sm:gap-1.5 sm:px-2.5 sm:text-xs"
      >
        <Layers className="h-3.5 w-3.5 shrink-0 text-text-muted" />
        <span className={`whitespace-nowrap ${isUrdu ? 'font-urdu text-sm leading-none' : ''}`}>
          {activeLabel}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />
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
    creatorPersonId,
    creatorPerson,
    activeRootId,
    activeFocusId,
    activeSelectedId,
    highlightedPersonId,
    lineageTrace,
    layout,
    generationByPersonId,
    generationsCount,
    collapsedIds,
    maxDepth,
    selectedPerson,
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
    handleJumpSearch,
    registerControls,
    openGuide,
  } = useTreeView()

  const [relModal, setRelModal] = useState(null)
  const [quickLinkState, setQuickLinkState] = useState(null)
  const [editingPersonId, setEditingPersonId] = useState('')

  const sheetRef = useRef(null)
  const sheetDragRef = useRef({ active: false, startY: 0, deltaY: 0 })

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !relModal) {
        if (editingPersonId) {
          setEditingPersonId('')
        } else if (quickLinkState) {
          setQuickLinkState(null)
        } else if (activeSelectedId) {
          selectPerson('')
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [relModal, editingPersonId, quickLinkState, activeSelectedId, selectPerson])

  const openQuickLinkPanel = useCallback((relationType, personId) => {
    if (!personId) return
    setEditingPersonId('')
    setQuickLinkState({ personId, relation: relationType })
  }, [])

  const openEditPanel = useCallback((personId) => {
    if (!personId) return
    setQuickLinkState(null)
    setEditingPersonId(personId)
  }, [])

  const handleFocusPerson = useCallback((pid) => switchToFocus(pid), [switchToFocus])
  const handleOpenProfile = useCallback((pid) => navigate(`/people/${pid}`), [navigate])
  const handleOpenPhoto = useCallback((pid) => setRelModal({ type: 'photo', personId: pid }), [])
  const handleQuickAdd = useCallback((pid) => openQuickLinkPanel('child', pid), [openQuickLinkPanel])
  const handleClearSelection = useCallback(() => {
    setEditingPersonId('')
    setQuickLinkState(null)
    if (activeSelectedId) selectPerson('')
  }, [activeSelectedId, selectPerson])
  const handleCardSelect = useCallback(
    (card) => {
      setEditingPersonId('')
      setQuickLinkState(null)
      handleSelectCard(card)
    },
    [handleSelectCard],
  )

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

  const modalTargetPerson = relModal?.personId ? graph.personById.get(relModal.personId) : selectedPerson
  const editingPerson =
    canEdit && editingPersonId ? graph.personById.get(editingPersonId) : null
  const quickLinkPerson =
    canEdit && quickLinkState?.personId ? graph.personById.get(quickLinkState.personId) : null
  const hasDrawerOpen = Boolean(selectedPerson || quickLinkPerson || editingPerson)

  return (
    <div className="relative flex flex-1 min-h-0 flex-col">
      <h1 className="sr-only">The Khan Family Tree</h1>

      {/* Floating Top-Left Tree Control Bar */}
      {!isLoading && persons.length > 0 ? (
        <div
          className={`pointer-events-none absolute top-2.5 right-2.5 left-2.5 z-20 flex flex-wrap items-center gap-2 transition-all duration-200 sm:top-3 sm:right-3 sm:left-3 ${
            hasDrawerOpen ? 'lg:pr-[376px]' : ''
          }`}
        >
          <div className="pointer-events-auto flex w-fit max-w-full flex-wrap items-center gap-1 rounded-2xl border border-border bg-surface p-1 shadow-sm sm:flex-nowrap sm:gap-1.5 sm:p-1.5">
            <div className="inline-flex h-7 shrink-0 items-center rounded-xl border border-border/80 bg-surface-muted/75 p-0.5 sm:h-8">
              <button
                type="button"
                onClick={switchToDescendants}
                className={`flex h-full cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-2 text-[11px] font-medium transition-all sm:px-2.5 sm:text-xs ${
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
                className={`flex h-full cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-2 text-[11px] font-medium transition-all sm:px-2.5 sm:text-xs ${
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

            {viewMode === 'focus' ? (
              <div className="w-36 shrink-0 sm:w-48">
                <PersonPicker
                  compact
                  allowClear={false}
                  prefixLabel={t('focusPrefix')}
                  persons={persons}
                  graph={graph}
                  value={activeFocusId}
                  onChange={(nextId) => {
                    if (nextId) switchToFocus(nextId)
                  }}
                  placeholder={t('selectMember')}
                />
              </div>
            ) : null}

            {viewMode === 'descendants' && generationsCount > 2 ? (
              <DepthSelector
                generationsCount={generationsCount}
                maxDepth={maxDepth}
                onChange={setMaxDepth}
              />
            ) : null}

            {collapsedIds.size > 0 || maxDepth !== null ? (
              <button
                type="button"
                onClick={expandAllBranches}
                title={t('expandAll')}
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2 text-[11px] font-medium text-primary hover:bg-surface-muted sm:h-8 sm:px-2.5 sm:text-xs"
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
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2 text-[11px] font-medium text-text-muted hover:bg-surface-muted hover:text-text sm:h-8 sm:px-2.5 sm:text-xs"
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
        <div className={`flex flex-1 min-h-0 items-center justify-center bg-surface-muted text-sm text-text-muted ${isUrdu ? 'font-urdu text-base' : ''}`}>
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
            creatorPersonId={creatorPersonId}
            creatorPerson={creatorPerson}
            lineageTrace={lineageTrace}
            generationByPersonId={generationByPersonId}
            canEdit={canEdit}
            hasInspectorOpen={hasDrawerOpen}
            onSelectCard={handleCardSelect}
            onDoubleClickCard={handleDoubleClickCard}
            onHoverPerson={setHoveredPersonId}
            onFocusPerson={handleFocusPerson}
            onOpenProfile={handleOpenProfile}
            onOpenPhoto={handleOpenPhoto}
            onQuickAdd={handleQuickAdd}
            onToggleCollapseHost={toggleCollapseHost}
            onClearSelection={handleClearSelection}
            onOpenGuide={openGuide}
            onSelectCreator={handleJumpSearch}
            registerControls={registerControls}
          />

          {/* Slide-over Inspector / Inline Edit / Inline Quick-Add Drawer */}
          {hasDrawerOpen ? (
            <>
              <div
                className="fixed inset-0 z-25 bg-text/20 backdrop-blur-[0.5px] lg:hidden"
                onClick={handleClearSelection}
                aria-hidden="true"
              />
              <div
                ref={sheetRef}
                onTouchStart={(e) => {
                  const target = e.target instanceof Element ? e.target : null
                  if (!target?.closest('[data-sheet-handle="true"]')) return
                  const touch = e.touches[0]
                  if (!touch) return
                  sheetDragRef.current = { active: true, startY: touch.clientY, deltaY: 0 }
                  if (sheetRef.current) sheetRef.current.style.transition = 'none'
                }}
                onTouchMove={(e) => {
                  if (!sheetDragRef.current.active) return
                  const touch = e.touches[0]
                  if (!touch) return
                  const dy = Math.max(0, touch.clientY - sheetDragRef.current.startY)
                  sheetDragRef.current.deltaY = dy
                  if (sheetRef.current) {
                    sheetRef.current.style.transform = `translateY(${dy}px)`
                  }
                }}
                onTouchEnd={() => {
                  if (!sheetDragRef.current.active) return
                  const dy = sheetDragRef.current.deltaY
                  sheetDragRef.current.active = false
                  if (sheetRef.current) {
                    sheetRef.current.style.transition = ''
                    sheetRef.current.style.transform = ''
                  }
                  if (dy > 72) {
                    handleClearSelection()
                  }
                }}
                className={`fixed inset-x-0 bottom-0 z-30 transition-transform duration-150 lg:absolute lg:inset-x-auto lg:top-3 lg:right-3 lg:bottom-3 lg:h-auto lg:max-h-none lg:w-[360px] ${
                  editingPerson || quickLinkPerson
                    ? 'h-[88dvh] max-h-[88dvh]'
                    : 'h-[56dvh] max-h-[540px]'
                }`}
              >
                {editingPerson ? (
                  <aside
                    aria-label={`Edit ${getFullName(editingPerson)}`}
                    className="flex h-full w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-2xl lg:rounded-2xl lg:pb-0"
                  >
                    <div
                      data-sheet-handle="true"
                      className="flex touch-none justify-center pt-2.5 pb-1 lg:hidden"
                      aria-hidden="true"
                    >
                      <span className="h-1 w-10 rounded-full bg-border" />
                    </div>
                    <PersonFormEditor
                      key={`panel-edit:${editingPerson.id}`}
                      embedded
                      id={editingPerson.id}
                      isEditing
                      existingPerson={editingPerson}
                      originPage="tree"
                      originFocusId={viewMode === 'focus' ? activeFocusId : ''}
                      persons={persons}
                      graph={graph}
                      onCancel={() => setEditingPersonId('')}
                      onSaved={() => setEditingPersonId('')}
                      onDeleted={() => {
                        setEditingPersonId('')
                        selectPerson('')
                      }}
                    />
                  </aside>
                ) : quickLinkPerson && quickLinkState ? (
                  <aside
                    aria-label={`Add relative for ${getFullName(quickLinkPerson)}`}
                    className="flex h-full w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-2xl lg:rounded-2xl lg:pb-0"
                  >
                    <div
                      data-sheet-handle="true"
                      className="flex touch-none justify-center pt-2.5 pb-1 lg:hidden"
                      aria-hidden="true"
                    >
                      <span className="h-1 w-10 rounded-full bg-border" />
                    </div>
                    <PersonFormEditor
                      key={`panel:${quickLinkState.relation}:${quickLinkPerson.id}`}
                      embedded
                      isEditing={false}
                      quickRelation={quickLinkState.relation}
                      relativeId={quickLinkPerson.id}
                      relativePerson={quickLinkPerson}
                      originPage="tree"
                      originFocusId={viewMode === 'focus' ? activeFocusId : ''}
                      persons={persons}
                      graph={graph}
                      onSwitchRelation={(nextRel) =>
                        setQuickLinkState((prev) => (prev ? { ...prev, relation: nextRel } : prev))
                      }
                      onCancel={() => setQuickLinkState(null)}
                      onSaved={() => setQuickLinkState(null)}
                    />
                  </aside>
                ) : selectedPerson ? (
                  <SidePanel
                    key={selectedPerson.id}
                    person={selectedPerson}
                    graph={graph}
                    generation={generationByPersonId.get(selectedPerson.id)}
                    isCreator={Boolean(creatorPersonId && selectedPerson.id === creatorPersonId)}
                    canEdit={canEdit}
                    onClose={() => {
                      setEditingPersonId('')
                      selectPerson('')
                    }}
                    onLocate={() => locatePerson(selectedPerson.id)}
                    onSelectPerson={(pid) => {
                      setEditingPersonId('')
                      setQuickLinkState(null)
                      selectPerson(pid)
                    }}
                    onOpenRelModal={(type) => openQuickLinkPanel(type, selectedPerson.id)}
                    onOpenPhotoModal={(pid) => setRelModal({ type: 'photo', personId: pid })}
                    onEditPerson={openEditPanel}
                  />
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Portrait Photo Modal */}
      {modalTargetPerson ? (
        <PersonPhotoModal
          key={`photo-${modalTargetPerson.id}`}
          open={relModal?.type === 'photo'}
          onClose={() => setRelModal(null)}
          person={modalTargetPerson}
        />
      ) : null}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Expand, GitFork, RotateCcw } from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { EmptyState } from '../../components/ui/Avatar'
import { Select } from '../../components/ui/FormFields'
import { useSession } from '../auth/useSession'
import {
  AddChildModal,
  AddParentModal,
  AddSiblingModal,
  SpouseUnionModal,
} from '../links/RelationshipModals'
import { SidePanel } from './SidePanel'
import { TreeCanvas } from './TreeCanvas'
import { useTreeView } from './treeSidebarContext'

export function TreePage() {
  const navigate = useNavigate()
  const { canEdit } = useSession()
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
    generationByPersonId,
    generationsCount,
    zoomScale,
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
    handleScaleChange,
    openRelationFinder,
  } = useTreeView()

  const [relModal, setRelModal] = useState(null)

  // Esc clears inspector selection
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

  const modalTargetPerson = relModal?.personId ? graph.personById.get(relModal.personId) : selectedPerson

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
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface/95 p-1.5 shadow-sm backdrop-blur-xs">
            {/* Mode Segmented Toggle */}
            <div className="grid grid-cols-2 rounded-xl border border-border/80 bg-surface-muted/75 p-0.5">
              <button
                type="button"
                onClick={switchToDescendants}
                className={`h-7 cursor-pointer rounded-lg px-2.5 text-xs font-medium transition-all ${
                  viewMode === 'descendants'
                    ? 'bg-surface font-semibold text-text shadow-xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Descendants
              </button>
              <button
                type="button"
                onClick={() => switchToFocus()}
                className={`h-7 cursor-pointer rounded-lg px-2.5 text-xs font-medium transition-all ${
                  viewMode === 'focus'
                    ? 'bg-surface font-semibold text-text shadow-xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Focus
              </button>
            </div>

            {/* Searchable Root / Focus Picker */}
            <div className="w-44 sm:w-52">
              <PersonPicker
                compact
                prefixLabel={viewMode === 'descendants' ? 'Root:' : 'Focus:'}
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
                placeholder="Select member..."
              />
            </div>

            {/* Generation Depth Filter (Descendants mode) */}
            {viewMode === 'descendants' && generationsCount > 2 ? (
              <Select
                size="sm"
                aria-label="Visible generations"
                value={maxDepth === null ? 'all' : String(maxDepth)}
                onChange={(e) => {
                  const val = e.target.value
                  setMaxDepth(val === 'all' ? null : Number(val))
                }}
                className="h-8 w-auto min-w-[100px] rounded-xl text-xs"
              >
                <option value="all">All {generationsCount} Gens</option>
                {Array.from({ length: generationsCount - 1 }, (_, i) => i + 2).map((d) => (
                  <option key={d} value={d}>
                    {d} Generations
                  </option>
                ))}
              </Select>
            ) : null}

            {/* Quick Expand / Reset Actions */}
            {collapsedIds.size > 0 || maxDepth !== null ? (
              <button
                type="button"
                onClick={expandAllBranches}
                title="Expand all collapsed branches"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-primary hover:bg-surface-muted"
              >
                <Expand className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Expand All</span>
              </button>
            ) : null}

            {hasCustomTreeState ? (
              <button
                type="button"
                onClick={resetToDefaultRoot}
                title="Reset to default root ancestor"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text-muted hover:bg-surface-muted hover:text-text"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex flex-1 min-h-[480px] items-center justify-center bg-surface-muted text-sm text-text-muted">
          Loading family tree...
        </div>
      ) : persons.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={GitFork}
            title="No family members yet"
            description="Add the first person to begin building the Khan family tree."
          />
        </div>
      ) : (
        <div className="relative flex flex-1 min-h-0 flex-col">
          <TreeCanvas
            mode={viewMode}
            layout={layout}
            selectedPersonId={activeSelectedId}
            highlightedPersonId={highlightedPersonId}
            lineageTrace={lineageTrace}
            generationByPersonId={generationByPersonId}
            zoomScale={zoomScale}
            canEdit={canEdit}
            hasInspectorOpen={Boolean(selectedPerson)}
            onSelectCard={handleSelectCard}
            onDoubleClickCard={handleDoubleClickCard}
            onHoverPerson={setHoveredPersonId}
            onFocusPerson={(pid) => switchToFocus(pid)}
            onOpenProfile={(pid) => navigate(`/people/${pid}`)}
            onQuickAdd={(pid) => {
              setRelModal({ type: 'child', personId: pid })
            }}
            onToggleCollapseHost={toggleCollapseHost}
            onClearSelection={() => {
              if (activeSelectedId) selectPerson('')
            }}
            onScaleChange={handleScaleChange}
            registerControls={registerControls}
          />

          {/* Slide-over Inspector Drawer (Right overlay on Desktop, Bottom Sheet on Mobile) */}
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
                onOpenRelModal={(type) => setRelModal({ type, personId: selectedPerson.id })}
              />
            </div>
          ) : null}
        </div>
      )}

      {/* Inline Relationship Modals accessible directly from the Tree */}
      {modalTargetPerson ? (
        <>
          <AddParentModal
            key={`parent-${modalTargetPerson.id}`}
            open={relModal?.type === 'parent'}
            onClose={() => setRelModal(null)}
            person={modalTargetPerson}
            persons={persons}
            graph={graph}
          />
          <SpouseUnionModal
            key={`spouse-${modalTargetPerson.id}`}
            open={relModal?.type === 'spouse'}
            onClose={() => setRelModal(null)}
            person={modalTargetPerson}
            persons={persons}
            graph={graph}
          />
          <AddChildModal
            key={`child-${modalTargetPerson.id}`}
            open={relModal?.type === 'child'}
            onClose={() => setRelModal(null)}
            person={modalTargetPerson}
            persons={persons}
            graph={graph}
          />
          <AddSiblingModal
            key={`sibling-${modalTargetPerson.id}`}
            open={relModal?.type === 'sibling'}
            onClose={() => setRelModal(null)}
            person={modalTargetPerson}
            persons={persons}
            graph={graph}
          />
        </>
      ) : null}
    </div>
  )
}

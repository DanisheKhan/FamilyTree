import { GitFork } from 'lucide-react'
import { EmptyState } from '../../components/ui/Avatar'
import { Chip } from '../../components/ui/Badge'
import { useSession } from '../auth/useSession'
import { SidePanel } from './SidePanel'
import { TreeCanvas } from './TreeCanvas'
import { useTreeView } from './treeSidebarContext'

export function TreePage() {
  const { canEdit } = useSession()
  const {
    persons,
    graph,
    isLoading,
    error,
    viewMode,
    activeSelectedId,
    highlightedPersonId,
    layout,
    generationsCount,
    zoomScale,
    selectedPerson,
    selectPerson,
    locatePerson,
    switchToFocus,
    handleSelectCard,
    handleScaleChange,
    registerControls,
  } = useTreeView()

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

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Minimized single-row header bar to give maximum space to the tree canvas */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2 lg:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="eyebrow hidden sm:inline">KHAN FAMILY</span>
          <span className="hidden text-text-muted/50 sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="truncate text-sm font-semibold tracking-tight text-text">
            The Khan Family Tree
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          <Chip className="px-2.5 py-0.5 text-[11px]">
            <span className="font-mono font-semibold">{persons.length}</span>
            <span>Members</span>
          </Chip>
          <Chip className="px-2.5 py-0.5 text-[11px]">
            <span className="font-mono font-semibold">{generationsCount}</span>
            <span>Generations</span>
          </Chip>
        </div>
      </div>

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
        <div className="flex flex-1 min-h-0 flex-col">
          <TreeCanvas
            mode={viewMode}
            layout={layout}
            selectedPersonId={activeSelectedId}
            highlightedPersonId={highlightedPersonId}
            zoomScale={zoomScale}
            fullBleed
            onSelectCard={handleSelectCard}
            onScaleChange={handleScaleChange}
            registerControls={registerControls}
          />

          {/* Mobile selected-person card (desktop shows this in the left sidebar) */}
          {selectedPerson ? (
            <div className="border-t border-border bg-bg p-4 lg:hidden">
              <SidePanel
                person={selectedPerson}
                graph={graph}
                canEdit={canEdit}
                onClose={() => selectPerson('')}
                onLocate={() => locatePerson(selectedPerson.id)}
                onSelectPerson={(pid) => selectPerson(pid)}
                onSetFocusCenter={(pid) => switchToFocus(pid)}
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

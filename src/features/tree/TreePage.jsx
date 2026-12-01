import { GitFork } from 'lucide-react'
import { EmptyState } from '../../components/ui/Avatar'
import { Chip } from '../../components/ui/Badge'
import { PageHeader } from '../../components/ui/Card'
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
    switchToFocus,
    handleSelectCard,
    handleScaleChange,
    registerControls,
  } = useTreeView()

  if (error) {
    return (
      <EmptyState
        icon={GitFork}
        title="Unable to load family tree"
        description={error.message || 'Check your connection and refresh.'}
      />
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="KHAN FAMILY - FAMILY TREE"
        title="The Khan Family Tree"
        subtitle="Explore lineages, multiple marriages, and cousin-marriage blood relations across generations."
        actions={
          <>
            <Chip>
              <span className="font-mono font-semibold">{persons.length}</span>
              <span>Members</span>
            </Chip>
            <Chip>
              <span className="font-mono font-semibold">{generationsCount}</span>
              <span>Generations</span>
            </Chip>
          </>
        }
      />

      {isLoading ? (
        <div className="flex h-[520px] items-center justify-center rounded-2xl border border-border bg-surface text-sm text-text-muted">
          Loading family tree...
        </div>
      ) : persons.length === 0 ? (
        <EmptyState
          icon={GitFork}
          title="No family members yet"
          description="Add the first person to begin building the Khan family tree."
        />
      ) : (
        <div className="space-y-4">
          <TreeCanvas
            mode={viewMode}
            layout={layout}
            selectedPersonId={activeSelectedId}
            highlightedPersonId={highlightedPersonId}
            zoomScale={zoomScale}
            onSelectCard={handleSelectCard}
            onScaleChange={handleScaleChange}
            registerControls={registerControls}
          />

          {/* Mobile selected-person card (desktop shows this in the left sidebar) */}
          {selectedPerson ? (
            <div className="lg:hidden">
              <SidePanel
                person={selectedPerson}
                graph={graph}
                canEdit={canEdit}
                onClose={() => selectPerson('')}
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

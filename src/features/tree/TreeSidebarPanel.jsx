import { useEffect, useRef } from 'react'
import { Select } from '../../components/ui/FormFields'
import { getFullName } from '../../lib/format'
import { useSession } from '../auth/useSession'
import { SidePanel } from './SidePanel'
import { useTreeView } from './treeSidebarContext'

export function TreeSidebarPanel({ onActionNavigate }) {
  const { canEdit } = useSession()
  const {
    persons,
    unions,
    graph,
    viewMode,
    activeRootId,
    activeFocusId,
    livingCount,
    marriedCouplesCount,
    generationsCount,
    selectedPerson,
    setRootPersonId,
    switchToDescendants,
    switchToFocus,
    selectPerson,
    locatePerson,
  } = useTreeView()

  const inspectorRef = useRef(null)

  useEffect(() => {
    if (selectedPerson?.id && typeof inspectorRef.current?.scrollIntoView === 'function') {
      inspectorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [selectedPerson?.id])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Compact single-strip summary metrics */}
      <div
        className="grid shrink-0 grid-cols-4 divide-x divide-border rounded-xl border border-border bg-surface-muted/45 text-center"
        title={`${persons.length} members, ${generationsCount} generations, ${livingCount} living, ${marriedCouplesCount} active marriages (${unions.length} total unions)`}
      >
        <div className="px-1.5 py-2">
          <div className="font-mono text-sm font-semibold text-text">{persons.length}</div>
          <div className="text-[10px] font-medium uppercase tracking-[0.04em] text-text-muted">
            Members
          </div>
        </div>
        <div className="px-1.5 py-2">
          <div className="font-mono text-sm font-semibold text-text">{generationsCount}</div>
          <div className="text-[10px] font-medium uppercase tracking-[0.04em] text-text-muted">
            Gens
          </div>
        </div>
        <div className="px-1.5 py-2">
          <div className="font-mono text-sm font-semibold text-text">{livingCount}</div>
          <div className="text-[10px] font-medium uppercase tracking-[0.04em] text-text-muted">
            Living
          </div>
        </div>
        <div className="px-1.5 py-2">
          <div className="font-mono text-sm font-semibold text-text">{marriedCouplesCount}</div>
          <div className="text-[10px] font-medium uppercase tracking-[0.04em] text-text-muted">
            Couples
          </div>
        </div>
      </div>

      {/* Tree Mode & Root Controls */}
      <div className="shrink-0 space-y-2">
        <div className="grid grid-cols-2 rounded-xl border border-border bg-surface-muted p-0.5">
          <button
            type="button"
            onClick={switchToDescendants}
            className={`h-7 cursor-pointer rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'descendants'
                ? 'bg-surface text-text shadow-xs'
                : 'text-text-muted hover:text-text'
            }`}
          >
            Descendants
          </button>
          <button
            type="button"
            onClick={() => switchToFocus()}
            className={`h-7 cursor-pointer rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'focus'
                ? 'bg-surface text-text shadow-xs'
                : 'text-text-muted hover:text-text'
            }`}
          >
            Focus
          </button>
        </div>

        <div>
          <label className="mb-1 block px-0.5 text-[11px] font-medium text-text-muted">
            {viewMode === 'descendants' ? 'Start from ancestor' : 'Focus centre'}
          </label>
          <Select
            size="sm"
            aria-label={viewMode === 'descendants' ? 'Start tree from' : 'Focus tree on'}
            value={viewMode === 'descendants' ? activeRootId : activeFocusId}
            onChange={(e) => {
              const nextId = e.target.value
              if (viewMode === 'descendants') {
                setRootPersonId(nextId)
              } else {
                switchToFocus(nextId)
              }
            }}
          >
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {getFullName(p)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Dedicated Inspector Space for the Selected Person */}
      <div
        ref={inspectorRef}
        className="flex min-h-[260px] flex-1 flex-col border-t border-border pt-3"
      >
        {selectedPerson ? (
          <SidePanel
            person={selectedPerson}
            graph={graph}
            canEdit={canEdit}
            compact
            onClose={() => selectPerson('')}
            onLocate={() => {
              locatePerson(selectedPerson.id)
              onActionNavigate?.()
            }}
            onSelectPerson={(pid) => {
              selectPerson(pid)
              onActionNavigate?.()
            }}
            onSetFocusCenter={(pid) => {
              switchToFocus(pid)
              onActionNavigate?.()
            }}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-muted/35 p-4 text-center">
            <p className="eyebrow">SELECTED PERSON</p>
            <p className="mt-1.5 text-xs leading-relaxed text-text-muted">
              Click any member on the tree or search above to view their profile summary, relatives,
              and quick actions here.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Input, Select } from '../../components/ui/FormFields'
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
    handleJumpSearch,
  } = useTreeView()

  const [treeSearch, setTreeSearch] = useState('')

  const searchMatches = useMemo(() => {
    const q = treeSearch.trim().toLowerCase()
    if (!q) return []
    return persons
      .filter((p) => getFullName(p).toLowerCase().includes(q))
      .slice(0, 6)
  }, [persons, treeSearch])

  return (
    <div className="space-y-4">
      {/* Compact 2x2 Summary Stats */}
      <div className="border-t border-border pt-4">
        <p className="eyebrow px-1 pb-2">TREE OVERVIEW</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-border bg-surface-muted/60 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              Members
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-text">
              {persons.length}
            </div>
            <div className="text-[11px] text-text-muted">In archive</div>
          </div>
          <div className="rounded-xl border border-border bg-surface-muted/60 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              Generations
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-text">
              {generationsCount}
            </div>
            <div className="text-[11px] text-text-muted">From root</div>
          </div>
          <div className="rounded-xl border border-border bg-surface-muted/60 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              Living
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-text">
              {livingCount}
            </div>
            <div className="text-[11px] text-text-muted">Active</div>
          </div>
          <div className="rounded-xl border border-border bg-surface-muted/60 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              Marriages
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-text">
              {marriedCouplesCount}
            </div>
            <div className="text-[11px] text-text-muted">{unions.length} unions</div>
          </div>
        </div>
      </div>

      {/* Tree Controls */}
      <div className="space-y-3 border-t border-border pt-4">
        <p className="eyebrow px-1">TREE CONTROLS</p>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <Input
            size="sm"
            type="search"
            value={treeSearch}
            onChange={(e) => setTreeSearch(e.target.value)}
            placeholder="Jump to person..."
            aria-label="Jump to person on tree"
            className="pl-8"
          />
          {searchMatches.length > 0 ? (
            <div className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-border bg-surface shadow-md">
              {searchMatches.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setTreeSearch('')
                    handleJumpSearch(p.id)
                    onActionNavigate?.()
                  }}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-surface-muted"
                >
                  <span className="font-medium text-text">{getFullName(p)}</span>
                  <span className="font-mono text-text-muted">
                    {p.birth_date ? p.birth_date.slice(0, 4) : ''}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <label className="mb-1 block px-0.5 text-xs font-medium text-text-muted">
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

        <div className="grid grid-cols-2 rounded-xl border border-border bg-surface-muted p-1">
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
      </div>

      {/* Selected Person Details inside Left Sidebar */}
      <div className="border-t border-border pt-4">
        {selectedPerson ? (
          <SidePanel
            person={selectedPerson}
            graph={graph}
            canEdit={canEdit}
            compact
            onClose={() => selectPerson('')}
            onSelectPerson={(pid) => selectPerson(pid)}
            onSetFocusCenter={(pid) => {
              switchToFocus(pid)
              onActionNavigate?.()
            }}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-surface-muted/40 p-3.5">
            <p className="eyebrow">SELECTED PERSON</p>
            <p className="mt-1 text-xs text-text-muted">
              Click any person card on the tree to view their details and relatives.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

import { useCallback, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { GitFork, Maximize2, Search, ZoomIn, ZoomOut } from 'lucide-react'
import { EmptyState } from '../../components/ui/Avatar'
import { Chip } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, PageHeader, StatCard } from '../../components/ui/Card'
import { Input, Select } from '../../components/ui/FormFields'
import { getFullName } from '../../lib/format'
import { buildFocusTreeLayout } from '../../lib/treeLayout/focusLayout'
import { buildDescendantsTreeLayout } from '../../lib/treeLayout/householdTree'
import { useSession } from '../auth/useSession'
import { useFamilyData } from '../people/useFamilyData'
import { SidePanel } from './SidePanel'
import { TreeCanvas } from './TreeCanvas'

export function TreePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { canEdit } = useSession()
  const { persons, unions, settings, graph, isLoading, error } = useFamilyData()

  const defaultRootId = useMemo(() => {
    if (settings?.default_root_person_id && graph.personById.has(settings.default_root_person_id)) {
      return settings.default_root_person_id
    }
    const dated = [...persons]
      .filter((p) => p.birth_date)
      .sort((a, b) => a.birth_date.localeCompare(b.birth_date))
    return dated[0]?.id || persons[0]?.id || ''
  }, [settings, persons, graph.personById])

  const focusParam = searchParams.get('focus')
  const [localViewMode, setLocalViewMode] = useState('descendants')
  const [rootPersonId, setRootPersonId] = useState('')
  const [focusPersonId, setFocusPersonId] = useState('')
  const [selectedPersonId, setSelectedPersonId] = useState(undefined)
  const [highlightedPersonId, setHighlightedPersonId] = useState('')
  const [treeSearch, setTreeSearch] = useState('')

  const controlsRef = useRef(null)
  const registerControls = useCallback((controls) => {
    controlsRef.current = controls
  }, [])

  const viewMode = focusParam ? 'focus' : localViewMode

  const activeRootId =
    rootPersonId && graph.personById.has(rootPersonId) ? rootPersonId : defaultRootId
  const candidateSelectedId = selectedPersonId !== undefined ? selectedPersonId : focusParam || ''
  const activeSelectedId =
    candidateSelectedId && graph.personById.has(candidateSelectedId) ? candidateSelectedId : ''
  const activeFocusId =
    focusParam && graph.personById.has(focusParam)
      ? focusParam
      : focusPersonId && graph.personById.has(focusPersonId)
        ? focusPersonId
        : activeSelectedId || activeRootId

  const layout = useMemo(() => {
    if (viewMode === 'focus') {
      return buildFocusTreeLayout(graph, activeFocusId)
    }
    return buildDescendantsTreeLayout(graph, activeRootId)
  }, [viewMode, graph, activeRootId, activeFocusId])

  const livingCount = useMemo(() => persons.filter((p) => p.is_living).length, [persons])
  const marriedCouplesCount = useMemo(
    () => unions.filter((u) => u.status === 'married').length,
    [unions],
  )
  const generationsCount = useMemo(() => {
    if (viewMode === 'descendants') return layout.generations || 0
    return buildDescendantsTreeLayout(graph, activeRootId).generations || 0
  }, [viewMode, layout, graph, activeRootId])

  const handleSelectCard = (card) => {
    setSelectedPersonId(card.person.id)
    if (card.isLinkedDuplicate && viewMode === 'descendants') {
      const canonical = layout.cardLocations?.get(card.person.id)
      if (canonical) {
        setHighlightedPersonId(card.person.id)
        controlsRef.current?.focusPoint(canonical.x, canonical.y)
        window.setTimeout(() => setHighlightedPersonId(''), 1800)
      }
    }
  }

  const handleJumpSearch = (personId) => {
    setSelectedPersonId(personId)
    setHighlightedPersonId(personId)
    if (viewMode === 'focus') {
      setFocusPersonId(personId)
      setSearchParams({ focus: personId })
    } else {
      const loc = layout.cardLocations?.get(personId)
      if (loc) {
        controlsRef.current?.focusPoint(loc.x, loc.y)
      } else {
        setLocalViewMode('focus')
        setFocusPersonId(personId)
        setSearchParams({ focus: personId })
      }
    }
    window.setTimeout(() => setHighlightedPersonId(''), 1800)
  }

  const searchMatches = useMemo(() => {
    const q = treeSearch.trim().toLowerCase()
    if (!q) return []
    return persons
      .filter((p) => getFullName(p).toLowerCase().includes(q))
      .slice(0, 6)
  }, [persons, treeSearch])

  const selectedPerson = activeSelectedId ? graph.personById.get(activeSelectedId) : null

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
    <div className="space-y-6">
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

      {/* 4 stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="TOTAL MEMBERS" value={persons.length} caption="Recorded in archive" />
        <StatCard
          label="GENERATIONS"
          value={generationsCount}
          caption="From selected root"
        />
        <StatCard label="LIVING" value={livingCount} caption="Active family members" />
        <StatCard
          label="MARRIED COUPLES"
          value={marriedCouplesCount}
          caption={`${unions.length} total unions`}
        />
      </div>

      {/* Tree toolbar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            {/* Search-and-jump */}
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                type="search"
                value={treeSearch}
                onChange={(e) => setTreeSearch(e.target.value)}
                placeholder="Jump to person..."
                aria-label="Jump to person on tree"
                className="pl-9"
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

            {/* Start from / center person selector */}
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-xs font-medium text-text-muted">
                {viewMode === 'descendants' ? 'Start from:' : 'Centre:'}
              </span>
              <Select
                aria-label={viewMode === 'descendants' ? 'Start tree from' : 'Focus tree on'}
                value={viewMode === 'descendants' ? activeRootId : activeFocusId}
                onChange={(e) => {
                  const nextId = e.target.value
                  if (viewMode === 'descendants') {
                    setRootPersonId(nextId)
                  } else {
                    setFocusPersonId(nextId)
                    setSelectedPersonId(nextId)
                    setSearchParams({ focus: nextId })
                  }
                }}
                className="w-48 sm:w-56"
              >
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getFullName(p)}
                  </option>
                ))}
              </Select>
            </div>

            {/* View mode toggle */}
            <div className="inline-flex rounded-xl border border-border bg-surface-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setLocalViewMode('descendants')
                  if (searchParams.get('focus')) setSearchParams({})
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'descendants'
                    ? 'bg-surface text-text shadow-xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Descendants
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalViewMode('focus')
                  const target = activeFocusId || activeRootId
                  if (target) {
                    setFocusPersonId(target)
                    setSearchParams({ focus: target })
                  }
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'focus'
                    ? 'bg-surface text-text shadow-xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Focus
              </button>
            </div>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => controlsRef.current?.zoomOut()}
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => controlsRef.current?.zoomIn()}
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => controlsRef.current?.fitToScreen()}
            >
              <Maximize2 className="h-4 w-4" />
              <span>Fit to screen</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Main canvas + optional side panel */}
      {isLoading ? (
        <div className="flex h-[560px] items-center justify-center rounded-2xl border border-border bg-surface text-sm text-text-muted">
          Loading family tree...
        </div>
      ) : persons.length === 0 ? (
        <EmptyState
          icon={GitFork}
          title="No family members yet"
          description="Add the first person to begin building the Khan family tree."
        />
      ) : (
        <div className="flex flex-col gap-5 lg:flex-row lg:items-stretch">
          <div className="min-w-0 flex-1">
            <TreeCanvas
              mode={viewMode}
              layout={layout}
              selectedPersonId={activeSelectedId}
              highlightedPersonId={highlightedPersonId}
              onSelectCard={handleSelectCard}
              registerControls={registerControls}
            />
          </div>

          {selectedPerson ? (
            <SidePanel
              person={selectedPerson}
              graph={graph}
              canEdit={canEdit}
              onClose={() => setSelectedPersonId('')}
              onSelectPerson={(pid) => {
                setSelectedPersonId(pid)
                if (viewMode === 'focus') {
                  setFocusPersonId(pid)
                  setSearchParams({ focus: pid })
                }
              }}
              onSetFocusCenter={(pid) => {
                setLocalViewMode('focus')
                setFocusPersonId(pid)
                setSelectedPersonId(pid)
                setSearchParams({ focus: pid })
              }}
            />
          ) : null}
        </div>
      )}
    </div>
  )
}

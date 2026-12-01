import { useCallback, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { buildFocusTreeLayout } from '../../lib/treeLayout/focusLayout'
import { buildDescendantsTreeLayout } from '../../lib/treeLayout/householdTree'
import { useFamilyData } from '../people/useFamilyData'
import { TreeViewContext } from './treeSidebarContext'

export function TreeViewProvider({ children }) {
  const [searchParams, setSearchParams] = useSearchParams()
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
  const [zoomScale, setZoomScale] = useState(0.85)

  const controlsRef = useRef(null)
  const highlightTimerRef = useRef(null)
  const registerControls = useCallback((controls) => {
    controlsRef.current = controls
  }, [])
  const handleScaleChange = useCallback((nextScale) => {
    setZoomScale(nextScale)
  }, [])

  const pulseHighlight = useCallback(
    (personId) => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current)
      }
      setHighlightedPersonId(personId)
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedPersonId('')
        highlightTimerRef.current = null
      }, 1800)
    },
    [setHighlightedPersonId],
  )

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

  const handleSelectCard = useCallback(
    (card) => {
      setSelectedPersonId(card.person.id)
      if (card.isLinkedDuplicate && viewMode === 'descendants') {
        const canonical = layout.cardLocations?.get(card.person.id)
        if (canonical) {
          pulseHighlight(card.person.id)
          controlsRef.current?.focusPoint(canonical.x, canonical.y)
        }
      }
    },
    [viewMode, layout.cardLocations, setSelectedPersonId, pulseHighlight],
  )

  const handleJumpSearch = useCallback(
    (personId) => {
      setSelectedPersonId(personId)
      pulseHighlight(personId)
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
    },
    [
      viewMode,
      layout.cardLocations,
      setSearchParams,
      setSelectedPersonId,
      pulseHighlight,
      setFocusPersonId,
      setLocalViewMode,
    ],
  )

  const locatePerson = useCallback(
    (personId) => {
      if (!personId) return
      handleJumpSearch(personId)
    },
    [handleJumpSearch],
  )

  const switchToDescendants = useCallback(() => {
    setLocalViewMode('descendants')
    if (searchParams.get('focus')) setSearchParams({})
  }, [searchParams, setSearchParams, setLocalViewMode])

  const switchToFocus = useCallback(
    (personId) => {
      setLocalViewMode('focus')
      const target = personId || activeFocusId || activeRootId
      if (target) {
        setFocusPersonId(target)
        setSelectedPersonId(target)
        setSearchParams({ focus: target })
      }
    },
    [activeFocusId, activeRootId, setSearchParams, setLocalViewMode, setFocusPersonId, setSelectedPersonId],
  )

  const selectPerson = useCallback(
    (pid) => {
      if (!pid) {
        setSelectedPersonId('')
        setHighlightedPersonId('')
        return
      }
      handleJumpSearch(pid)
    },
    [handleJumpSearch, setSelectedPersonId, setHighlightedPersonId],
  )

  const value = useMemo(
    () => ({
      persons,
      unions,
      graph,
      isLoading,
      error,
      viewMode,
      activeRootId,
      activeFocusId,
      activeSelectedId,
      highlightedPersonId,
      layout,
      livingCount,
      marriedCouplesCount,
      generationsCount,
      zoomScale,
      selectedPerson: activeSelectedId ? graph.personById.get(activeSelectedId) : null,
      setRootPersonId,
      switchToDescendants,
      switchToFocus,
      selectPerson,
      locatePerson,
      handleSelectCard,
      handleJumpSearch,
      registerControls,
      handleScaleChange,
    }),
    [
      persons,
      unions,
      graph,
      isLoading,
      error,
      viewMode,
      activeRootId,
      activeFocusId,
      activeSelectedId,
      highlightedPersonId,
      layout,
      livingCount,
      marriedCouplesCount,
      generationsCount,
      zoomScale,
      setRootPersonId,
      switchToDescendants,
      switchToFocus,
      selectPerson,
      locatePerson,
      handleSelectCard,
      handleJumpSearch,
      registerControls,
      handleScaleChange,
    ],
  )

  return <TreeViewContext.Provider value={value}>{children}</TreeViewContext.Provider>
}

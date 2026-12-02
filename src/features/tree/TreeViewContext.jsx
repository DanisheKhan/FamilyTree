import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { computeGenerationDepths } from '../../lib/relations/kinship'
import { buildFocusTreeLayout } from '../../lib/treeLayout/focusLayout'
import { buildDescendantsTreeLayout } from '../../lib/treeLayout/householdTree'
import { useSession } from '../auth/useSession'
import { useFamilyData } from '../people/useFamilyData'
import { TreeViewContext } from './treeSidebarContext'

export function TreeViewProvider({ children }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { profile } = useSession()
  const { persons, unions, settings, graph, isLoading, error } = useFamilyData()

  const defaultRootId = useMemo(() => {
    if (settings?.default_root_person_id && graph.personById.has(settings.default_root_person_id)) {
      return settings.default_root_person_id
    }
    if (persons.length === 0) return ''

    // Prefer top-level ancestors (0 recorded parents) so Descendants defaults to
    // the top of the family tree even before birth dates or default root are set.
    const topAncestors = persons.filter((p) => (graph.parentsOf.get(p.id) || []).length === 0)
    const candidates = topAncestors.length > 0 ? topAncestors : persons

    const countDescendants = (startId) => {
      const seen = new Set([startId])
      const queue = [startId]
      while (queue.length > 0) {
        const cur = queue.shift()
        for (const c of graph.childrenOf.get(cur) || []) {
          if (!seen.has(c.childId)) {
            seen.add(c.childId)
            queue.push(c.childId)
          }
        }
      }
      return seen.size - 1
    }

    const sorted = [...candidates].sort((a, b) => {
      // Primary: pick the top ancestor whose subtree spans the most descendants
      const descDiff = countDescendants(b.id) - countDescendants(a.id)
      if (descDiff !== 0) return descDiff

      // Secondary: earliest recorded birth date
      if (a.birth_date && b.birth_date) {
        const dateCmp = a.birth_date.localeCompare(b.birth_date)
        if (dateCmp !== 0) return dateCmp
      } else if (a.birth_date !== b.birth_date) {
        return a.birth_date ? -1 : 1
      }

      // Tie-break within the same couple cleanly
      if (a.gender !== b.gender) return a.gender === 'male' ? -1 : 1
      return (a.created_at || '').localeCompare(b.created_at || '')
    })

    return sorted[0]?.id || persons[0]?.id || ''
  }, [settings, persons, graph])

  const focusParam = searchParams.get('focus')
  const personParam = searchParams.get('person')
  const [localViewMode, setLocalViewMode] = useState('descendants')
  const [rootPersonId, setRootPersonId] = useState('')
  const [focusPersonId, setFocusPersonId] = useState('')
  const [selectedPersonId, setSelectedPersonId] = useState(undefined)
  const [highlightedPersonId, setHighlightedPersonId] = useState('')
  const [hoveredPersonId, setHoveredPersonId] = useState('')
  const [collapsedIds, setCollapsedIds] = useState(() => new Set())
  const [maxDepth, setMaxDepth] = useState(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [relationFinderState, setRelationFinderState] = useState({
    open: false,
    personAId: '',
    personBId: '',
  })
  const [relativesDirectoryState, setRelativesDirectoryState] = useState({
    open: false,
    personId: '',
  })

  const controlsRef = useRef(null)
  const highlightTimerRef = useRef(null)
  const hoverClearTimerRef = useRef(null)

  const handleHoverPerson = useCallback(
    (personId) => {
      if (hoverClearTimerRef.current) {
        window.clearTimeout(hoverClearTimerRef.current)
        hoverClearTimerRef.current = null
      }
      if (personId) {
        setHoveredPersonId(personId)
      } else {
        hoverClearTimerRef.current = window.setTimeout(() => {
          setHoveredPersonId('')
          hoverClearTimerRef.current = null
        }, 45)
      }
    },
    [setHoveredPersonId],
  )

  const registerControls = useCallback((controls) => {
    controlsRef.current = controls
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
  const candidateSelectedId =
    selectedPersonId !== undefined ? selectedPersonId : focusParam || personParam || ''
  const activeSelectedId =
    candidateSelectedId && graph.personById.has(candidateSelectedId) ? candidateSelectedId : ''
  const activeFocusId =
    focusParam && graph.personById.has(focusParam)
      ? focusParam
      : focusPersonId && graph.personById.has(focusPersonId)
        ? focusPersonId
        : activeSelectedId || activeRootId

  const fullDescendantsLayout = useMemo(
    () => buildDescendantsTreeLayout(graph, activeRootId),
    [graph, activeRootId],
  )

  const layout = useMemo(() => {
    if (viewMode === 'focus') {
      return buildFocusTreeLayout(graph, activeFocusId)
    }
    if (collapsedIds.size === 0 && maxDepth === null) {
      return fullDescendantsLayout
    }
    return buildDescendantsTreeLayout(graph, activeRootId, {
      collapsedIds,
      maxDepth,
    })
  }, [viewMode, graph, activeRootId, activeFocusId, collapsedIds, maxDepth, fullDescendantsLayout])

  const outsideTreePeople = useMemo(
    () => persons.filter((p) => !fullDescendantsLayout.cardLocations?.has(p.id)),
    [persons, fullDescendantsLayout],
  )

  const generationByPersonId = useMemo(
    () => computeGenerationDepths(graph, defaultRootId || activeRootId),
    [graph, defaultRootId, activeRootId],
  )

  const livingCount = useMemo(() => persons.filter((p) => p.is_living).length, [persons])
  const marriedCouplesCount = useMemo(
    () => unions.filter((u) => u.status === 'married').length,
    [unions],
  )
  const generationsCount = useMemo(
    () => fullDescendantsLayout.maxGenerations || fullDescendantsLayout.generations || 0,
    [fullDescendantsLayout],
  )

  const citiesCount = useMemo(() => {
    const cities = new Set()
    for (const p of persons) {
      const c = (p.current_city || '').trim()
      if (c) cities.add(c.toLowerCase())
    }
    return cities.size
  }, [persons])

  const lineageTrace = useMemo(() => {
    const targetId = hoveredPersonId || activeSelectedId
    if (!targetId || !graph.personById.has(targetId)) {
      return { active: false, targetId: '', personIds: new Set() }
    }
    const personIds = new Set([targetId])
    for (const p of graph.parentsOf.get(targetId) || []) {
      personIds.add(p.parentId)
    }
    for (const sp of graph.spousesOf.get(targetId) || []) {
      personIds.add(sp.spouseId)
    }
    for (const c of graph.childrenOf.get(targetId) || []) {
      personIds.add(c.childId)
    }
    return { active: true, targetId, personIds }
  }, [hoveredPersonId, activeSelectedId, graph])

  const toggleCollapseHost = useCallback(
    (hostId) => {
      setCollapsedIds((prev) => {
        const next = new Set(prev)
        if (next.has(hostId)) {
          next.delete(hostId)
        } else {
          next.add(hostId)
        }
        return next
      })
    },
    [setCollapsedIds],
  )

  const expandAllBranches = useCallback(() => {
    setCollapsedIds(new Set())
    setMaxDepth(null)
  }, [setCollapsedIds, setMaxDepth])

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

  const pendingPanPersonRef = useRef('')

  useEffect(() => {
    const pid = pendingPanPersonRef.current
    if (!pid || viewMode !== 'descendants') return
    const loc = layout.cardLocations?.get(pid)
    if (!loc) return
    pendingPanPersonRef.current = ''
    window.setTimeout(() => {
      controlsRef.current?.focusPoint(loc.x, loc.y)
    }, 60)
  }, [viewMode, layout.cardLocations])

  const collectAncestorPathIds = useCallback(
    (targetId) => {
      const toExpand = new Set()
      const seeds = [targetId]
      for (const sp of graph.spousesOf.get(targetId) || []) {
        seeds.push(sp.spouseId)
      }
      const visited = new Set()
      const queue = [...seeds]
      while (queue.length > 0) {
        const cur = queue.shift()
        if (visited.has(cur)) continue
        visited.add(cur)
        toExpand.add(cur)
        for (const p of graph.parentsOf.get(cur) || []) {
          queue.push(p.parentId)
        }
      }
      return toExpand
    },
    [graph],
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
        } else if (fullDescendantsLayout.cardLocations?.has(personId)) {
          const ancestorIds = collectAncestorPathIds(personId)
          setCollapsedIds((prev) => {
            const next = new Set(prev)
            for (const aid of ancestorIds) next.delete(aid)
            return next
          })
          if (maxDepth !== null) {
            setMaxDepth(null)
          }
          pendingPanPersonRef.current = personId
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
      fullDescendantsLayout.cardLocations,
      collectAncestorPathIds,
      maxDepth,
      setCollapsedIds,
      setMaxDepth,
      setSearchParams,
      setSelectedPersonId,
      setFocusPersonId,
      setLocalViewMode,
      pulseHighlight,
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
    if (activeSelectedId && !fullDescendantsLayout.cardLocations?.has(activeSelectedId)) {
      setSelectedPersonId('')
    }
  }, [
    searchParams,
    setSearchParams,
    setLocalViewMode,
    activeSelectedId,
    setSelectedPersonId,
    fullDescendantsLayout.cardLocations,
  ])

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
    [
      activeFocusId,
      activeRootId,
      setSearchParams,
      setLocalViewMode,
      setFocusPersonId,
      setSelectedPersonId,
    ],
  )

  const handleDoubleClickCard = useCallback(
    (card) => {
      if (!card?.person?.id) return
      if (viewMode === 'focus') {
        switchToFocus(card.person.id)
      } else {
        locatePerson(card.person.id)
      }
    },
    [viewMode, switchToFocus, locatePerson],
  )

  const pannedPersonParamRef = useRef('')

  useEffect(() => {
    if (!personParam) {
      pannedPersonParamRef.current = ''
      return
    }
    if (pannedPersonParamRef.current === personParam) return
    const loc = layout.cardLocations?.get(personParam)
    if (!loc) return

    pannedPersonParamRef.current = personParam
    window.setTimeout(() => {
      controlsRef.current?.focusPoint(loc.x, loc.y)
    }, 60)
  }, [personParam, layout.cardLocations])

  const selectReturnedPerson = useCallback(
    (pid) => {
      setSelectedPersonId(pid)
      if (pid) pulseHighlight(pid)
    },
    [setSelectedPersonId, pulseHighlight],
  )

  const selectPerson = useCallback(
    (pid) => {
      if (!pid) {
        setSelectedPersonId('')
        setHighlightedPersonId('')
        if (searchParams.get('person')) {
          const next = new URLSearchParams(searchParams)
          next.delete('person')
          setSearchParams(next, { replace: true })
        }
        return
      }
      handleJumpSearch(pid)
    },
    [handleJumpSearch, searchParams, setSearchParams, setSelectedPersonId, setHighlightedPersonId],
  )

  const resetToDefaultRoot = useCallback(() => {
    setRootPersonId(defaultRootId)
    setCollapsedIds(new Set())
    setMaxDepth(null)
    setLocalViewMode('descendants')
    if (searchParams.get('focus')) setSearchParams({})
    window.setTimeout(() => controlsRef.current?.fitToScreen(), 60)
  }, [
    defaultRootId,
    searchParams,
    setSearchParams,
    setRootPersonId,
    setCollapsedIds,
    setMaxDepth,
    setLocalViewMode,
  ])

  const myLinkedPersonId =
    profile?.person_id && graph.personById.has(profile.person_id) ? profile.person_id : ''

  const openRelationFinder = useCallback(
    (personAId = '', personBId = '') => {
      setRelationFinderState({
        open: true,
        personAId: personAId || activeSelectedId || myLinkedPersonId || activeRootId || '',
        personBId: personBId || '',
      })
    },
    [activeSelectedId, myLinkedPersonId, activeRootId, setRelationFinderState],
  )

  const closeRelationFinder = useCallback(() => {
    setRelationFinderState((prev) => ({ ...prev, open: false }))
  }, [setRelationFinderState])

  const openRelativesDirectory = useCallback(
    (personId = '') => {
      setRelativesDirectoryState({
        open: true,
        personId: personId || activeSelectedId || myLinkedPersonId || activeRootId || '',
      })
    },
    [activeSelectedId, myLinkedPersonId, activeRootId, setRelativesDirectoryState],
  )

  const closeRelativesDirectory = useCallback(() => {
    setRelativesDirectoryState((prev) => ({ ...prev, open: false }))
  }, [setRelativesDirectoryState])

  const openGuide = useCallback(() => setGuideOpen(true), [setGuideOpen])
  const closeGuide = useCallback(() => setGuideOpen(false), [setGuideOpen])

  const value = useMemo(
    () => ({
      persons,
      unions,
      graph,
      isLoading,
      error,
      viewMode,
      defaultRootId,
      activeRootId,
      activeFocusId,
      activeSelectedId,
      highlightedPersonId,
      hoveredPersonId,
      lineageTrace,
      layout,
      outsideTreePeople,
      generationByPersonId,
      livingCount,
      marriedCouplesCount,
      generationsCount,
      citiesCount,
      collapsedIds,
      maxDepth,
      guideOpen,
      relationFinderState,
      relativesDirectoryState,
      selectedPerson: activeSelectedId ? graph.personById.get(activeSelectedId) : null,
      setRootPersonId,
      setHoveredPersonId: handleHoverPerson,
      setMaxDepth,
      toggleCollapseHost,
      expandAllBranches,
      resetToDefaultRoot,
      switchToDescendants,
      switchToFocus,
      selectPerson,
      selectReturnedPerson,
      locatePerson,
      handleSelectCard,
      handleDoubleClickCard,
      handleJumpSearch,
      registerControls,
      openRelationFinder,
      closeRelationFinder,
      openRelativesDirectory,
      closeRelativesDirectory,
      openGuide,
      closeGuide,
    }),
    [
      persons,
      unions,
      graph,
      isLoading,
      error,
      viewMode,
      defaultRootId,
      activeRootId,
      activeFocusId,
      activeSelectedId,
      highlightedPersonId,
      hoveredPersonId,
      lineageTrace,
      layout,
      outsideTreePeople,
      generationByPersonId,
      livingCount,
      marriedCouplesCount,
      generationsCount,
      citiesCount,
      collapsedIds,
      maxDepth,
      guideOpen,
      relationFinderState,
      relativesDirectoryState,
      setRootPersonId,
      handleHoverPerson,
      setMaxDepth,
      toggleCollapseHost,
      expandAllBranches,
      resetToDefaultRoot,
      switchToDescendants,
      switchToFocus,
      selectPerson,
      selectReturnedPerson,
      locatePerson,
      handleSelectCard,
      handleDoubleClickCard,
      handleJumpSearch,
      registerControls,
      openRelationFinder,
      closeRelationFinder,
      openRelativesDirectory,
      closeRelativesDirectory,
      openGuide,
      closeGuide,
    ],
  )

  return <TreeViewContext.Provider value={value}>{children}</TreeViewContext.Provider>
}

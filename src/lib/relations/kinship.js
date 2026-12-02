import { getFullName } from '../format'

const ORDINAL_COUSINS = [
  'First',
  'Second',
  'Third',
  'Fourth',
  'Fifth',
  'Sixth',
  'Seventh',
  'Eighth',
]

function ordinalCousinName(degree) {
  if (degree >= 1 && degree <= ORDINAL_COUSINS.length) {
    return ORDINAL_COUSINS[degree - 1]
  }
  return `${degree}th`
}

function removedPhrase(removed) {
  if (removed === 0) return ''
  if (removed === 1) return ' once removed'
  if (removed === 2) return ' twice removed'
  return ` ${removed} times removed`
}

/**
 * Computes all biological ancestors of personId with distance(s) and immediate
 * child-toward-person path(s) for accurate double-cousin and LCA detection.
 */
export function getBiologicalAncestors(graph, personId) {
  const map = new Map()
  if (!personId || !graph.personById.has(personId)) return map

  // Each entry tracks { id, dist, viaFirstStepParentId }
  const queue = [{ id: personId, dist: 0, branchParentId: null }]
  const seenStates = new Set()

  while (queue.length > 0) {
    const { id, dist, branchParentId } = queue.shift()
    const stateKey = `${id}:${dist}:${branchParentId || 'self'}`
    if (seenStates.has(stateKey)) continue
    seenStates.add(stateKey)

    if (!map.has(id)) {
      map.set(id, {
        minDist: dist,
        distances: new Set([dist]),
        branches: new Set(branchParentId ? [branchParentId] : []),
      })
    } else {
      const entry = map.get(id)
      entry.minDist = Math.min(entry.minDist, dist)
      entry.distances.add(dist)
      if (branchParentId) entry.branches.add(branchParentId)
    }

    const parents = (graph.parentsOf.get(id) || []).filter((p) => p.kind === 'biological')
    for (const parent of parents) {
      queue.push({
        id: parent.parentId,
        dist: dist + 1,
        branchParentId: dist === 0 ? parent.parentId : branchParentId,
      })
    }
  }

  return map
}

function areCoupleInGraph(graph, id1, id2) {
  const unions = graph.unionsOf.get(id1) || []
  return unions.some((u) => u.partner1_id === id2 || u.partner2_id === id2)
}

function groupAncestorCouples(graph, items) {
  const groups = []
  for (const item of items) {
    const matchingGroup = groups.find((g) =>
      g.members.some((m) => areCoupleInGraph(graph, m.ancestorId, item.ancestorId)),
    )
    if (matchingGroup) {
      matchingGroup.members.push(item)
    } else {
      groups.push({ members: [item] })
    }
  }
  return groups
}

/**
 * Returns the closest blood relationship label between personAId and personBId,
 * e.g. "First cousins", "Double first cousins", "Second cousins", "Half siblings".
 * When `options.directional` is true, direct ancestor/descendant labels describe
 * personBId relative to personAId (e.g. "Father", "Son").
 * Returns null if no shared biological ancestor exists.
 */
export function getBloodRelationLabel(graph, personAId, personBId, options = {}) {
  if (!personAId || !personBId || personAId === personBId) return null

  const ancA = getBiologicalAncestors(graph, personAId)
  const ancB = getBiologicalAncestors(graph, personBId)

  const common = []
  for (const [ancestorId, infoA] of ancA.entries()) {
    const infoB = ancB.get(ancestorId)
    if (!infoB) continue
    for (const da of infoA.distances) {
      for (const db of infoB.distances) {
        common.push({
          ancestorId,
          da,
          db,
          branchesA: infoA.branches,
          branchesB: infoB.branches,
        })
      }
    }
  }

  if (common.length === 0) return null

  const ancestorCache = new Map()
  const getAncestorsCached = (id) => {
    if (!ancestorCache.has(id)) {
      ancestorCache.set(id, getBiologicalAncestors(graph, id))
    }
    return ancestorCache.get(id)
  }

  // Remove redundant higher ancestors that sit strictly above an already-matched closer common ancestor
  const minimalCommon = common.filter((candidate) => {
    return !common.some((other) => {
      if (other.ancestorId === candidate.ancestorId) {
        return other.da <= candidate.da && other.db <= candidate.db && (other.da < candidate.da || other.db < candidate.db)
      }
      if (other.da >= candidate.da || other.db >= candidate.db) return false
      return getAncestorsCached(other.ancestorId).has(candidate.ancestorId)
    })
  })

  if (minimalCommon.length === 0) return null

  // Pick closest total generational distance (da + db)
  let bestSum = Infinity
  for (const item of minimalCommon) {
    bestSum = Math.min(bestSum, item.da + item.db)
  }

  // Among ties at bestSum, prefer same-generation matches
  const closestItems = minimalCommon.filter((item) => item.da + item.db === bestSum)
  closestItems.sort((a, b) => Math.abs(a.da - a.db) - Math.abs(b.da - b.db))

  const primary = closestItems[0]
  const sameShape = closestItems.filter((item) => item.da === primary.da && item.db === primary.db)

  const da = primary.da
  const db = primary.db

  // Direct ancestor / descendant
  if (da === 0 || db === 0) {
    const depth = Math.max(da, db)
    if (options.directional) {
      const target = graph.personById.get(personBId)
      const isFemale = target?.gender === 'female'
      if (da > 0) {
        if (depth === 1) return isFemale ? 'Mother' : 'Father'
        if (depth === 2) return isFemale ? 'Grandmother' : 'Grandfather'
        return `${'Great-'.repeat(depth - 2)}${isFemale ? 'Grandmother' : 'Grandfather'}`
      }
      if (depth === 1) return isFemale ? 'Daughter' : 'Son'
      if (depth === 2) return isFemale ? 'Granddaughter' : 'Grandson'
      return `${'Great-'.repeat(depth - 2)}${isFemale ? 'Granddaughter' : 'Grandson'}`
    }
    if (depth === 1) return 'Parent / Child'
    if (depth === 2) return 'Grandparent / Grandchild'
    return `${'Great-'.repeat(depth - 2)}Grandparent / Grandchild`
  }

  // Siblings
  if (da === 1 && db === 1) {
    if (sameShape.length >= 2) return 'Full siblings'
    const bioParentsA = (graph.parentsOf.get(personAId) || []).filter((p) => p.kind === 'biological')
    const bioParentsB = (graph.parentsOf.get(personBId) || []).filter((p) => p.kind === 'biological')
    if (bioParentsA.length === 1 && bioParentsB.length === 1) {
      return 'Siblings'
    }
    return 'Half siblings'
  }

  // Aunt/Uncle <-> Niece/Nephew
  if (da === 1 || db === 1) {
    const olderId = da === 1 ? personAId : personBId
    const youngerId = da === 1 ? personBId : personAId
    const older = graph.personById.get(olderId)
    const younger = graph.personById.get(youngerId)
    const gap = Math.abs(da - db)
    const prefix = gap > 1 ? 'Great-'.repeat(gap - 1) : ''
    const olderTerm = older?.gender === 'female' ? `${prefix}Aunt` : `${prefix}Uncle`
    const youngerTerm = younger?.gender === 'female' ? 'Niece' : 'Nephew'
    return `${olderTerm} / ${youngerTerm}`
  }

  // Cousins (da >= 2 && db >= 2)
  const degree = Math.min(da, db) - 1
  const removed = Math.abs(da - db)
  const degreeName = ordinalCousinName(degree)

  const couples = groupAncestorCouples(graph, sameShape)

  if (removed === 0 && couples.length >= 2) {
    return `Double ${degreeName.toLowerCase()} cousins`
  }

  if (couples.length === 1 && couples[0].members.length === 1) {
    const soleAncestorId = couples[0].members[0].ancestorId
    const ancestorUnions = graph.unionsOf.get(soleAncestorId) || []
    const ancestorChildren = graph.childrenOf.get(soleAncestorId) || []
    const distinctCoParents = new Set()
    for (const c of ancestorChildren) {
      for (const cp of graph.parentsOf.get(c.childId) || []) {
        if (cp.parentId !== soleAncestorId && cp.kind === 'biological') {
          distinctCoParents.add(cp.parentId)
        }
      }
    }
    if (ancestorUnions.length > 1 || distinctCoParents.size > 1) {
      return `Half ${degreeName.toLowerCase()} cousins${removedPhrase(removed)}`
    }
  }

  return `${degreeName} cousins${removedPhrase(removed)}`
}

/**
 * Derives all profile relative sections from the in-memory graph.
 */
export function computePersonRelatives(graph, personId) {
  const person = graph.personById.get(personId)
  if (!person) {
    return {
      parents: [],
      spouses: [],
      childrenByUnion: [],
      siblings: [],
      unclesAunts: [],
      cousins: [],
      grandparents: [],
      grandchildren: [],
    }
  }

  const parents = graph.parentsOf.get(personId) || []
  const parentIdSet = new Set(parents.map((p) => p.parentId))

  // Spouses with optional blood-relation pill
  const spouses = (graph.spousesOf.get(personId) || []).map((entry) => ({
    ...entry,
    bloodRelation: getBloodRelationLabel(graph, personId, entry.spouseId),
  }))

  // Children grouped by marriage union
  const childLinks = graph.childrenOf.get(personId) || []
  const childrenByUnionMap = new Map()
  for (const union of graph.unionsOf.get(personId) || []) {
    const partnerId = union.partner1_id === personId ? union.partner2_id : union.partner1_id
    childrenByUnionMap.set(union.id, {
      key: union.id,
      union,
      otherParent: graph.personById.get(partnerId) || null,
      children: [],
    })
  }
  const soloChildren = []

  for (const childLink of childLinks) {
    const childParents = graph.parentsOf.get(childLink.childId) || []
    const otherParentIds = childParents
      .map((p) => p.parentId)
      .filter((pid) => pid !== personId)

    let matchedUnionId = null
    for (const otherPid of otherParentIds) {
      const union = (graph.unionsOf.get(personId) || []).find(
        (u) => u.partner1_id === otherPid || u.partner2_id === otherPid,
      )
      if (union) {
        matchedUnionId = union.id
        break
      }
    }

    if (matchedUnionId && childrenByUnionMap.has(matchedUnionId)) {
      childrenByUnionMap.get(matchedUnionId).children.push(childLink)
    } else {
      soloChildren.push(childLink)
    }
  }

  const childrenByUnion = [...childrenByUnionMap.values()].filter((g) => g.children.length > 0)
  if (soloChildren.length > 0) {
    childrenByUnion.push({
      key: 'other',
      union: null,
      otherParent: null,
      children: soloChildren,
    })
  }

  // Siblings (full vs half vs adopted/step derived from shared parents and link kinds)
  const siblingMap = new Map()
  for (const p of parents) {
    for (const c of graph.childrenOf.get(p.parentId) || []) {
      if (c.childId === personId) continue
      if (!siblingMap.has(c.childId)) {
        siblingMap.set(c.childId, {
          person: c.person,
          sharedParentCount: 0,
          sharedBioCount: 0,
          nonBioKinds: new Set(),
        })
      }
      const entry = siblingMap.get(c.childId)
      entry.sharedParentCount += 1
      if (p.kind === 'biological' && c.kind === 'biological') {
        entry.sharedBioCount += 1
      } else {
        entry.nonBioKinds.add(p.kind !== 'biological' ? p.kind : c.kind)
      }
    }
  }

  const siblings = [...siblingMap.values()].map((item) => {
    const sibParents = graph.parentsOf.get(item.person.id) || []
    let siblingType = 'Full'
    if (item.sharedBioCount === 0 && item.nonBioKinds.size > 0) {
      const firstKind = [...item.nonBioKinds][0]
      siblingType = firstKind === 'adopted' ? 'Adopted' : firstKind === 'step' ? 'Step' : 'Foster'
    } else if (item.sharedParentCount === 1 && (parents.length > 1 || sibParents.length > 1)) {
      siblingType = 'Half'
    } else if (item.sharedParentCount === 1 && parents.length === 1 && sibParents.length === 1) {
      siblingType = 'Sibling'
    }
    return {
      person: item.person,
      siblingType,
      isBiological: item.sharedBioCount > 0,
    }
  })

  // Grandparents (parents of parents)
  const grandparentMap = new Map()
  for (const p of parents) {
    for (const gp of graph.parentsOf.get(p.parentId) || []) {
      if (!grandparentMap.has(gp.parentId)) {
        grandparentMap.set(gp.parentId, gp.person)
      }
    }
  }
  const grandparents = [...grandparentMap.values()]

  // Grandchildren (children of children)
  const grandchildMap = new Map()
  for (const c of childLinks) {
    for (const gc of graph.childrenOf.get(c.childId) || []) {
      if (!grandchildMap.has(gc.childId)) {
        grandchildMap.set(gc.childId, gc.person)
      }
    }
  }
  const grandchildren = [...grandchildMap.values()]

  // Uncles & Aunts (siblings of parents)
  const uncleAuntMap = new Map()
  for (const p of parents) {
    const pParents = graph.parentsOf.get(p.parentId) || []
    for (const gp of pParents) {
      for (const uncleAunt of graph.childrenOf.get(gp.parentId) || []) {
        if (uncleAunt.childId === p.parentId || parentIdSet.has(uncleAunt.childId)) continue
        if (!uncleAuntMap.has(uncleAunt.childId)) {
          const isBio = p.kind === 'biological' && gp.kind === 'biological' && uncleAunt.kind === 'biological'
          uncleAuntMap.set(uncleAunt.childId, {
            person: uncleAunt.person,
            side: p.person.gender === 'male' ? 'Paternal' : 'Maternal',
            isBiological: isBio,
          })
        }
      }
    }
  }
  const unclesAunts = [...uncleAuntMap.values()]

  // Cousins (children of uncles & aunts)
  const cousinMap = new Map()
  const siblingIds = new Set(siblings.map((s) => s.person.id))
  for (const ua of unclesAunts) {
    for (const child of graph.childrenOf.get(ua.person.id) || []) {
      if (child.childId === personId || siblingIds.has(child.childId)) continue
      if (!cousinMap.has(child.childId)) {
        const bloodLabel = getBloodRelationLabel(graph, personId, child.childId)
        const nonBioLabel =
          child.kind === 'adopted' || !ua.isBiological
            ? 'Adopted cousin'
            : child.kind === 'step'
              ? 'Step-cousin'
              : 'Cousin'
        cousinMap.set(child.childId, {
          person: child.person,
          label: bloodLabel || nonBioLabel,
          isBlood: Boolean(bloodLabel),
        })
      }
    }
  }
  const cousins = [...cousinMap.values()]

  // Sort derived lists alphabetically
  const sortByName = (a, b) => getFullName(a.person || a).localeCompare(getFullName(b.person || b))
  siblings.sort(sortByName)
  unclesAunts.sort(sortByName)
  cousins.sort(sortByName)
  grandparents.sort((a, b) => getFullName(a).localeCompare(getFullName(b)))
  grandchildren.sort((a, b) => getFullName(a).localeCompare(getFullName(b)))

  return {
    parents,
    spouses,
    childrenByUnion,
    siblings,
    unclesAunts,
    cousins,
    grandparents,
    grandchildren,
  }
}

/**
 * Computes 1-indexed generation numbers relative to rootId.
 * Floods parent/child edges before spouse edges so cross-generation marriages
 * do not distort ancestral depths, allows upward traversal above rootId, and
 * normalizes the connected component so the oldest generation is G1.
 */
export function computeGenerationDepths(graph, rootId) {
  const generations = new Map()
  if (!rootId || !graph.personById.has(rootId)) return generations

  generations.set(rootId, 1)
  let bloodFrontier = [rootId]
  const componentIds = [rootId]

  while (bloodFrontier.length > 0) {
    while (bloodFrontier.length > 0) {
      const id = bloodFrontier.shift()
      const gen = generations.get(id)

      for (const child of graph.childrenOf.get(id) || []) {
        if (!generations.has(child.childId)) {
          generations.set(child.childId, gen + 1)
          bloodFrontier.push(child.childId)
          componentIds.push(child.childId)
        }
      }
      for (const parent of graph.parentsOf.get(id) || []) {
        if (!generations.has(parent.parentId)) {
          generations.set(parent.parentId, gen - 1)
          bloodFrontier.push(parent.parentId)
          componentIds.push(parent.parentId)
        }
      }
    }

    // Expand one spouse layer across all currently placed members, then resume blood flood
    const nextFrontier = []
    for (const id of componentIds) {
      const gen = generations.get(id)
      for (const sp of graph.spousesOf.get(id) || []) {
        if (!generations.has(sp.spouseId)) {
          generations.set(sp.spouseId, gen)
          nextFrontier.push(sp.spouseId)
        }
      }
    }
    for (const spId of nextFrontier) {
      componentIds.push(spId)
    }
    bloodFrontier = nextFrontier
  }

  let minGen = Infinity
  for (const gen of generations.values()) {
    if (gen < minGen) minGen = gen
  }
  if (Number.isFinite(minGen) && minGen !== 1) {
    const shift = 1 - minGen
    for (const [id, gen] of generations.entries()) {
      generations.set(id, gen + shift)
    }
  }

  return generations
}

/**
 * Finds the shortest family graph path between two people (across parent, child, and spouse edges)
 * and pairs it with the formal blood relationship label when available.
 */
export function findRelationshipPath(graph, fromId, toId) {
  if (!fromId || !toId || !graph.personById.has(fromId) || !graph.personById.has(toId)) {
    return null
  }
  if (fromId === toId) {
    const person = graph.personById.get(fromId)
    return {
      bloodLabel: 'Same person',
      steps: [],
      pathIds: [fromId],
      summary: `${getFullName(person)}`,
    }
  }

  const bloodLabel = getBloodRelationLabel(graph, fromId, toId)
  const parentMap = new Map()
  const visited = new Set([fromId])
  const queue = [fromId]
  let found = false

  while (queue.length > 0 && !found) {
    const currentId = queue.shift()
    const neighbors = []

    for (const p of graph.parentsOf.get(currentId) || []) {
      const role =
        p.kind && p.kind !== 'biological'
          ? `${p.kind} ${p.person.gender === 'female' ? 'mother' : 'father'}`
          : p.person.gender === 'female'
            ? 'mother'
            : 'father'
      neighbors.push({ id: p.parentId, relationLabel: role, edgeKind: 'parent' })
    }

    for (const sp of graph.spousesOf.get(currentId) || []) {
      neighbors.push({
        id: sp.spouseId,
        relationLabel: sp.union.status === 'divorced' ? 'former spouse' : 'spouse',
        edgeKind: 'spouse',
      })
    }

    for (const c of graph.childrenOf.get(currentId) || []) {
      const role =
        c.kind && c.kind !== 'biological'
          ? `${c.kind} ${c.person.gender === 'female' ? 'daughter' : 'son'}`
          : c.person.gender === 'female'
            ? 'daughter'
            : 'son'
      neighbors.push({ id: c.childId, relationLabel: role, edgeKind: 'child' })
    }

    for (const next of neighbors) {
      if (visited.has(next.id)) continue
      visited.add(next.id)
      parentMap.set(next.id, { prevId: currentId, ...next })
      if (next.id === toId) {
        found = true
        break
      }
      queue.push(next.id)
    }
  }

  if (!found) {
    return {
      bloodLabel,
      steps: [],
      pathIds: [],
      summary: 'No connected family path recorded between these members.',
    }
  }

  const steps = []
  const pathIds = [toId]
  let cursor = toId
  while (cursor !== fromId) {
    const link = parentMap.get(cursor)
    steps.unshift({
      from: graph.personById.get(link.prevId),
      to: graph.personById.get(cursor),
      relationLabel: link.relationLabel,
      edgeKind: link.edgeKind,
    })
    pathIds.unshift(link.prevId)
    cursor = link.prevId
  }

  return {
    bloodLabel: bloodLabel || (steps.length === 1 ? steps[0].relationLabel : 'Connected by marriage'),
    steps,
    pathIds,
  }
}

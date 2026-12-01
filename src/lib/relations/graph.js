import { getFullName } from '../format'

function compareUnions(a, b) {
  const dateA = a.start_date || '9999-12-31'
  const dateB = b.start_date || '9999-12-31'
  if (dateA !== dateB) return dateA.localeCompare(dateB)
  const createdA = a.created_at || ''
  const createdB = b.created_at || ''
  if (createdA !== createdB) return createdA.localeCompare(createdB)
  return a.id.localeCompare(b.id)
}

function comparePeople(a, b) {
  const birthA = a.birth_date || '9999-12-31'
  const birthB = b.birth_date || '9999-12-31'
  if (birthA !== birthB) return birthA.localeCompare(birthB)
  return getFullName(a).localeCompare(getFullName(b))
}

/**
 * Builds normalized in-memory relationship maps from flat Supabase tables.
 * Preserves parent_child.kind and deterministic union/sibling ordering.
 */
export function buildFamilyGraph(persons = [], unions = [], parentChild = []) {
  const personById = new Map()
  for (const person of persons) {
    personById.set(person.id, person)
  }

  const parentsOf = new Map()
  const childrenOf = new Map()

  for (const link of parentChild) {
    if (!personById.has(link.child_id) || !personById.has(link.parent_id)) continue

    if (!parentsOf.has(link.child_id)) parentsOf.set(link.child_id, [])
    parentsOf.get(link.child_id).push({
      parentId: link.parent_id,
      kind: link.kind,
      person: personById.get(link.parent_id),
    })

    if (!childrenOf.has(link.parent_id)) childrenOf.set(link.parent_id, [])
    childrenOf.get(link.parent_id).push({
      childId: link.child_id,
      kind: link.kind,
      person: personById.get(link.child_id),
    })
  }

  for (const list of parentsOf.values()) {
    list.sort((a, b) => {
      if (a.person.gender !== b.person.gender) {
        return a.person.gender === 'male' ? -1 : 1
      }
      return comparePeople(a.person, b.person)
    })
  }

  for (const list of childrenOf.values()) {
    list.sort((a, b) => comparePeople(a.person, b.person))
  }

  const unionsOf = new Map()
  const spousesOf = new Map()
  const unionById = new Map()

  const sortedUnions = [...unions].sort(compareUnions)
  for (const union of sortedUnions) {
    if (!personById.has(union.partner1_id) || !personById.has(union.partner2_id)) continue
    unionById.set(union.id, union)

    if (!unionsOf.has(union.partner1_id)) unionsOf.set(union.partner1_id, [])
    if (!unionsOf.has(union.partner2_id)) unionsOf.set(union.partner2_id, [])
    unionsOf.get(union.partner1_id).push(union)
    unionsOf.get(union.partner2_id).push(union)

    if (!spousesOf.has(union.partner1_id)) spousesOf.set(union.partner1_id, [])
    if (!spousesOf.has(union.partner2_id)) spousesOf.set(union.partner2_id, [])
    spousesOf.get(union.partner1_id).push({
      spouseId: union.partner2_id,
      person: personById.get(union.partner2_id),
      union,
    })
    spousesOf.get(union.partner2_id).push({
      spouseId: union.partner1_id,
      person: personById.get(union.partner1_id),
      union,
    })
  }

  return {
    persons,
    unions: sortedUnions,
    parentChild,
    personById,
    unionById,
    parentsOf,
    childrenOf,
    unionsOf,
    spousesOf,
  }
}

export function getOtherPartnerId(union, personId) {
  return union.partner1_id === personId ? union.partner2_id : union.partner1_id
}

export function wouldCreateCycle(graph, childId, parentId) {
  if (!childId || !parentId || childId === parentId) return true
  const visited = new Set()
  const queue = [parentId]
  while (queue.length > 0) {
    const current = queue.shift()
    if (current === childId) return true
    if (visited.has(current)) continue
    visited.add(current)
    const parents = graph.parentsOf.get(current) || []
    for (const p of parents) {
      queue.push(p.parentId)
    }
  }
  return false
}

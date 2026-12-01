import { hierarchy, tree } from 'd3-hierarchy'
import { getFullName } from '../format'
import { getOtherPartnerId } from '../relations/graph'
import { getBloodRelationLabel } from '../relations/kinship'

export const CARD_WIDTH = 220
export const CARD_HEIGHT = 72
export const SPOUSE_GAP = 56
export const SPOUSE_GAP_WITH_PILL = 116
export const ROW_HEIGHT = 172
export const SIBLING_SEPARATION = 32
export const SUBTREE_SEPARATION = 56

function collectSubtreeIds(graph, rootId) {
  const subtree = new Set()
  if (!rootId || !graph.personById.has(rootId)) return subtree
  const queue = [rootId]
  while (queue.length > 0) {
    const id = queue.shift()
    if (subtree.has(id)) continue
    subtree.add(id)
    for (const child of graph.childrenOf.get(id) || []) {
      queue.push(child.childId)
    }
  }
  return subtree
}

function hasParentInSubtree(graph, personId, rootId, subtreeIds) {
  if (personId === rootId) return true
  const parents = graph.parentsOf.get(personId) || []
  return parents.some((p) => subtreeIds.has(p.parentId))
}

/**
 * Determines who hosts a marriage in the descendants tree:
 * - If only one partner descends from the root, that partner hosts.
 * - If both descend from the root (cousin marriage), the male partner hosts.
 */
export function selectUnionHost(graph, union, rootId, subtreeIds) {
  const p1 = graph.personById.get(union.partner1_id)
  const p2 = graph.personById.get(union.partner2_id)
  if (!p1 || !p2) return union.partner1_id

  const p1InTree = hasParentInSubtree(graph, p1.id, rootId, subtreeIds)
  const p2InTree = hasParentInSubtree(graph, p2.id, rootId, subtreeIds)

  if (p1InTree && !p2InTree) return p1.id
  if (p2InTree && !p1InTree) return p2.id

  if (p1.gender !== p2.gender) {
    return p1.gender === 'male' ? p1.id : p2.id
  }
  return p1.id < p2.id ? p1.id : p2.id
}

function getCanonicalParentLabel(graph, personId, subtreeIds) {
  const parents = (graph.parentsOf.get(personId) || []).filter((p) =>
    subtreeIds.has(p.parentId),
  )
  if (parents.length === 0) return null
  const father = parents.find((p) => p.person.gender === 'male')
  const primary = father || parents[0]
  return `Also under ${getFullName(primary.person)}`
}

/**
 * Builds the household hierarchy and assigns non-overlapping coordinates using d3-hierarchy.
 */
export function buildDescendantsTreeLayout(graph, rootId) {
  if (!rootId || !graph.personById.has(rootId)) {
    return { nodes: [], edges: [], width: 0, height: 0, generations: 0, cardLocations: new Map() }
  }

  const subtreeIds = collectSubtreeIds(graph, rootId)
  const visitedHosts = new Set()

  function buildHouseholdNode(hostId, incomingFromParent = false) {
    visitedHosts.add(hostId)
    const hostPerson = graph.personById.get(hostId)
    const allUnions = graph.unionsOf.get(hostId) || []
    const hostedUnions = allUnions.filter(
      (u) => selectUnionHost(graph, u, rootId, subtreeIds) === hostId,
    )

    const spouses = hostedUnions.map((union) => {
      const spouseId = getOtherPartnerId(union, hostId)
      const spousePerson = graph.personById.get(spouseId)
      const isLinkedDuplicate =
        spouseId !== rootId && hasParentInSubtree(graph, spouseId, rootId, subtreeIds)
      const bloodLabel = getBloodRelationLabel(graph, hostId, spouseId)
      return {
        union,
        person: spousePerson,
        isLinkedDuplicate,
        canonicalLabel: isLinkedDuplicate
          ? getCanonicalParentLabel(graph, spouseId, subtreeIds)
          : null,
        bloodLabel,
      }
    })

    // Arrange cards in the household row:
    // 0 spouses: [Host]
    // 1 spouse:  [Host] — [Spouse 1]
    // 2+ spouses: [Spouse 1] — [Host] — [Spouse 2] ... (keeps Host in center for 2 unions!)
    const orderedSlots = []
    if (spouses.length === 0) {
      orderedSlots.push({ type: 'host', person: hostPerson, isLinkedDuplicate: false })
    } else if (spouses.length === 1) {
      orderedSlots.push({ type: 'host', person: hostPerson, isLinkedDuplicate: false })
      orderedSlots.push({ type: 'spouse', ...spouses[0] })
    } else {
      orderedSlots.push({ type: 'spouse', ...spouses[0] })
      orderedSlots.push({ type: 'host', person: hostPerson, isLinkedDuplicate: false })
      for (let i = 1; i < spouses.length; i += 1) {
        orderedSlots.push({ type: 'spouse', ...spouses[i] })
      }
    }

    // Measure card x-offsets within household (relative to left = 0)
    const cardEntries = []
    const unionAnchors = []
    let cursorX = 0

    for (let i = 0; i < orderedSlots.length; i += 1) {
      const slot = orderedSlots[i]
      cardEntries.push({
        x: cursorX,
        y: 0,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        person: slot.person,
        isHost: slot.type === 'host',
        isLinkedDuplicate: Boolean(slot.isLinkedDuplicate),
        canonicalLabel: slot.canonicalLabel || null,
      })

      if (i < orderedSlots.length - 1) {
        const nextSlot = orderedSlots[i + 1]
        // Determine which spouse owns the gap between slot i and i+1
        const spouseSlot = slot.type === 'spouse' ? slot : nextSlot
        const gap = spouseSlot.bloodLabel ? SPOUSE_GAP_WITH_PILL : SPOUSE_GAP

        // First two gaps connect directly to the centered/adjacent Host
        const isAdjacentToHost = slot.type === 'host' || nextSlot.type === 'host'
        unionAnchors.push({
          union: spouseSlot.union,
          bloodLabel: spouseSlot.bloodLabel,
          leftCardX: cursorX,
          rightCardX: cursorX + CARD_WIDTH + gap,
          dotX: cursorX + CARD_WIDTH + gap / 2,
          isAdjacentToHost,
          hostCardIndex: orderedSlots.findIndex((s) => s.type === 'host'),
          spouseCardIndex: slot.type === 'spouse' ? i : i + 1,
        })

        cursorX += CARD_WIDTH + gap
      }
    }

    const householdWidth = cursorX + CARD_WIDTH

    // Group children of hostId by which union produced them
    const childrenOfHost = graph.childrenOf.get(hostId) || []
    const childNodes = []

    const unionOrder = hostedUnions.map((u) => ({
      unionId: u.id,
      otherPartnerId: getOtherPartnerId(u, hostId),
    }))

    const assignedChildIds = new Set()

    for (const uInfo of unionOrder) {
      for (const childLink of childrenOfHost) {
        if (assignedChildIds.has(childLink.childId)) continue
        const childParents = graph.parentsOf.get(childLink.childId) || []
        const hasOther = childParents.some((p) => p.parentId === uInfo.otherPartnerId)
        if (hasOther && !visitedHosts.has(childLink.childId)) {
          assignedChildIds.add(childLink.childId)
          const childNode = buildHouseholdNode(childLink.childId, true)
          childNode.parentUnionId = uInfo.unionId
          childNodes.push(childNode)
        }
      }
    }

    // Remaining children (single parent / non-union other parent)
    for (const childLink of childrenOfHost) {
      if (assignedChildIds.has(childLink.childId) || visitedHosts.has(childLink.childId)) continue
      const childParents = graph.parentsOf.get(childLink.childId) || []
      // Only attach here if child's other parent isn't a separate union host inside subtree
      const otherParentInSubtree = childParents.some(
        (p) =>
          p.parentId !== hostId &&
          subtreeIds.has(p.parentId) &&
          (graph.unionsOf.get(p.parentId) || []).some(
            (u) => selectUnionHost(graph, u, rootId, subtreeIds) === p.parentId,
          ),
      )
      if (!otherParentInSubtree) {
        assignedChildIds.add(childLink.childId)
        const childNode = buildHouseholdNode(childLink.childId, true)
        childNode.parentUnionId = 'solo'
        childNodes.push(childNode)
      }
    }

    return {
      id: hostId,
      incomingFromParent,
      parentUnionId: null,
      width: householdWidth,
      cards: cardEntries,
      unionAnchors,
      children: childNodes,
    }
  }

  const rootData = buildHouseholdNode(rootId, false)
  const rootHierarchy = hierarchy(rootData, (d) => d.children)

  const layoutTree = tree()
    .nodeSize([1, ROW_HEIGHT])
    .separation(
      (a, b) =>
        a.data.width / 2 +
        b.data.width / 2 +
        (a.parent === b.parent ? SIBLING_SEPARATION : SUBTREE_SEPARATION),
    )

  const positioned = layoutTree(rootHierarchy)
  const descendants = positioned.descendants()

  // Shift coordinates into positive canvas space with padding
  const PADDING_X = 64
  const PADDING_Y = 48

  let minX = Infinity
  let maxX = -Infinity
  let maxY = 0
  let maxDepth = 0

  for (const node of descendants) {
    const left = node.x - node.data.width / 2
    const right = node.x + node.data.width / 2
    minX = Math.min(minX, left)
    maxX = Math.max(maxX, right)
    maxY = Math.max(maxY, node.y)
    maxDepth = Math.max(maxDepth, node.depth)
  }

  const offsetX = PADDING_X - minX
  const offsetY = PADDING_Y

  const renderedNodes = []
  const renderedCards = []
  const cardLocations = new Map()
  const unionDotById = new Map()
  const hostTopAnchorById = new Map()
  const hostBottomAnchorById = new Map()

  for (const node of descendants) {
    const leftX = node.x - node.data.width / 2 + offsetX
    const topY = node.y + offsetY

    const positionedCards = node.data.cards.map((card, idx) => {
      const absX = leftX + card.x
      const absY = topY
      const cardObj = {
        key: `${node.data.id}-${card.person.id}-${card.isLinkedDuplicate ? 'dup' : 'canon'}-${idx}`,
        x: absX,
        y: absY,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        person: card.person,
        isHost: card.isHost,
        isLinkedDuplicate: card.isLinkedDuplicate,
        canonicalLabel: card.canonicalLabel,
      }
      if (!card.isLinkedDuplicate) {
        cardLocations.set(card.person.id, {
          x: absX + CARD_WIDTH / 2,
          y: absY + CARD_HEIGHT / 2,
        })
      }
      if (card.isHost) {
        hostTopAnchorById.set(card.person.id, { x: absX + CARD_WIDTH / 2, y: absY })
        hostBottomAnchorById.set(card.person.id, {
          x: absX + CARD_WIDTH / 2,
          y: absY + CARD_HEIGHT,
        })
      }
      renderedCards.push(cardObj)
      return cardObj
    })

    const positionedUnions = node.data.unionAnchors.map((anchor) => {
      const dotX = leftX + anchor.dotX
      const dotY = topY + CARD_HEIGHT / 2
      const hostCard = positionedCards[anchor.hostCardIndex]
      const spouseCard = positionedCards[anchor.spouseCardIndex]
      const unionObj = {
        ...anchor,
        dotX,
        dotY,
        leftX: leftX + anchor.leftCardX + CARD_WIDTH,
        rightX: leftX + anchor.rightCardX,
        hostCenterX: hostCard.x + CARD_WIDTH / 2,
        spouseCenterX: spouseCard.x + CARD_WIDTH / 2,
        cardBottomY: topY + CARD_HEIGHT,
      }
      unionDotById.set(anchor.union.id, { x: dotX, y: dotY })
      return unionObj
    })

    renderedNodes.push({
      id: node.data.id,
      depth: node.depth,
      x: leftX,
      y: topY,
      width: node.data.width,
      cards: positionedCards,
      unions: positionedUnions,
    })
  }

  // Group parent->child connectors by parent union / solo parent so orthogonal stems stay clean
  const childGroups = new Map()
  for (const node of descendants) {
    if (!node.parent) continue
    const unionKey = node.data.parentUnionId || 'solo'
    const groupKey = `${node.parent.data.id}::${unionKey}`
    if (!childGroups.has(groupKey)) {
      const anchor =
        unionKey !== 'solo' && unionDotById.has(unionKey)
          ? unionDotById.get(unionKey)
          : hostBottomAnchorById.get(node.parent.data.id)
      childGroups.set(groupKey, {
        key: groupKey,
        anchor,
        isFromUnionDot: unionKey !== 'solo' && unionDotById.has(unionKey),
        targets: [],
      })
    }
    const targetAnchor = hostTopAnchorById.get(node.data.id)
    if (targetAnchor) {
      childGroups.get(groupKey).targets.push(targetAnchor)
    }
  }

  return {
    nodes: renderedNodes,
    cards: renderedCards,
    childGroups: [...childGroups.values()],
    cardLocations,
    width: Math.max(600, maxX - minX + PADDING_X * 2),
    height: Math.max(360, maxY + CARD_HEIGHT + PADDING_Y * 2),
    generations: maxDepth + 1,
  }
}

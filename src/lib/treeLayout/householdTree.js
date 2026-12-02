import { hierarchy, tree } from 'd3-hierarchy'
import { getFullName } from '../format'
import { getOtherPartnerId } from '../relations/graph'
import { getBloodRelationLabel } from '../relations/kinship'

export const CARD_WIDTH = 248
export const CARD_HEIGHT = 82
export const SPOUSE_GAP = 54
export const SPOUSE_GAP_WITH_PILL = 136
export const ROW_HEIGHT = 178
export const SIBLING_SEPARATION = 26
export const SUBTREE_SEPARATION = 44

export function getSpouseGap(bloodLabel) {
  if (!bloodLabel) return SPOUSE_GAP
  return Math.max(SPOUSE_GAP_WITH_PILL, Math.ceil(bloodLabel.length * 6.5 + 42))
}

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
  return `Under ${getFullName(primary.person)}`
}

function countTreeDescendants(node) {
  if (!node.children || node.children.length === 0) return 0
  let count = 0
  for (const child of node.children) {
    count += child.cards.filter((c) => !c.isLinkedDuplicate).length
    count += countTreeDescendants(child)
  }
  return count
}

function getNonBiologicalKind(graph, personId) {
  const parents = graph.parentsOf.get(personId) || []
  if (parents.length === 0) return null
  if (parents.some((p) => p.kind === 'biological')) return null
  const special = parents.find((p) => p.kind && p.kind !== 'biological')
  return special ? special.kind : null
}

/**
 * Builds the household hierarchy and assigns non-overlapping coordinates using d3-hierarchy.
 * Supports collapsible branches (`options.collapsedIds`) and depth limits (`options.maxDepth`).
 */
export function buildDescendantsTreeLayout(graph, rootId, options = {}) {
  const collapsedIds = options.collapsedIds instanceof Set ? options.collapsedIds : new Set()
  const maxDepth = typeof options.maxDepth === 'number' ? options.maxDepth : null

  if (!rootId || !graph.personById.has(rootId)) {
    return {
      nodes: [],
      cards: [],
      childGroups: [],
      cardLocations: new Map(),
      collapsibleHostIds: [],
      subtreeIds: new Set(),
      width: 0,
      height: 0,
      generations: 0,
      maxGenerations: 0,
    }
  }

  const subtreeIds = collectSubtreeIds(graph, rootId)
  const visitedHosts = new Set()

  function buildHouseholdNode(hostId, incomingFromParent = false, depth = 0, parentLinkKind = 'biological') {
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
    // 2+ spouses: [Spouse 1] — [Host] — [Spouse 2] ...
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
        lineageKind:
          slot.type === 'host'
            ? incomingFromParent && parentLinkKind !== 'biological'
              ? parentLinkKind
              : getNonBiologicalKind(graph, slot.person.id)
            : getNonBiologicalKind(graph, slot.person.id),
      })

      if (i < orderedSlots.length - 1) {
        const nextSlot = orderedSlots[i + 1]
        const spouseSlot = slot.type === 'spouse' ? slot : nextSlot
        const gap = getSpouseGap(spouseSlot.bloodLabel)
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

    // Collect children grouped by union
    const childrenOfHost = graph.childrenOf.get(hostId) || []
    const fullChildNodes = []

    const unionOrder = hostedUnions.map((u) => ({
      unionId: u.id,
      otherPartnerId: getOtherPartnerId(u, hostId),
    }))

    const assignedChildIds = new Set()

    // First pass: prioritize unions where both parents have a biological link to the child
    for (const passBioOnly of [true, false]) {
      for (const uInfo of unionOrder) {
        for (const childLink of childrenOfHost) {
          if (assignedChildIds.has(childLink.childId)) continue
          const childParents = graph.parentsOf.get(childLink.childId) || []
          const otherParentLink = childParents.find((p) => p.parentId === uInfo.otherPartnerId)
          if (!otherParentLink || visitedHosts.has(childLink.childId)) continue
          const bothBio = childLink.kind === 'biological' && otherParentLink.kind === 'biological'
          if (passBioOnly && !bothBio) continue
          assignedChildIds.add(childLink.childId)
          const edgeKind =
            childLink.kind === 'biological' || otherParentLink.kind === 'biological'
              ? 'biological'
              : childLink.kind || otherParentLink.kind || 'biological'
          const childNode = buildHouseholdNode(
            childLink.childId,
            true,
            depth + 1,
            edgeKind,
          )
          childNode.parentUnionId = uInfo.unionId
          fullChildNodes.push(childNode)
        }
      }
    }

    for (const childLink of childrenOfHost) {
      if (assignedChildIds.has(childLink.childId) || visitedHosts.has(childLink.childId)) continue
      const childParents = graph.parentsOf.get(childLink.childId) || []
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
        const childNode = buildHouseholdNode(
          childLink.childId,
          true,
          depth + 1,
          childLink.kind || 'biological',
        )
        childNode.parentUnionId = 'solo'
        fullChildNodes.push(childNode)
      }
    }

    const node = {
      id: hostId,
      incomingFromParent,
      parentUnionId: null,
      parentLinkKind,
      width: householdWidth,
      cards: cardEntries,
      unionAnchors,
      children: fullChildNodes,
      allChildren: fullChildNodes,
      depth,
      directChildCount: fullChildNodes.length,
      hiddenDescendantsCount: 0,
      isCollapsed: false,
    }

    const hitDepthCap = maxDepth !== null && depth + 1 >= maxDepth
    const isCollapsed = fullChildNodes.length > 0 && (collapsedIds.has(hostId) || hitDepthCap)
    if (isCollapsed) {
      node.hiddenDescendantsCount = countTreeDescendants(node)
      node.isCollapsed = true
      node.children = []
    }

    return node
  }

  const rootData = buildHouseholdNode(rootId, false, 0, 'biological')

  // Compute full tree generation depth before collapse filtering
  function getFullDepth(node) {
    if (!node.allChildren || node.allChildren.length === 0) return node.depth
    return Math.max(...node.allChildren.map(getFullDepth))
  }
  const maxGenerations = getFullDepth(rootData) + 1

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

  const PADDING_X = 48
  const PADDING_Y = 56

  let minX = Infinity
  let maxX = -Infinity
  let maxY = 0
  let maxVisibleDepth = 0

  for (const node of descendants) {
    const left = node.x - node.data.width / 2
    const right = node.x + node.data.width / 2
    minX = Math.min(minX, left)
    maxX = Math.max(maxX, right)
    maxY = Math.max(maxY, node.y)
    maxVisibleDepth = Math.max(maxVisibleDepth, node.depth)
  }

  const offsetX = PADDING_X - minX
  const offsetY = PADDING_Y

  const renderedNodes = []
  const renderedCards = []
  const cardLocations = new Map()
  const unionDotById = new Map()
  const hostTopAnchorById = new Map()
  const hostBottomAnchorById = new Map()
  const collapsibleHostIds = []

  for (const node of descendants) {
    const leftX = node.x - node.data.width / 2 + offsetX
    const topY = node.y + offsetY
    if (node.data.directChildCount > 0) {
      collapsibleHostIds.push(node.data.id)
    }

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
        lineageKind: card.lineageKind,
        generation: node.depth + 1,
        directChildCount: card.isHost ? node.data.directChildCount : 0,
        hiddenDescendantsCount: card.isHost ? node.data.hiddenDescendantsCount : 0,
        isCollapsed: card.isHost ? node.data.isCollapsed : false,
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

    let nonAdjacentCount = 0
    const positionedUnions = node.data.unionAnchors.map((anchor, uIdx) => {
      const dotX = leftX + anchor.dotX
      const dotY = topY + CARD_HEIGHT / 2
      const hostCard = positionedCards[anchor.hostCardIndex]
      const spouseCard = positionedCards[anchor.spouseCardIndex]
      const archTier = anchor.isAdjacentToHost ? 0 : ++nonAdjacentCount
      const archY = topY - 28 - (archTier - 1) * 18
      const unionObj = {
        ...anchor,
        unionIndex: uIdx,
        dotX,
        dotY,
        archY,
        leftX: leftX + anchor.leftCardX + CARD_WIDTH,
        rightX: leftX + anchor.rightCardX,
        hostCenterX: hostCard.x + CARD_WIDTH / 2,
        spouseCenterX: spouseCard.x + CARD_WIDTH / 2,
        cardTopY: topY,
        cardBottomY: topY + CARD_HEIGHT,
      }
      unionDotById.set(anchor.union.id, {
        x: dotX,
        y: anchor.isAdjacentToHost ? dotY : archY,
        hostId: node.data.id,
        spouseId: spouseCard.person.id,
        unionIndex: uIdx,
      })
      return unionObj
    })

    const primaryCollapseAnchor =
      positionedUnions.length === 1
        ? { x: positionedUnions[0].dotX, y: positionedUnions[0].dotY }
        : hostBottomAnchorById.get(node.data.id)

    renderedNodes.push({
      id: node.data.id,
      depth: node.depth,
      x: leftX,
      y: topY,
      width: node.data.width,
      directChildCount: node.data.directChildCount,
      hiddenDescendantsCount: node.data.hiddenDescendantsCount,
      isCollapsed: node.data.isCollapsed,
      collapseAnchor: primaryCollapseAnchor,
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
      const unionAnchor = unionKey !== 'solo' ? unionDotById.get(unionKey) : null
      const anchor = unionAnchor || hostBottomAnchorById.get(node.parent.data.id)
      childGroups.set(groupKey, {
        key: groupKey,
        parentId: node.parent.data.id,
        spouseId: unionAnchor?.spouseId || null,
        unionId: unionKey,
        unionIndex: unionAnchor?.unionIndex ?? 0,
        anchor,
        isFromUnionDot: Boolean(unionAnchor),
        targets: [],
      })
    }
    const targetAnchor = hostTopAnchorById.get(node.data.id)
    if (targetAnchor) {
      childGroups.get(groupKey).targets.push({
        ...targetAnchor,
        childId: node.data.id,
        kind: node.data.parentLinkKind || 'biological',
      })
    }
  }

  return {
    nodes: renderedNodes,
    cards: renderedCards,
    childGroups: [...childGroups.values()],
    cardLocations,
    collapsibleHostIds,
    subtreeIds,
    width: Math.max(640, maxX - minX + PADDING_X * 2),
    height: Math.max(400, maxY + CARD_HEIGHT + PADDING_Y * 2),
    generations: maxVisibleDepth + 1,
    maxGenerations,
  }
}

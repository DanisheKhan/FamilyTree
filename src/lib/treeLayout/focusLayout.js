import { getOtherPartnerId } from '../relations/graph'
import { computePersonRelatives, getBloodRelationLabel } from '../relations/kinship'
import { CARD_HEIGHT, CARD_WIDTH, getSpouseGap } from './householdTree'

const H_GAP = 32
const PAIR_GAP = 48
const V_GAP = 84

function layoutRowCentered(items, y, centerX, gap = H_GAP) {
  if (items.length === 0) return []
  const totalWidth = items.length * CARD_WIDTH + (items.length - 1) * gap
  let cursor = centerX - totalWidth / 2
  return items.map((item) => {
    const placed = {
      ...item,
      x: cursor,
      y,
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    }
    cursor += CARD_WIDTH + gap
    return placed
  })
}

function findUnionBetween(graph, idA, idB) {
  const unions = graph.unionsOf.get(idA) || []
  return unions.find((u) => u.partner1_id === idB || u.partner2_id === idB) || null
}

/**
 * Person-centred Focus layout:
 *   Row 0: Grandparents (grouped cleanly by parent couple with marriage lines)
 *   Row 1: Parents (paired with marriage line + midpoint drop)
 *   Row 2: Siblings — Selected Person — Spouse(s) (with marriage lines + cousin pills)
 *   Row 3: Children (grouped below union midpoint or host)
 */
export function buildFocusTreeLayout(graph, centerPersonId) {
  const centerPerson = graph.personById.get(centerPersonId)
  if (!centerPerson) {
    return {
      cards: [],
      lines: [],
      unionLines: [],
      cardLocations: new Map(),
      width: 640,
      height: 400,
    }
  }

  const rels = computePersonRelatives(graph, centerPersonId)
  const centerX = 760
  const cards = []
  const lines = []
  const unionLines = []

  const hasGrandparents = rels.grandparents.length > 0
  const hasParents = rels.parents.length > 0

  let currentY = 56
  const gpY = hasGrandparents ? currentY : null
  if (hasGrandparents) currentY += CARD_HEIGHT + V_GAP

  const parentY = hasParents ? currentY : null
  if (hasParents) currentY += CARD_HEIGHT + V_GAP

  const middleY = currentY
  const childY = rels.childrenByUnion.some((g) => g.children.length > 0)
    ? middleY + CARD_HEIGHT + V_GAP
    : null

  // Middle row: [Siblings] | [Center] — [Spouses]
  const siblingCards = []
  let leftCursor = centerX - CARD_WIDTH / 2 - H_GAP
  for (let i = rels.siblings.length - 1; i >= 0; i -= 1) {
    const sib = rels.siblings[i]
    const x = leftCursor - CARD_WIDTH
    siblingCards.unshift({
      key: `sib-${sib.person.id}`,
      person: sib.person,
      roleTag: sib.siblingType === 'Half' ? 'Half sibling' : 'Sibling',
      x,
      y: middleY,
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    })
    leftCursor = x - H_GAP
  }

  const centerCard = {
    key: `center-${centerPerson.id}`,
    person: centerPerson,
    isCenter: true,
    x: centerX - CARD_WIDTH / 2,
    y: middleY,
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  }

  const spouseCards = []
  const hostCenterX = centerCard.x + CARD_WIDTH / 2
  const placeFirstSpouseLeft = siblingCards.length === 0 && rels.spouses.length >= 2

  const pushSpouseCard = (sp, x) => {
    const card = {
      key: `spouse-${sp.spouseId}`,
      person: sp.person,
      roleTag: sp.union.status,
      x,
      y: middleY,
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    }
    spouseCards.push(card)
    return card
  }

  let rightStartIdx = 0
  if (placeFirstSpouseLeft) {
    const sp0 = rels.spouses[0]
    const bloodLabel = sp0.bloodRelation || getBloodRelationLabel(graph, centerPersonId, sp0.spouseId)
    const gap = getSpouseGap(bloodLabel)
    const x = centerCard.x - gap - CARD_WIDTH
    pushSpouseCard(sp0, x)
    unionLines.push({
      key: `union-${sp0.union.id}`,
      scope: 'center',
      partner1Id: centerPersonId,
      partner2Id: sp0.spouseId,
      x1: x + CARD_WIDTH,
      x2: centerCard.x,
      y: middleY + CARD_HEIGHT / 2,
      dotX: x + CARD_WIDTH + gap / 2,
      isArch: false,
      status: sp0.union.status,
      bloodLabel,
    })
    rightStartIdx = 1
  }

  let rightCursor = centerCard.x + CARD_WIDTH
  let archCount = 0
  for (let i = rightStartIdx; i < rels.spouses.length; i += 1) {
    const sp = rels.spouses[i]
    const bloodLabel = sp.bloodRelation || getBloodRelationLabel(graph, centerPersonId, sp.spouseId)
    const gap = getSpouseGap(bloodLabel)
    const x = rightCursor + gap
    pushSpouseCard(sp, x)

    const isAdjacent = i === rightStartIdx
    if (isAdjacent) {
      unionLines.push({
        key: `union-${sp.union.id}`,
        scope: 'center',
        partner1Id: centerPersonId,
        partner2Id: sp.spouseId,
        x1: rightCursor,
        x2: x,
        y: middleY + CARD_HEIGHT / 2,
        dotX: rightCursor + gap / 2,
        isArch: false,
        status: sp.union.status,
        bloodLabel,
      })
    } else {
      archCount += 1
      const archY = middleY - 18 - (archCount - 1) * 12
      const hostArchX = Math.min(
        centerCard.x + CARD_WIDTH - 24,
        hostCenterX + 28 + (archCount - 1) * 12,
      )
      unionLines.push({
        key: `union-${sp.union.id}`,
        scope: 'center',
        partner1Id: centerPersonId,
        partner2Id: sp.spouseId,
        x1: rightCursor,
        x2: x,
        y: archY,
        archY,
        dotX: rightCursor + gap / 2,
        hostArchX,
        spouseCenterX: x + CARD_WIDTH / 2,
        cardTopY: middleY,
        isArch: true,
        status: sp.union.status,
        bloodLabel,
      })
    }
    rightCursor = x + CARD_WIDTH
  }

  cards.push(...siblingCards, centerCard, ...spouseCards)

  // Parents row (ordered father left, mother right, with union rail if paired)
  const parentCards = hasParents
    ? layoutRowCentered(
        rels.parents.map((p) => ({
          key: `parent-${p.parentId}`,
          person: p.person,
          linkKind: p.kind || 'biological',
          roleTag: p.kind !== 'biological' ? p.kind : 'Parent',
        })),
        parentY,
        centerX,
        PAIR_GAP,
      )
    : []
  cards.push(...parentCards)

  let parentAnchorX = centerX
  let parentAnchorY = parentY !== null ? parentY + CARD_HEIGHT : 0

  if (parentCards.length === 2) {
    const p1 = parentCards[0]
    const p2 = parentCards[1]
    const pUnion = findUnionBetween(graph, p1.person.id, p2.person.id)
    const bloodLabel = getBloodRelationLabel(graph, p1.person.id, p2.person.id)
    const dotX = (p1.x + CARD_WIDTH + p2.x) / 2
    const railY = parentY + CARD_HEIGHT / 2
    unionLines.push({
      key: `parent-union-${pUnion?.id || `${p1.person.id}-${p2.person.id}`}`,
      scope: 'parents',
      partner1Id: p1.person.id,
      partner2Id: p2.person.id,
      x1: p1.x + CARD_WIDTH,
      x2: p2.x,
      y: railY,
      dotX,
      status: pUnion?.status || 'married',
      bloodLabel,
    })
    parentAnchorX = dotX
    parentAnchorY = railY
  } else if (parentCards.length === 1) {
    parentAnchorX = parentCards[0].x + CARD_WIDTH / 2
    parentAnchorY = parentY + CARD_HEIGHT
  }

  // Grandparents row: ordered cleanly above each parent so lines never cross
  if (hasGrandparents && parentCards.length > 0) {
    const gpSlots = []
    const seenGpIds = new Set()
    const gpPairSpecs = []

    for (const pCard of parentCards) {
      const parentGps = (graph.parentsOf.get(pCard.person.id) || []).filter(
        (gp) => !seenGpIds.has(gp.parentId),
      )
      const pairItems = []
      for (const gp of parentGps) {
        seenGpIds.add(gp.parentId)
        pairItems.push({
          key: `gp-${gp.parentId}`,
          person: gp.person,
          roleTag: 'Grandparent',
          childParentCard: pCard,
          linkKind: gp.kind || 'biological',
        })
      }
      if (pairItems.length > 0) {
        gpPairSpecs.push({ parentCard: pCard, items: pairItems })
        gpSlots.push(...pairItems)
      }
    }

    const gpCards = layoutRowCentered(gpSlots, gpY, centerX, H_GAP)
    cards.push(...gpCards)

    for (const spec of gpPairSpecs) {
      const placedPair = spec.items
        .map((item) => gpCards.find((c) => c.key === item.key))
        .filter(Boolean)

      if (placedPair.length === 2) {
        const g1 = placedPair[0]
        const g2 = placedPair[1]
        const gpUnion = findUnionBetween(graph, g1.person.id, g2.person.id)
        const dotX = (g1.x + CARD_WIDTH + g2.x) / 2
        const railY = gpY + CARD_HEIGHT / 2
        unionLines.push({
          key: `gp-union-${gpUnion?.id || `${g1.person.id}-${g2.person.id}`}`,
          scope: 'grandparents',
          partner1Id: g1.person.id,
          partner2Id: g2.person.id,
          x1: g1.x + CARD_WIDTH,
          x2: g2.x,
          y: railY,
          dotX,
          status: gpUnion?.status || 'married',
          bloodLabel: getBloodRelationLabel(graph, g1.person.id, g2.person.id),
        })
        lines.push({
          key: `gp-couple-to-${spec.parentCard.person.id}`,
          fromId: g1.person.id,
          fromPartnerId: g2.person.id,
          toId: spec.parentCard.person.id,
          kind: spec.items[0].linkKind || 'biological',
          x1: dotX,
          y1: railY,
          x2: spec.parentCard.x + CARD_WIDTH / 2,
          y2: parentY,
        })
      } else if (placedPair.length === 1) {
        lines.push({
          key: `gp-${placedPair[0].person.id}-${spec.parentCard.person.id}`,
          fromId: placedPair[0].person.id,
          toId: spec.parentCard.person.id,
          kind: spec.items[0].linkKind || 'biological',
          x1: placedPair[0].x + CARD_WIDTH / 2,
          y1: gpY + CARD_HEIGHT,
          x2: spec.parentCard.x + CARD_WIDTH / 2,
          y2: parentY,
        })
      }
    }
  }

  // Parent -> Center & Siblings connectors
  if (parentCards.length > 0) {
    const middleRowFocusTargets = [...siblingCards, centerCard]
    const primaryParentKind =
      rels.parents.find((p) => p.kind !== 'biological')?.kind || 'biological'

    for (const target of middleRowFocusTargets) {
      lines.push({
        key: `p-to-${target.person.id}`,
        fromId: parentCards[0].person.id,
        fromPartnerId: parentCards[1]?.person.id || null,
        toId: target.person.id,
        kind: target.person.id === centerPersonId ? primaryParentKind : 'biological',
        x1: parentAnchorX,
        y1: parentAnchorY,
        x2: target.x + CARD_WIDTH / 2,
        y2: middleY,
      })
    }
  }

  // Children row
  if (childY !== null) {
    const allChildren = (graph.childrenOf.get(centerPersonId) || []).map((c) => ({
      key: `child-${c.childId}`,
      person: c.person,
      linkKind: c.kind || 'biological',
      roleTag: c.kind !== 'biological' ? c.kind : 'Child',
    }))
    const centerUnions = unionLines.filter((u) => u.scope === 'center')
    const childrenCenterX = centerUnions.length === 1 ? centerUnions[0].dotX : centerX
    const childCards = layoutRowCentered(allChildren, childY, childrenCenterX)
    cards.push(...childCards)

    const busBaseY = middleY + CARD_HEIGHT + V_GAP / 2
    for (const cCard of childCards) {
      const childParents = graph.parentsOf.get(cCard.person.id) || []
      const matchedIndex = centerUnions.findIndex((uLine) => {
        const union = (graph.unionsOf.get(centerPersonId) || []).find(
          (u) => `union-${u.id}` === uLine.key,
        )
        if (!union) return false
        const otherId = getOtherPartnerId(union, centerPersonId)
        return childParents.some((p) => p.parentId === otherId)
      })
      const matchedUnionLine = matchedIndex >= 0 ? centerUnions[matchedIndex] : null
      const stagger =
        centerUnions.length > 1 && matchedIndex >= 0 ? ((matchedIndex % 3) - 1) * 8 : 0
      lines.push({
        key: `c-${cCard.person.id}`,
        fromId: centerPersonId,
        fromPartnerId: matchedUnionLine?.partner2Id || null,
        toId: cCard.person.id,
        kind: cCard.linkKind || 'biological',
        x1: matchedUnionLine ? matchedUnionLine.dotX : centerCard.x + CARD_WIDTH / 2,
        y1: matchedUnionLine
          ? matchedUnionLine.isArch
            ? matchedUnionLine.archY
            : matchedUnionLine.y
          : centerCard.y + CARD_HEIGHT,
        x2: cCard.x + CARD_WIDTH / 2,
        y2: childY,
        midY: busBaseY + stagger,
      })
    }
  }

  // Normalize horizontal bounds
  let minX = Infinity
  let maxX = -Infinity
  let maxY = 0
  for (const c of cards) {
    minX = Math.min(minX, c.x)
    maxX = Math.max(maxX, c.x + CARD_WIDTH)
    maxY = Math.max(maxY, c.y + CARD_HEIGHT)
  }

  const shiftX = 72 - minX
  const shiftedCards = cards.map((c) => ({ ...c, x: c.x + shiftX }))
  const cardLocations = new Map()
  for (const c of shiftedCards) {
    cardLocations.set(c.person.id, {
      x: c.x + CARD_WIDTH / 2,
      y: c.y + CARD_HEIGHT / 2,
    })
  }

  return {
    cards: shiftedCards,
    lines: lines.map((l) => ({ ...l, x1: l.x1 + shiftX, x2: l.x2 + shiftX })),
    unionLines: unionLines.map((u) => ({
      ...u,
      x1: u.x1 + shiftX,
      x2: u.x2 + shiftX,
      dotX: u.dotX + shiftX,
      ...(u.isArch
        ? {
            hostArchX: u.hostArchX + shiftX,
            spouseCenterX: u.spouseCenterX + shiftX,
          }
        : {}),
    })),
    cardLocations,
    width: Math.max(640, maxX - minX + 144),
    height: Math.max(380, maxY + 64),
  }
}

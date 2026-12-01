import { getOtherPartnerId } from '../relations/graph'
import { computePersonRelatives, getBloodRelationLabel } from '../relations/kinship'
import { CARD_HEIGHT, CARD_WIDTH } from './householdTree'

const H_GAP = 40
const SPOUSE_GAP = 96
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

/**
 * Person-centred Focus layout:
 *   Row 0: Grandparents (above parents)
 *   Row 1: Parents
 *   Row 2: Siblings — Selected Person — Spouse(s) (with marriage lines + cousin pills)
 *   Row 3: Children (grouped below)
 */
export function buildFocusTreeLayout(graph, centerPersonId) {
  const centerPerson = graph.personById.get(centerPersonId)
  if (!centerPerson) {
    return {
      cards: [],
      lines: [],
      unionLines: [],
      cardLocations: new Map(),
      width: 600,
      height: 400,
    }
  }

  const rels = computePersonRelatives(graph, centerPersonId)
  const centerX = 700
  const cards = []
  const lines = []
  const unionLines = []

  const hasGrandparents = rels.grandparents.length > 0
  const hasParents = rels.parents.length > 0

  let currentY = 48
  const gpY = hasGrandparents ? currentY : null
  if (hasGrandparents) currentY += CARD_HEIGHT + V_GAP

  const parentY = hasParents ? currentY : null
  if (hasParents) currentY += CARD_HEIGHT + V_GAP

  const middleY = currentY
  const childY = rels.childrenByUnion.some((g) => g.children.length > 0)
    ? middleY + CARD_HEIGHT + V_GAP
    : null

  // Grandparents row
  const gpCards = hasGrandparents
    ? layoutRowCentered(
        rels.grandparents.map((p) => ({
          key: `gp-${p.id}`,
          person: p,
          roleTag: 'Grandparent',
        })),
        gpY,
        centerX,
      )
    : []
  cards.push(...gpCards)

  // Parents row
  const parentCards = hasParents
    ? layoutRowCentered(
        rels.parents.map((p) => ({
          key: `parent-${p.parentId}`,
          person: p.person,
          roleTag: p.kind !== 'biological' ? p.kind : 'Parent',
        })),
        parentY,
        centerX,
      )
    : []
  cards.push(...parentCards)

  // Grandparent -> Parent connectors
  for (const pCard of parentCards) {
    const gps = graph.parentsOf.get(pCard.person.id) || []
    for (const gp of gps) {
      const gpCard = gpCards.find((c) => c.person.id === gp.parentId)
      if (gpCard) {
        lines.push({
          key: `gp-${gpCard.person.id}-${pCard.person.id}`,
          x1: gpCard.x + CARD_WIDTH / 2,
          y1: gpCard.y + CARD_HEIGHT,
          x2: pCard.x + CARD_WIDTH / 2,
          y2: pCard.y,
        })
      }
    }
  }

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
  let rightCursor = centerCard.x + CARD_WIDTH
  for (const sp of rels.spouses) {
    const gap = sp.bloodRelation ? SPOUSE_GAP + 32 : SPOUSE_GAP
    const x = rightCursor + gap
    const spouseCard = {
      key: `spouse-${sp.spouseId}`,
      person: sp.person,
      roleTag: sp.union.status,
      x,
      y: middleY,
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    }
    spouseCards.push(spouseCard)
    unionLines.push({
      key: `union-${sp.union.id}`,
      x1: rightCursor,
      x2: x,
      y: middleY + CARD_HEIGHT / 2,
      dotX: rightCursor + gap / 2,
      status: sp.union.status,
      bloodLabel: sp.bloodRelation || getBloodRelationLabel(graph, centerPersonId, sp.spouseId),
    })
    rightCursor = x + CARD_WIDTH
  }

  cards.push(...siblingCards, centerCard, ...spouseCards)

  // Parent -> Center & Siblings connectors
  if (parentCards.length > 0) {
    const midParentX =
      parentCards.reduce((acc, c) => acc + c.x + CARD_WIDTH / 2, 0) / parentCards.length
    const midParentY = parentY + CARD_HEIGHT
    const middleRowFocusTargets = [...siblingCards, centerCard]
    for (const target of middleRowFocusTargets) {
      lines.push({
        key: `p-to-${target.person.id}`,
        x1: midParentX,
        y1: midParentY,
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
      roleTag: c.kind !== 'biological' ? c.kind : 'Child',
    }))
    const childrenCenterX = spouseCards.length === 1 ? unionLines[0].dotX : centerX
    const childCards = layoutRowCentered(allChildren, childY, childrenCenterX)
    cards.push(...childCards)

    for (const cCard of childCards) {
      const childParents = graph.parentsOf.get(cCard.person.id) || []
      const matchedUnionLine = unionLines.find((uLine) => {
        const union = (graph.unionsOf.get(centerPersonId) || []).find(
          (u) => `union-${u.id}` === uLine.key,
        )
        if (!union) return false
        const otherId = getOtherPartnerId(union, centerPersonId)
        return childParents.some((p) => p.parentId === otherId)
      })
      lines.push({
        key: `c-${cCard.person.id}`,
        x1: matchedUnionLine ? matchedUnionLine.dotX : centerCard.x + CARD_WIDTH / 2,
        y1: matchedUnionLine ? matchedUnionLine.y : centerCard.y + CARD_HEIGHT,
        x2: cCard.x + CARD_WIDTH / 2,
        y2: childY,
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

  const shiftX = 64 - minX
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
    })),
    cardLocations,
    width: Math.max(600, maxX - minX + 128),
    height: Math.max(360, maxY + 64),
  }
}

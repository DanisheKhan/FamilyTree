import { describe, expect, it } from 'vitest'
import { buildFamilyGraph } from '../relations/graph'
import { buildDescendantsTreeLayout, getSpouseGap, selectUnionHost } from './householdTree'
import { buildFocusTreeLayout } from './focusLayout'

function makeGraph() {
  const persons = [
    { id: 'abdul', first_name: 'Abdul', last_name: 'Khan', gender: 'male' },
    { id: 'rahima', first_name: 'Rahima', last_name: 'Khan', gender: 'female' },
    { id: 'kareem', first_name: 'Kareem', last_name: 'Malik', gender: 'male' },
    { id: 'zainab', first_name: 'Zainab', last_name: 'Malik', gender: 'female' },
    { id: 'yusuf', first_name: 'Yusuf', last_name: 'Khan', gender: 'male' },
    { id: 'ismail', first_name: 'Ismail', last_name: 'Khan', gender: 'male' },
    { id: 'zubeida', first_name: 'Zubeida', last_name: 'Khan', gender: 'female' },
    { id: 'amina', first_name: 'Amina', last_name: 'Siddiqui', gender: 'female' },
    { id: 'sakina', first_name: 'Sakina', last_name: 'Qureshi', gender: 'female' },
    { id: 'noor', first_name: 'Noor', last_name: 'Malik', gender: 'female' },
    { id: 'imran', first_name: 'Imran', last_name: 'Malik', gender: 'male' },
    { id: 'farhan', first_name: 'Farhan', last_name: 'Khan', gender: 'male' },
    { id: 'ayesha', first_name: 'Ayesha', last_name: 'Khan', gender: 'female' },
    { id: 'sana', first_name: 'Sana', last_name: 'Khan', gender: 'female' },
    { id: 'bilal', first_name: 'Bilal', last_name: 'Khan', gender: 'male' },
    { id: 'zoya', first_name: 'Zoya', last_name: 'Khan', gender: 'female' },
    { id: 'hamza', first_name: 'Hamza', last_name: 'Khan', gender: 'male' },
  ]
  const unions = [
    { id: 'u1', partner1_id: 'abdul', partner2_id: 'rahima', status: 'widowed', start_date: '1950-04-10' },
    { id: 'u2', partner1_id: 'yusuf', partner2_id: 'amina', status: 'widowed', start_date: '1978-05-15' },
    { id: 'u3', partner1_id: 'yusuf', partner2_id: 'sakina', status: 'married', start_date: '1990-02-18' },
    { id: 'u4', partner1_id: 'ismail', partner2_id: 'noor', status: 'married', start_date: '1981-11-08' },
    { id: 'u5', partner1_id: 'zubeida', partner2_id: 'imran', status: 'divorced', start_date: '1979-05-12' },
    { id: 'u6', partner1_id: 'farhan', partner2_id: 'ayesha', status: 'married', start_date: '2008-10-18' },
    { id: 'u7', partner1_id: 'bilal', partner2_id: 'sana', status: 'married', start_date: '2015-06-21' },
  ]
  const parentChild = [
    { child_id: 'yusuf', parent_id: 'abdul', kind: 'biological' },
    { child_id: 'yusuf', parent_id: 'rahima', kind: 'biological' },
    { child_id: 'ismail', parent_id: 'abdul', kind: 'biological' },
    { child_id: 'ismail', parent_id: 'rahima', kind: 'biological' },
    { child_id: 'zubeida', parent_id: 'abdul', kind: 'biological' },
    { child_id: 'zubeida', parent_id: 'rahima', kind: 'biological' },
    { child_id: 'noor', parent_id: 'kareem', kind: 'biological' },
    { child_id: 'noor', parent_id: 'zainab', kind: 'biological' },
    { child_id: 'imran', parent_id: 'kareem', kind: 'biological' },
    { child_id: 'imran', parent_id: 'zainab', kind: 'biological' },
    { child_id: 'farhan', parent_id: 'yusuf', kind: 'biological' },
    { child_id: 'farhan', parent_id: 'amina', kind: 'biological' },
    { child_id: 'sana', parent_id: 'yusuf', kind: 'biological' },
    { child_id: 'sana', parent_id: 'sakina', kind: 'biological' },
    { child_id: 'ayesha', parent_id: 'ismail', kind: 'biological' },
    { child_id: 'ayesha', parent_id: 'noor', kind: 'biological' },
    { child_id: 'bilal', parent_id: 'zubeida', kind: 'biological' },
    { child_id: 'bilal', parent_id: 'imran', kind: 'biological' },
    { child_id: 'zoya', parent_id: 'farhan', kind: 'biological' },
    { child_id: 'zoya', parent_id: 'ayesha', kind: 'biological' },
    { child_id: 'hamza', parent_id: 'bilal', kind: 'biological' },
    { child_id: 'hamza', parent_id: 'sana', kind: 'biological' },
  ]
  return buildFamilyGraph(persons, unions, parentChild)
}

function boxesOverlap(a, b) {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  )
}

describe('household tree layout', () => {
  const graph = makeGraph()

  it('hosts female descendant when husband is married-in (even with outside parents)', () => {
    const subtree = new Set(['abdul', 'yusuf', 'ismail', 'zubeida', 'farhan', 'ayesha', 'sana', 'bilal', 'zoya', 'hamza'])
    const u5 = graph.unionById.get('u5')
    expect(selectUnionHost(graph, u5, 'abdul', subtree)).toBe('zubeida')
  })

  it('places canonical cards once and marks cousin spouses as linked duplicates', () => {
    const layout = buildDescendantsTreeLayout(graph, 'abdul')

    const ayeshaCards = layout.cards.filter((c) => c.person.id === 'ayesha')
    expect(ayeshaCards).toHaveLength(2)
    expect(ayeshaCards.filter((c) => !c.isLinkedDuplicate)).toHaveLength(1)
    expect(ayeshaCards.filter((c) => c.isLinkedDuplicate)).toHaveLength(1)

    const sanaCards = layout.cards.filter((c) => c.person.id === 'sana')
    expect(sanaCards).toHaveLength(2)
    expect(sanaCards.filter((c) => !c.isLinkedDuplicate)).toHaveLength(1)
    expect(sanaCards.filter((c) => c.isLinkedDuplicate)).toHaveLength(1)

    // G4 children drawn once
    expect(layout.cards.filter((c) => c.person.id === 'zoya')).toHaveLength(1)
    expect(layout.cards.filter((c) => c.person.id === 'hamza')).toHaveLength(1)
  })

  it('produces zero overlapping cards across all households', () => {
    const layout = buildDescendantsTreeLayout(graph, 'abdul')
    for (let i = 0; i < layout.cards.length; i += 1) {
      for (let j = i + 1; j < layout.cards.length; j += 1) {
        expect(boxesOverlap(layout.cards[i], layout.cards[j])).toBe(false)
      }
    }
  })

  it('centers single-couple children under union midpoint in Focus layout', () => {
    const focus = buildFocusTreeLayout(graph, 'abdul')
    const unionDotX = focus.unionLines[0].dotX
    const children = focus.cards.filter((c) => ['yusuf', 'ismail', 'zubeida'].includes(c.person.id))
    const avgChildCenterX =
      children.reduce((sum, c) => sum + c.x + c.width / 2, 0) / children.length
    expect(Math.abs(avgChildCenterX - unionDotX)).toBeLessThan(1)
  })

  it('allocates wide spouse clearance for cousin pills and supports branch collapse', () => {
    expect(getSpouseGap('Double first cousins')).toBeGreaterThanOrEqual(160)

    const full = buildDescendantsTreeLayout(graph, 'abdul')
    expect(full.cards.some((c) => c.person.id === 'zoya')).toBe(true)

    const collapsed = buildDescendantsTreeLayout(graph, 'abdul', {
      collapsedIds: new Set(['yusuf']),
    })
    expect(collapsed.cards.some((c) => c.person.id === 'zoya')).toBe(false)
    const yusufNode = collapsed.nodes.find((n) => n.id === 'yusuf')
    expect(yusufNode?.isCollapsed).toBe(true)
    expect(yusufNode?.hiddenDescendantsCount).toBe(3)
  })

  it('draws parent and grandparent union rails in Focus layout without overlapping cards', () => {
    const focus = buildFocusTreeLayout(graph, 'zoya')
    expect(focus.unionLines.some((u) => u.scope === 'parents')).toBe(true)
    expect(focus.unionLines.some((u) => u.scope === 'grandparents')).toBe(true)
    for (let i = 0; i < focus.cards.length; i += 1) {
      for (let j = i + 1; j < focus.cards.length; j += 1) {
        expect(boxesOverlap(focus.cards[i], focus.cards[j])).toBe(false)
      }
    }
  })

  it('connects all 3 wives distinctly with an upper arch for the 3rd wife in Descendants layout', () => {
    const persons = [
      { id: 'parent', first_name: 'Parent', last_name: 'Khan', gender: 'male' },
      { id: 'ishaque', first_name: 'Ishaque', last_name: 'Khan', gender: 'male' },
      { id: 'khairun', first_name: 'Khairun', last_name: 'Khan', gender: 'female' },
      { id: 'shakila', first_name: 'Shakila', last_name: 'Bi', gender: 'female' },
      { id: 'zulekha', first_name: 'Zulekha', last_name: 'Zabi', gender: 'female' },
      { id: 'c1', first_name: 'ChildOne', last_name: 'Khan', gender: 'male' },
      { id: 'c2', first_name: 'ChildTwo', last_name: 'Khan', gender: 'female' },
      { id: 'c3', first_name: 'ChildThree', last_name: 'Khan', gender: 'male' },
    ]
    const unions = [
      { id: 'u1', partner1_id: 'ishaque', partner2_id: 'khairun', status: 'married', start_date: '1980-01-01' },
      { id: 'u2', partner1_id: 'ishaque', partner2_id: 'shakila', status: 'married', start_date: '1985-01-01' },
      { id: 'u3', partner1_id: 'ishaque', partner2_id: 'zulekha', status: 'married', start_date: '1990-01-01' },
    ]
    const links = [
      { child_id: 'ishaque', parent_id: 'parent', kind: 'biological' },
      { child_id: 'c1', parent_id: 'ishaque', kind: 'biological' },
      { child_id: 'c1', parent_id: 'khairun', kind: 'biological' },
      { child_id: 'c2', parent_id: 'ishaque', kind: 'biological' },
      { child_id: 'c2', parent_id: 'shakila', kind: 'biological' },
      { child_id: 'c3', parent_id: 'ishaque', kind: 'biological' },
      { child_id: 'c3', parent_id: 'zulekha', kind: 'biological' },
    ]
    const multiGraph = buildFamilyGraph(persons, unions, links)
    const layout = buildDescendantsTreeLayout(multiGraph, 'parent')

    const ishaqueNode = layout.nodes.find((n) => n.id === 'ishaque')
    expect(ishaqueNode.unions).toHaveLength(3)
    expect(ishaqueNode.unions.map((u) => u.union.id)).toEqual(['u1', 'u2', 'u3'])
    expect(ishaqueNode.unions.map((u) => u.spouseCenterX)).toEqual([
      ishaqueNode.cards[0].x + ishaqueNode.cards[0].width / 2,
      ishaqueNode.cards[2].x + ishaqueNode.cards[2].width / 2,
      ishaqueNode.cards[3].x + ishaqueNode.cards[3].width / 2,
    ])

    const thirdUnion = ishaqueNode.unions[2]
    expect(thirdUnion.isAdjacentToHost).toBe(false)
    expect(thirdUnion.hostArchX).toBeGreaterThan(thirdUnion.hostCenterX)
    expect(thirdUnion.dotX).toBeGreaterThan(ishaqueNode.cards[2].x + ishaqueNode.cards[2].width)
    expect(thirdUnion.dotX).toBeLessThan(ishaqueNode.cards[3].x)
    expect(thirdUnion.archY).toBeLessThan(thirdUnion.cardTopY)

    // Each wife's child group connects from its respective union anchor
    const thirdGroup = layout.childGroups.find((g) => g.unionId === 'u3')
    expect(thirdGroup).toBeTruthy()
    expect(thirdGroup.spouseId).toBe('zulekha')
    expect(thirdGroup.anchor.x).toBe(thirdUnion.dotX)
    expect(thirdGroup.anchor.y).toBe(thirdUnion.archY)

    for (let i = 0; i < layout.cards.length; i += 1) {
      for (let j = i + 1; j < layout.cards.length; j += 1) {
        expect(boxesOverlap(layout.cards[i], layout.cards[j])).toBe(false)
      }
    }
  })

  it('connects 3 wives cleanly via arches in Focus layout without cutting through cards', () => {
    const persons = [
      { id: 'parent', first_name: 'Parent', last_name: 'Khan', gender: 'male' },
      { id: 'sib', first_name: 'Sibling', last_name: 'Khan', gender: 'male' },
      { id: 'ishaque', first_name: 'Ishaque', last_name: 'Khan', gender: 'male' },
      { id: 'khairun', first_name: 'Khairun', last_name: 'Khan', gender: 'female' },
      { id: 'shakila', first_name: 'Shakila', last_name: 'Bi', gender: 'female' },
      { id: 'zulekha', first_name: 'Zulekha', last_name: 'Zabi', gender: 'female' },
      { id: 'c3', first_name: 'ChildThree', last_name: 'Khan', gender: 'male' },
    ]
    const unions = [
      { id: 'u1', partner1_id: 'ishaque', partner2_id: 'khairun', status: 'married', start_date: '1980-01-01' },
      { id: 'u2', partner1_id: 'ishaque', partner2_id: 'shakila', status: 'married', start_date: '1985-01-01' },
      { id: 'u3', partner1_id: 'ishaque', partner2_id: 'zulekha', status: 'married', start_date: '1990-01-01' },
    ]
    const links = [
      { child_id: 'ishaque', parent_id: 'parent', kind: 'biological' },
      { child_id: 'sib', parent_id: 'parent', kind: 'biological' },
      { child_id: 'c3', parent_id: 'ishaque', kind: 'biological' },
      { child_id: 'c3', parent_id: 'zulekha', kind: 'biological' },
    ]
    const multiGraph = buildFamilyGraph(persons, unions, links)

    // With sibling on the left: 1st wife adjacent, 2nd & 3rd via upper arches
    const focusWithSib = buildFocusTreeLayout(multiGraph, 'ishaque')
    const centerUnions = focusWithSib.unionLines.filter((u) => u.scope === 'center')
    expect(centerUnions).toHaveLength(3)
    expect(centerUnions.map((u) => u.isArch)).toEqual([false, true, true])
    expect(centerUnions[2].archY).toBeLessThan(centerUnions[1].archY)

    const ishaqueCard = focusWithSib.cards.find((c) => c.person.id === 'ishaque')
    const childLine = focusWithSib.lines.find((l) => l.toId === 'c3')
    expect(childLine.x1).toBe(centerUnions[2].dotX)
    expect(childLine.y1).toBe(centerUnions[2].archY)
    expect(childLine.midY).toBeGreaterThan(ishaqueCard.y + ishaqueCard.height)

    for (let i = 0; i < focusWithSib.cards.length; i += 1) {
      for (let j = i + 1; j < focusWithSib.cards.length; j += 1) {
        expect(boxesOverlap(focusWithSib.cards[i], focusWithSib.cards[j])).toBe(false)
      }
    }

    // Without siblings: 1st wife left, 2nd wife right, 3rd wife via upper arch
    const noSibGraph = buildFamilyGraph(
      persons.filter((p) => p.id !== 'sib'),
      unions,
      links.filter((l) => l.child_id !== 'sib'),
    )
    const focusNoSib = buildFocusTreeLayout(noSibGraph, 'ishaque')
    const noSibUnions = focusNoSib.unionLines.filter((u) => u.scope === 'center')
    expect(noSibUnions).toHaveLength(3)
    expect(noSibUnions.map((u) => u.isArch)).toEqual([false, false, true])
  })
})

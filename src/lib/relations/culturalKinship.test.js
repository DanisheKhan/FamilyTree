import { describe, expect, it } from 'vitest'
import { buildFamilyGraph } from './graph'
import { getCulturalRelation, listPersonRelativesWithRelations } from './culturalKinship'

const people = [
  { id: 'abdul', first_name: 'Abdul', last_name: 'Khan', gender: 'male', birth_date: '1930-01-01', is_living: false },
  { id: 'rahima', first_name: 'Rahima', last_name: 'Khan', gender: 'female', birth_date: '1935-01-01', is_living: false },
  { id: 'yusuf', first_name: 'Yusuf', last_name: 'Khan', gender: 'male', birth_date: '1953-01-01', is_living: true },
  { id: 'amina', first_name: 'Amina', last_name: 'Siddiqui', gender: 'female', birth_date: '1956-01-01', is_living: false },
  { id: 'ismail', first_name: 'Ismail', last_name: 'Khan', gender: 'male', birth_date: '1958-01-01', is_living: true },
  { id: 'noor', first_name: 'Noor', last_name: 'Malik', gender: 'female', birth_date: '1960-01-01', is_living: true },
  { id: 'zubeida', first_name: 'Zubeida', last_name: 'Khan', gender: 'female', birth_date: '1962-01-01', is_living: true },
  { id: 'farhan', first_name: 'Farhan', last_name: 'Khan', gender: 'male', birth_date: '1980-01-01', is_living: true },
  { id: 'sana', first_name: 'Sana', last_name: 'Khan', gender: 'female', birth_date: '1985-01-01', is_living: true },
  { id: 'hira', first_name: 'Hira', last_name: 'Khan', gender: 'female', birth_date: '1976-01-01', is_living: true },
  { id: 'ayesha', first_name: 'Ayesha', last_name: 'Khan', gender: 'female', birth_date: '1983-01-01', is_living: true },
  { id: 'zoya', first_name: 'Zoya', last_name: 'Khan', gender: 'female', birth_date: '2010-01-01', is_living: true },
]

const unions = [
  { id: 'u1', partner1_id: 'abdul', partner2_id: 'rahima', status: 'widowed' },
  { id: 'u2', partner1_id: 'yusuf', partner2_id: 'amina', status: 'widowed' },
  { id: 'u3', partner1_id: 'ismail', partner2_id: 'noor', status: 'married' },
  { id: 'u4', partner1_id: 'farhan', partner2_id: 'ayesha', status: 'married' },
]

const links = [
  { child_id: 'yusuf', parent_id: 'abdul', kind: 'biological' },
  { child_id: 'yusuf', parent_id: 'rahima', kind: 'biological' },
  { child_id: 'ismail', parent_id: 'abdul', kind: 'biological' },
  { child_id: 'ismail', parent_id: 'rahima', kind: 'biological' },
  { child_id: 'zubeida', parent_id: 'abdul', kind: 'biological' },
  { child_id: 'zubeida', parent_id: 'rahima', kind: 'biological' },
  { child_id: 'hira', parent_id: 'yusuf', kind: 'biological' },
  { child_id: 'hira', parent_id: 'amina', kind: 'biological' },
  { child_id: 'farhan', parent_id: 'yusuf', kind: 'biological' },
  { child_id: 'farhan', parent_id: 'amina', kind: 'biological' },
  { child_id: 'sana', parent_id: 'yusuf', kind: 'biological' },
  { child_id: 'sana', parent_id: 'amina', kind: 'biological' },
  { child_id: 'ayesha', parent_id: 'ismail', kind: 'biological' },
  { child_id: 'ayesha', parent_id: 'noor', kind: 'biological' },
  { child_id: 'zoya', parent_id: 'farhan', kind: 'biological' },
  { child_id: 'zoya', parent_id: 'ayesha', kind: 'biological' },
]

describe('culturalKinship', () => {
  const graph = buildFamilyGraph(people, unions, links)

  it('resolves siblings with older (बाजी / باجی) vs younger (बहन / بہن, भाई / بھائی)', () => {
    expect(getCulturalRelation(graph, 'farhan', 'hira')).toMatchObject({
      hi: 'बाजी',
      ur: 'باجی',
    })
    expect(getCulturalRelation(graph, 'farhan', 'sana')).toMatchObject({
      hi: 'बहन',
      ur: 'بہن',
    })
    expect(getCulturalRelation(graph, 'hira', 'farhan')).toMatchObject({
      hi: 'भाई',
      ur: 'بھائی',
    })
  })

  it('distinguishes paternal uncles/aunts (चाचा, चाची, बुआ) and grandparents (दादा, दादी, नाना, नानी)', () => {
    expect(getCulturalRelation(graph, 'farhan', 'abdul')).toMatchObject({
      hi: 'दादा',
      ur: 'دادا',
    })
    expect(getCulturalRelation(graph, 'farhan', 'rahima')).toMatchObject({
      hi: 'दादी',
      ur: 'دادی',
    })
    expect(getCulturalRelation(graph, 'farhan', 'ismail')).toMatchObject({
      hi: 'चाचा',
      ur: 'چچا',
    })
    expect(getCulturalRelation(graph, 'farhan', 'noor')).toMatchObject({
      hi: 'चाची',
      ur: 'چچی',
    })
    expect(getCulturalRelation(graph, 'farhan', 'zubeida')).toMatchObject({
      hi: 'बुआ / फूफी',
      ur: 'پھوپھی',
    })
    expect(getCulturalRelation(graph, 'zoya', 'ismail')).toMatchObject({
      hi: 'नाना',
      ur: 'نانا',
    })
    expect(getCulturalRelation(graph, 'zoya', 'noor')).toMatchObject({
      hi: 'नानी',
      ur: 'نانی',
    })
    expect(getCulturalRelation(graph, 'zoya', 'sana')).toMatchObject({
      hi: 'बुआ / फूफी',
      ur: 'پھوپھی',
    })
  })

  it('lists all connected relatives with names and relation labels sorted by closeness', () => {
    const list = listPersonRelativesWithRelations(graph, 'farhan')
    expect(list.some((r) => r.person.id === 'abdul' && r.relation.hi === 'दादा')).toBe(true)
    expect(list.some((r) => r.person.id === 'ismail' && r.relation.hi === 'चाचा')).toBe(true)
    expect(list.some((r) => r.person.id === 'noor' && r.relation.ur === 'چچی')).toBe(true)
  })

  it('classifies co-siblings-in-law (S>P>C>S) and cousin/niece spouses (7+ hops)', () => {
    const extPeople = [
      ...people,
      { id: 'kareem', first_name: 'Kareem', last_name: 'Malik', gender: 'male', birth_date: '1932-01-01', is_living: false },
      { id: 'imran', first_name: 'Imran', last_name: 'Malik', gender: 'male', birth_date: '1957-01-01', is_living: true },
      { id: 'sadia', first_name: 'Sadia', last_name: 'Malik', gender: 'female', birth_date: '1961-01-01', is_living: true },
      { id: 'bilal', first_name: 'Bilal', last_name: 'Khan', gender: 'male', birth_date: '1981-01-01', is_living: true },
      { id: 'mahira', first_name: 'Mahira', last_name: 'Ali', gender: 'female', birth_date: '1984-01-01', is_living: true },
    ]
    const extUnions = [
      ...unions,
      { id: 'u_imran', partner1_id: 'imran', partner2_id: 'sadia', status: 'married' },
      { id: 'u5', partner1_id: 'bilal', partner2_id: 'mahira', status: 'married' },
    ]
    const extLinks = [
      ...links,
      { child_id: 'noor', parent_id: 'kareem', kind: 'biological' },
      { child_id: 'imran', parent_id: 'kareem', kind: 'biological' },
      { child_id: 'bilal', parent_id: 'ismail', kind: 'biological' },
      { child_id: 'bilal', parent_id: 'noor', kind: 'biological' },
    ]
    const extGraph = buildFamilyGraph(extPeople, extUnions, extLinks)

    // Ismail's non-cousin wife Noor has brother Imran whose wife is Sadia -> Wife's Brother's Wife (Salhaj)
    expect(getCulturalRelation(extGraph, 'ismail', 'sadia')).toMatchObject({
      key: 'salhaj',
      hi: 'सलहज',
      ur: 'سلہج',
    })
    // Hira's cousin Bilal's wife Mahira -> Cousin's Wife
    expect(getCulturalRelation(extGraph, 'hira', 'mahira')).toMatchObject({
      key: 'cousin_bhabhi',
    })
  })
})

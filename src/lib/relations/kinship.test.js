import { describe, expect, it } from 'vitest'
import { buildFamilyGraph, wouldCreateCycle } from './graph'
import {
  computeGenerationDepths,
  computePersonRelatives,
  findRelationshipPath,
  getBloodRelationLabel,
} from './kinship'

function buildTestDatasetGraph() {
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
    { id: 'tariq', first_name: 'Tariq', last_name: 'Khan', gender: 'male' },
    { id: 'zaid', first_name: 'Zaid', last_name: 'Khan', gender: 'male' },
    { id: 'hira', first_name: 'Hira', last_name: 'Khan', gender: 'female' },
    { id: 'kamran', first_name: 'Kamran', last_name: 'Khan', gender: 'male' },
    { id: 'mahira', first_name: 'Mahira', last_name: 'Raza', gender: 'female' },
    { id: 'mariam', first_name: 'Mariam', last_name: 'Khan', gender: 'female' },
    { id: 'salman', first_name: 'Salman', last_name: 'Tariq', gender: 'male' },
    { id: 'zoya', first_name: 'Zoya', last_name: 'Khan', gender: 'female' },
    { id: 'hamza', first_name: 'Hamza', last_name: 'Khan', gender: 'male' },
    { id: 'aariz', first_name: 'Aariz', last_name: 'Khan', gender: 'male' },
    { id: 'daniyal', first_name: 'Daniyal', last_name: 'Tariq', gender: 'male' },
  ]

  const unions = [
    { id: 'u1', partner1_id: 'abdul', partner2_id: 'rahima', status: 'widowed', start_date: '1950-04-10' },
    { id: 'u_malik', partner1_id: 'kareem', partner2_id: 'zainab', status: 'widowed', start_date: '1952-03-01' },
    { id: 'u2', partner1_id: 'yusuf', partner2_id: 'amina', status: 'widowed', start_date: '1978-05-15' },
    { id: 'u3', partner1_id: 'yusuf', partner2_id: 'sakina', status: 'married', start_date: '1990-02-18' },
    { id: 'u4', partner1_id: 'ismail', partner2_id: 'noor', status: 'married', start_date: '1981-11-08' },
    { id: 'u5', partner1_id: 'zubeida', partner2_id: 'imran', status: 'divorced', start_date: '1979-05-12' },
    { id: 'u6', partner1_id: 'farhan', partner2_id: 'ayesha', status: 'married', start_date: '2008-10-18' },
    { id: 'u7', partner1_id: 'bilal', partner2_id: 'sana', status: 'married', start_date: '2015-06-21' },
    { id: 'u8', partner1_id: 'zaid', partner2_id: 'hira', status: 'married', start_date: '2012-04-06' },
    { id: 'u9', partner1_id: 'kamran', partner2_id: 'mahira', status: 'married', start_date: '2009-12-19' },
    { id: 'u10', partner1_id: 'mariam', partner2_id: 'salman', status: 'married', start_date: '2011-08-27' },
    { id: 'u11', partner1_id: 'aariz', partner2_id: 'daniyal', status: 'married', start_date: '2032-01-01' },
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
    { child_id: 'kamran', parent_id: 'yusuf', kind: 'biological' },
    { child_id: 'kamran', parent_id: 'amina', kind: 'biological' },
    { child_id: 'sana', parent_id: 'yusuf', kind: 'biological' },
    { child_id: 'sana', parent_id: 'sakina', kind: 'biological' },
    { child_id: 'ayesha', parent_id: 'ismail', kind: 'biological' },
    { child_id: 'ayesha', parent_id: 'noor', kind: 'biological' },
    { child_id: 'tariq', parent_id: 'ismail', kind: 'adopted' },
    { child_id: 'tariq', parent_id: 'noor', kind: 'adopted' },
    { child_id: 'zaid', parent_id: 'ismail', kind: 'biological' },
    { child_id: 'zaid', parent_id: 'noor', kind: 'biological' },
    { child_id: 'bilal', parent_id: 'zubeida', kind: 'biological' },
    { child_id: 'bilal', parent_id: 'imran', kind: 'biological' },
    { child_id: 'hira', parent_id: 'zubeida', kind: 'biological' },
    { child_id: 'hira', parent_id: 'imran', kind: 'biological' },
    { child_id: 'mariam', parent_id: 'zubeida', kind: 'biological' },
    { child_id: 'mariam', parent_id: 'imran', kind: 'biological' },
    { child_id: 'zoya', parent_id: 'farhan', kind: 'biological' },
    { child_id: 'zoya', parent_id: 'ayesha', kind: 'biological' },
    { child_id: 'hamza', parent_id: 'bilal', kind: 'biological' },
    { child_id: 'hamza', parent_id: 'sana', kind: 'biological' },
    { child_id: 'aariz', parent_id: 'kamran', kind: 'biological' },
    { child_id: 'aariz', parent_id: 'mahira', kind: 'biological' },
    { child_id: 'daniyal', parent_id: 'mariam', kind: 'biological' },
    { child_id: 'daniyal', parent_id: 'salman', kind: 'biological' },
  ]

  return buildFamilyGraph(persons, unions, parentChild)
}

describe('kinship & graph rules', () => {
  const graph = buildTestDatasetGraph()

  it('detects first cousin marriages accurately', () => {
    expect(getBloodRelationLabel(graph, 'farhan', 'ayesha')).toBe('First cousins')
    expect(getBloodRelationLabel(graph, 'bilal', 'sana')).toBe('First cousins')
  })

  it('detects double first cousins and second cousins', () => {
    expect(getBloodRelationLabel(graph, 'zaid', 'hira')).toBe('Double first cousins')
    expect(getBloodRelationLabel(graph, 'aariz', 'daniyal')).toBe('Second cousins')
  })

  it('detects full vs half siblings and excludes blood label for adopted link', () => {
    const farhanRels = computePersonRelatives(graph, 'farhan')
    const sanaEntry = farhanRels.siblings.find((s) => s.person.id === 'sana')
    const kamranEntry = farhanRels.siblings.find((s) => s.person.id === 'kamran')
    expect(sanaEntry?.siblingType).toBe('Half')
    expect(kamranEntry?.siblingType).toBe('Full')

    // Tariq is adopted, so blood relation to Farhan is null
    expect(getBloodRelationLabel(graph, 'farhan', 'tariq')).toBeNull()
  })

  it('detects once removed and uncle/niece relationships', () => {
    expect(getBloodRelationLabel(graph, 'farhan', 'zoya')).toBe('Parent / Child')
    expect(getBloodRelationLabel(graph, 'sana', 'zoya')).toBe('Aunt / Niece')
    expect(getBloodRelationLabel(graph, 'zoya', 'kamran')).toBe('Uncle / Niece')
    expect(getBloodRelationLabel(graph, 'zoya', 'bilal')).toBe('First cousins once removed')
  })

  it('prevents ancestor cycles', () => {
    expect(wouldCreateCycle(graph, 'abdul', 'zoya')).toBe(true)
    expect(wouldCreateCycle(graph, 'abdul', 'abdul')).toBe(true)
    expect(wouldCreateCycle(graph, 'zoya', 'tariq')).toBe(false)
  })

  it('computes generation depths and shortest relationship path', () => {
    const gens = computeGenerationDepths(graph, 'abdul')
    expect(gens.get('abdul')).toBe(1)
    expect(gens.get('yusuf')).toBe(2)
    expect(gens.get('farhan')).toBe(3)
    expect(gens.get('zoya')).toBe(4)

    const cousinPath = findRelationshipPath(graph, 'farhan', 'ayesha')
    expect(cousinPath?.bloodLabel).toBe('First cousins')
    expect(cousinPath?.steps.length).toBeGreaterThanOrEqual(1)

    const adoptedPath = findRelationshipPath(graph, 'farhan', 'tariq')
    expect(adoptedPath?.steps.length).toBeGreaterThan(0)
  })

  it('normalizes generation depths when root is in a middle generation and reaches married-in parents', () => {
    const gensFromFarhan = computeGenerationDepths(graph, 'farhan')
    expect(gensFromFarhan.get('abdul')).toBe(1)
    expect(gensFromFarhan.get('kareem')).toBe(1)
    expect(gensFromFarhan.get('yusuf')).toBe(2)
    expect(gensFromFarhan.get('noor')).toBe(2)
    expect(gensFromFarhan.get('farhan')).toBe(3)
    expect(gensFromFarhan.get('zoya')).toBe(4)
  })

  it('tags adopted relatives without mislabeling them as full blood siblings or first cousins', () => {
    const ayeshaRels = computePersonRelatives(graph, 'ayesha')
    const tariqSib = ayeshaRels.siblings.find((s) => s.person.id === 'tariq')
    expect(tariqSib?.siblingType).toBe('Adopted')
    expect(tariqSib?.isBiological).toBe(false)

    const farhanRels = computePersonRelatives(graph, 'farhan')
    const tariqCousin = farhanRels.cousins.find((c) => c.person.id === 'tariq')
    expect(tariqCousin?.isBlood).toBe(false)
    expect(tariqCousin?.label).toBe('Adopted cousin')
  })

  it('supports directional blood labels and great-great-aunt prefixes', () => {
    expect(getBloodRelationLabel(graph, 'farhan', 'abdul', { directional: true })).toBe('Grandfather')
    expect(getBloodRelationLabel(graph, 'abdul', 'zoya', { directional: true })).toBe('Great-Granddaughter')
    expect(getBloodRelationLabel(graph, 'zubeida', 'zoya')).toBe('Great-Aunt / Niece')
  })
})

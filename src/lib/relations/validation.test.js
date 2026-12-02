import { describe, expect, it } from 'vitest'
import { buildFamilyGraph } from './graph'
import {
  findPotentialDuplicates,
  matchesPersonQuery,
  validateParentChildLink,
  validatePersonChronology,
  validateUnionInput,
} from './validation'

describe('validation helpers', () => {
  const persons = [
    { id: 'f1', first_name: 'Yusuf', last_name: 'Khan', gender: 'male', birth_date: '1953-06-15', is_living: true },
    { id: 'm1', first_name: 'Amina', last_name: 'Siddiqui', gender: 'female', birth_date: '1956-03-20', death_date: '1988-09-12', is_living: false },
    { id: 'm2', first_name: 'Sakina', last_name: 'Qureshi', gender: 'female', birth_date: '1962-01-01', is_living: true },
    { id: 'c1', first_name: 'Farhan', last_name: 'Khan', gender: 'male', birth_date: '1980-03-14', is_living: true },
    { id: 'bio2', first_name: 'Tariq', last_name: 'Malik', gender: 'male', birth_date: '1950-01-01', is_living: true },
  ]
  const unions = [
    { id: 'u1', partner1_id: 'f1', partner2_id: 'm1', status: 'widowed', start_date: '1978-05-15', end_date: '1988-09-12' },
  ]
  const links = [
    { child_id: 'c1', parent_id: 'f1', kind: 'biological' },
    { child_id: 'c1', parent_id: 'm1', kind: 'biological' },
  ]
  const graph = buildFamilyGraph(persons, unions, links)

  it('blocks cycle, duplicate parent, and >2 biological parents while allowing adopted parents', () => {
    const bioOverflow = validateParentChildLink(graph, {
      childId: 'c1',
      parentId: 'bio2',
      kind: 'biological',
    })
    expect(bioOverflow.errors.length).toBeGreaterThan(0)

    const adoptedAllowed = validateParentChildLink(graph, {
      childId: 'c1',
      parentId: 'm2',
      kind: 'adopted',
    })
    expect(adoptedAllowed.errors).toHaveLength(0)

    const cycleBlocked = validateParentChildLink(graph, {
      childId: 'f1',
      parentId: 'c1',
      kind: 'biological',
    })
    expect(cycleBlocked.errors.length).toBeGreaterThan(0)
  })

  it('validates union status, duplicate pairs, and post-death dates', () => {
    const dup = validateUnionInput(graph, {
      partner1Id: 'f1',
      partner2Id: 'm1',
      status: 'married',
    })
    expect(dup.errors.length).toBeGreaterThan(0)

    const invalidMarried = validateUnionInput(graph, {
      partner1Id: 'f1',
      partner2Id: 'm2',
      status: 'married',
      startDate: '1990-01-01',
      endDate: '2000-01-01',
    })
    expect(invalidMarried.errors.length).toBeGreaterThan(0)

    const afterDeath = validateUnionInput(graph, {
      partner1Id: 'c1',
      partner2Id: 'm1',
      status: 'widowed',
      startDate: '1995-01-01',
    })
    expect(afterDeath.warnings.length).toBeGreaterThan(0)
  })

  it('detects potential duplicates even without birth dates and checks chronology', () => {
    const matches = findPotentialDuplicates(persons, {
      first_name: 'Farhan',
      last_name: 'Khan',
      birth_date: null,
    })
    expect(matches.map((p) => p.id)).toContain('c1')

    const oldLiving = validatePersonChronology({ birth_date: '1890-01-01', is_living: true }, 2026)
    expect(oldLiving.warnings.length).toBeGreaterThan(0)

    expect(matchesPersonQuery(persons[0], '1953')).toBe(true)
  })
})

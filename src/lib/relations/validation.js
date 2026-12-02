import { getFullName, getYearFromDate } from '../format'
import { wouldCreateCycle } from './graph'

export function validatePersonChronology(values, nowYear = new Date().getFullYear()) {
  const warnings = []
  const birthYear = Number((values?.birth_date || values?.birth_input || '').slice(0, 4))
  const deathYear = Number((values?.death_date || '').slice(0, 4))

  if (birthYear && deathYear && deathYear - birthYear > 115) {
    warnings.push(`Age between ${birthYear} and ${deathYear} exceeds 115 years — double-check dates.`)
  }
  if (values?.is_living && birthYear && nowYear - birthYear > 115) {
    warnings.push(
      `Birth year ${birthYear} makes this person over 115 years old while still marked Living.`,
    )
  }
  return { errors: [], warnings }
}

export function validateParentChildLink(
  graph,
  { childId, parentId, kind = 'biological', childPerson = null, parentPerson = null },
) {
  const errors = []
  const warnings = []

  const child = childPerson || (childId ? graph?.personById?.get(childId) : null)
  const parent = parentPerson || (parentId ? graph?.personById?.get(parentId) : null)

  if (childId && parentId && childId === parentId) {
    errors.push('A person cannot be their own parent.')
    return { errors, warnings }
  }

  if (childId && parentId && graph?.personById?.has(childId) && graph?.personById?.has(parentId)) {
    const existingParents = graph.parentsOf.get(childId) || []
    if (existingParents.some((p) => p.parentId === parentId)) {
      errors.push(`${getFullName(parent)} is already linked as a parent of ${getFullName(child)}.`)
    }
    if (wouldCreateCycle(graph, childId, parentId)) {
      errors.push('Selecting this person would create an ancestor cycle and is blocked.')
    }
  }

  if (childId && (kind === 'biological' || kind === 'adopted')) {
    const existingParents = graph?.parentsOf?.get(childId) || []
    const sameKindParents = existingParents.filter(
      (p) => p.kind === kind && p.parentId !== parentId,
    )
    if (sameKindParents.length >= 2) {
      errors.push(
        `This person already has 2 ${kind} parents. Unlink one or choose step/foster instead.`,
      )
    }

    if (kind === 'biological' && parent?.gender) {
      const sameGenderBio = sameKindParents.filter((p) => p.person?.gender === parent.gender)
      if (sameGenderBio.length > 0) {
        warnings.push(
          `${getFullName(child)} already has a biological ${parent.gender === 'female' ? 'mother' : 'father'} (${getFullName(sameGenderBio[0].person)}).`,
        )
      }
    }
  }

  const childYear = Number(getYearFromDate(child?.birth_date))
  const parentYear = Number(getYearFromDate(parent?.birth_date))
  if (childYear && parentYear) {
    if (parentYear >= childYear) {
      warnings.push(`Parent birth year (${parentYear}) is not earlier than child (${childYear}).`)
    } else if (kind === 'biological' && childYear - parentYear < 12) {
      warnings.push(
        `Parent (${parentYear}) is less than 12 years older than biological child (${childYear}).`,
      )
    }
  }

  const parentDeathYear = Number(getYearFromDate(parent?.death_date))
  if (kind === 'biological' && childYear && parentDeathYear) {
    const maxDelta = parent?.gender === 'male' ? 1 : 0
    if (childYear > parentDeathYear + maxDelta) {
      warnings.push(
        `Child birth year (${childYear}) is after parent's recorded death (${parentDeathYear}).`,
      )
    }
  }

  return { errors, warnings }
}

export function validateUnionInput(
  graph,
  { partner1Id, partner2Id, partner1 = null, partner2 = null, status = 'married', startDate = '', endDate = '', editingUnionId = null },
) {
  const errors = []
  const warnings = []

  const p1 = partner1 || (partner1Id ? graph?.personById?.get(partner1Id) : null)
  const p2 = partner2 || (partner2Id ? graph?.personById?.get(partner2Id) : null)

  if (partner1Id && partner2Id && partner1Id === partner2Id) {
    errors.push('A person cannot marry themselves.')
    return { errors, warnings }
  }

  if (partner1Id && partner2Id && !editingUnionId) {
    const existing = (graph?.unionsOf?.get(partner1Id) || []).find(
      (u) => u.partner1_id === partner2Id || u.partner2_id === partner2Id,
    )
    if (existing) {
      errors.push(
        `A union record between ${getFullName(p1)} and ${getFullName(p2)} already exists (${existing.status}). Edit the existing marriage instead.`,
      )
    }
  }

  if (status === 'married' && endDate) {
    errors.push('An active Married union cannot have an end date. Change status to Widowed, Divorced, or Separated.')
  }

  if (startDate && endDate && endDate < startDate) {
    errors.push('Union end date cannot be earlier than start date.')
  }

  const startYear = Number((startDate || '').slice(0, 4))
  if (startYear) {
    const p1BirthYear = Number(getYearFromDate(p1?.birth_date))
    const p2BirthYear = Number(getYearFromDate(p2?.birth_date))
    if (p1BirthYear && startYear - p1BirthYear < 15) {
      warnings.push(`Marriage start year (${startYear}) puts ${getFullName(p1)} under age 15.`)
    }
    if (p2BirthYear && startYear - p2BirthYear < 15) {
      warnings.push(`Marriage start year (${startYear}) puts ${getFullName(p2)} under age 15.`)
    }
    const p1DeathYear = Number(getYearFromDate(p1?.death_date))
    const p2DeathYear = Number(getYearFromDate(p2?.death_date))
    if (p1DeathYear && startYear > p1DeathYear) {
      warnings.push(`Marriage start year (${startYear}) is after ${getFullName(p1)}'s death (${p1DeathYear}).`)
    }
    if (p2DeathYear && startYear > p2DeathYear) {
      warnings.push(`Marriage start year (${startYear}) is after ${getFullName(p2)}'s death (${p2DeathYear}).`)
    }
  }

  return { errors, warnings }
}

export function findPotentialDuplicates(persons = [], candidate) {
  const first = (candidate?.first_name || '').trim().toLowerCase()
  const last = (candidate?.last_name || '').trim().toLowerCase()
  if (!first) return []

  const targetYear = Number(getYearFromDate(candidate?.birth_date))

  return persons.filter((p) => {
    const pFirst = (p.first_name || '').trim().toLowerCase()
    const pLast = (p.last_name || '').trim().toLowerCase()
    const pNick = (p.nickname || '').trim().toLowerCase()

    const nameMatches = pFirst === first || (pNick && pNick === first)
    if (!nameMatches) return false

    // If birth dates exist on both, compare exact date or +-2 year window
    if (candidate?.birth_date && p.birth_date) {
      if (p.birth_date === candidate.birth_date) return true
      const pYear = Number(getYearFromDate(p.birth_date))
      if (targetYear && pYear) {
        const fuzzyWindow =
          candidate.birth_precision === 'year' || p.birth_precision === 'year' ? 2 : 0
        return Math.abs(pYear - targetYear) <= fuzzyWindow
      }
    }

    // When birth date is missing on either side, flag exact first + last name matches
    return Boolean(last && pLast === last)
  })
}

export function matchesPersonQuery(person, rawQuery) {
  const q = (rawQuery || '').trim().toLowerCase()
  if (!q) return true
  const full = getFullName(person).toLowerCase()
  const nick = (person.nickname || '').toLowerCase()
  const city = (person.current_city || '').toLowerCase()
  const place = (person.birth_place || '').toLowerCase()
  const occ = (person.occupation || '').toLowerCase()
  const birthYear = (getYearFromDate(person.birth_date) || '').toLowerCase()
  return (
    full.includes(q) ||
    nick.includes(q) ||
    city.includes(q) ||
    place.includes(q) ||
    occ.includes(q) ||
    birthYear.includes(q)
  )
}

import { differenceInYears, format, isValid, parseISO } from 'date-fns'

const PERSON_PASCAL_FIELDS = [
  'first_name',
  'last_name',
  'nickname',
  'birth_place',
  'current_city',
  'occupation',
]

/** Formats words in Pascal/Title Case while preserving spaces as the user types. */
export function toPascalWordsLive(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/([^\s-]+)/g, (segment) => {
    if (!segment) return segment
    return segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase()
  })
}

/** Normalizes any name or text detail into trimmed Pascal/Title Case words. */
export function toPascalWords(value) {
  if (typeof value !== 'string') return ''
  const collapsed = value.trim().replace(/\s+/g, ' ')
  if (!collapsed) return ''
  return toPascalWordsLive(collapsed)
}

/** Normalizes name, nickname, place, city, and occupation fields in a person payload. */
export function normalizePersonTextFields(fields) {
  if (!fields || typeof fields !== 'object') return fields
  const next = { ...fields }
  for (const key of PERSON_PASCAL_FIELDS) {
    if (key in next && typeof next[key] === 'string') {
      const formatted = toPascalWords(next[key])
      next[key] = formatted || (key === 'first_name' || key === 'last_name' ? formatted : null)
    }
  }
  return next
}

export function getFullName(person) {
  if (!person) return 'Unknown'
  const full = [person.first_name, person.last_name]
    .filter(Boolean)
    .map((part) => toPascalWords(part))
    .filter(Boolean)
    .join(' ')
  return full || 'Unknown'
}

export function getInitials(nameOrPerson) {
  const full =
    typeof nameOrPerson === 'string' ? nameOrPerson : getFullName(nameOrPerson)
  const parts = full.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function parseDateSafe(dateStr) {
  if (!dateStr) return null
  const parsed = parseISO(dateStr)
  return isValid(parsed) ? parsed : null
}

export function formatPrecisionDate(dateStr, precision = 'day') {
  const parsed = parseDateSafe(dateStr)
  if (!parsed) return 'Unknown'
  if (precision === 'year') return format(parsed, 'yyyy')
  if (precision === 'month') return format(parsed, 'MMM yyyy')
  return format(parsed, 'd MMM yyyy')
}

export function getYearFromDate(dateStr) {
  const parsed = parseDateSafe(dateStr)
  return parsed ? format(parsed, 'yyyy') : null
}

export function formatLifespan(person) {
  if (!person) return ''
  const birthYear = getYearFromDate(person.birth_date)
  const deathYear = getYearFromDate(person.death_date)

  if (!person.is_living) {
    if (birthYear && deathYear) return `${birthYear} – ${deathYear}`
    if (birthYear) return `${birthYear} – ?`
    if (deathYear) return `? – ${deathYear}`
    return 'Deceased'
  }

  if (birthYear) return `b. ${birthYear}`
  return 'Living'
}

export function getPersonAgeLabel(person, now = new Date()) {
  if (!person) return null
  const birth = parseDateSafe(person.birth_date)
  if (!birth) return null

  if (!person.is_living) {
    const death = parseDateSafe(person.death_date)
    if (!death) return null
    if (person.birth_precision === 'year') {
      const years = death.getFullYear() - birth.getFullYear()
      return years >= 0 ? `~${years} yrs` : null
    }
    const years = differenceInYears(death, birth)
    return years >= 0 ? `${years} yrs` : null
  }

  if (person.birth_precision === 'year') {
    const years = now.getFullYear() - birth.getFullYear()
    return years >= 0 ? `~${years} yrs` : null
  }
  const years = differenceInYears(now, birth)
  return years >= 0 ? `${years} yrs` : null
}

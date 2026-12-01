import { differenceInYears, format, isValid, parseISO } from 'date-fns'

export function getFullName(person) {
  if (!person) return 'Unknown'
  return [person.first_name, person.last_name].filter(Boolean).join(' ').trim() || 'Unknown'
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

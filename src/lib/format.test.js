import { describe, expect, it } from 'vitest'
import {
  getFullName,
  normalizePersonTextFields,
  toPascalWords,
  toPascalWordsLive,
} from './format'

describe('toPascalWordsLive', () => {
  it('formats words into Pascal/Title Case while preserving trailing and internal spaces', () => {
    expect(toPascalWordsLive('muzaffar khan')).toBe('Muzaffar Khan')
    expect(toPascalWordsLive('abdul ')).toBe('Abdul ')
    expect(toPascalWordsLive('al-amin  khan')).toBe('Al-Amin  Khan')
  })

  it('preserves non-Latin Urdu and Hindi text untouched', () => {
    expect(toPascalWordsLive('بیٹا')).toBe('بیٹا')
    expect(toPascalWordsLive('चाचा جان')).toBe('चाचा جان')
  })
})

describe('toPascalWords', () => {
  it('trims, collapses whitespace, and normalizes multi-word and hyphenated values', () => {
    expect(toPascalWords('  muzaffar   KHAN  ')).toBe('Muzaffar Khan')
    expect(toPascalWords('software engineer')).toBe('Software Engineer')
    expect(toPascalWords('al-amin')).toBe('Al-Amin')
    expect(toPascalWords('   ')).toBe('')
  })
})

describe('normalizePersonTextFields', () => {
  it('normalizes person name and detail fields and converts blank optional fields to null', () => {
    expect(
      normalizePersonTextFields({
        first_name: '  muzaffar  ',
        last_name: 'KHAN',
        nickname: '   ',
        birth_place: 'peshawar city',
        current_city: '',
        occupation: 'civil   engineer',
        notes: 'keep lowercase notes as typed',
      }),
    ).toEqual({
      first_name: 'Muzaffar',
      last_name: 'Khan',
      nickname: null,
      birth_place: 'Peshawar City',
      current_city: null,
      occupation: 'Civil Engineer',
      notes: 'keep lowercase notes as typed',
    })
  })
})

describe('getFullName', () => {
  it('renders existing lowercase database names in Pascal/Title Case', () => {
    expect(getFullName({ first_name: 'muzaffar', last_name: 'Khan' })).toBe('Muzaffar Khan')
    expect(getFullName({ first_name: 'abdul rahman', last_name: 'al-khan' })).toBe('Abdul Rahman Al-Khan')
    expect(getFullName(null)).toBe('Unknown')
  })
})

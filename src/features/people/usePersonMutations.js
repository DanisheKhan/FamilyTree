import { useMutation } from '@tanstack/react-query'
import { normalizePersonTextFields } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { useSession } from '../auth/useSession'
import { useInvalidateFamilyData } from './useFamilyData'

const PERSON_RETURN_COLUMNS =
  'id, first_name, last_name, nickname, gender, birth_date, birth_precision, death_date, is_living, birth_place, current_city, occupation, photo_path, notes, created_at, updated_at'

export function normalizeDateByPrecision(rawValue, precision) {
  const value = (rawValue || '').trim()
  if (!value) return null
  if (precision === 'year') {
    const yearMatch = value.match(/^(\d{4})/)
    return yearMatch ? `${yearMatch[1]}-01-01` : null
  }
  if (precision === 'month') {
    const monthMatch = value.match(/^(\d{4})-(\d{2})/)
    return monthMatch ? `${monthMatch[1]}-${monthMatch[2]}-01` : null
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}

export function extractInputValueByPrecision(dateStr, precision) {
  if (!dateStr) return ''
  if (precision === 'year') return dateStr.slice(0, 4)
  if (precision === 'month') return dateStr.slice(0, 7)
  return dateStr.slice(0, 10)
}

export function usePersonMutations() {
  const { user } = useSession()
  const invalidate = useInvalidateFamilyData()

  const createPerson = useMutation({
    mutationFn: async (payload) => {
      const normalized = normalizePersonTextFields(payload)
      const { data, error } = await supabase
        .from('persons')
        .insert({
          ...normalized,
          created_by: user?.id ?? null,
        })
        .select(PERSON_RETURN_COLUMNS)
        .single()

      if (error) throw error
      return data
    },
    onSuccess: invalidate,
  })

  const updatePerson = useMutation({
    mutationFn: async ({ id, values }) => {
      const normalized = normalizePersonTextFields(values)
      const { data, error } = await supabase
        .from('persons')
        .update(normalized)
        .eq('id', id)
        .select(PERSON_RETURN_COLUMNS)
        .single()

      if (error) throw error
      return data
    },
    onSuccess: invalidate,
  })

  const deletePerson = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('persons').delete().eq('id', id)
      if (error) throw error
      return id
    },
    onSuccess: invalidate,
  })

  return { createPerson, updatePerson, deletePerson }
}

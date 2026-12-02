import { useMutation } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useInvalidateFamilyData } from '../people/useFamilyData'

const UNION_BASE_COLUMNS =
  'id, partner1_id, partner2_id, status, start_date, end_date, notes, created_at, updated_at'
const UNION_EXTENDED_COLUMNS = `${UNION_BASE_COLUMNS}, start_precision, end_precision`

function stripExtendedUnionFields(payload) {
  const { start_precision: _sp, end_precision: _ep, ...rest } = payload || {}
  return rest
}

function mapUnionError(error) {
  if (error?.code === '23505') {
    return new Error('A union record already exists between these two people. Edit the existing union instead.')
  }
  return error
}

export function useUnionMutations() {
  const invalidate = useInvalidateFamilyData()

  const createUnion = useMutation({
    mutationFn: async (payload) => {
      const { data, error } = await supabase
        .from('unions')
        .insert(payload)
        .select(UNION_EXTENDED_COLUMNS)
        .single()

      if (error?.code === '42703') {
        const fallback = await supabase
          .from('unions')
          .insert(stripExtendedUnionFields(payload))
          .select(UNION_BASE_COLUMNS)
          .single()
        if (fallback.error) throw mapUnionError(fallback.error)
        return fallback.data
      }

      if (error) throw mapUnionError(error)
      return data
    },
    onSuccess: invalidate,
  })

  const updateUnion = useMutation({
    mutationFn: async ({ id, values }) => {
      const { data, error } = await supabase
        .from('unions')
        .update(values)
        .eq('id', id)
        .select(UNION_EXTENDED_COLUMNS)
        .single()

      if (error?.code === '42703') {
        const fallback = await supabase
          .from('unions')
          .update(stripExtendedUnionFields(values))
          .eq('id', id)
          .select(UNION_BASE_COLUMNS)
          .single()
        if (fallback.error) throw mapUnionError(fallback.error)
        return fallback.data
      }

      if (error) throw mapUnionError(error)
      return data
    },
    onSuccess: invalidate,
  })

  const deleteUnion = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('unions').delete().eq('id', id)
      if (error) throw error
      return id
    },
    onSuccess: invalidate,
  })

  return { createUnion, updateUnion, deleteUnion }
}

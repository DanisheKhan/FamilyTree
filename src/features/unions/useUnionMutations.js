import { useMutation } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useInvalidateFamilyData } from '../people/useFamilyData'

const UNION_COLUMNS =
  'id, partner1_id, partner2_id, status, start_date, end_date, notes, created_at, updated_at'

export function useUnionMutations() {
  const invalidate = useInvalidateFamilyData()

  const createUnion = useMutation({
    mutationFn: async (payload) => {
      const { data, error } = await supabase
        .from('unions')
        .insert(payload)
        .select(UNION_COLUMNS)
        .single()

      if (error) throw error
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
        .select(UNION_COLUMNS)
        .single()

      if (error) throw error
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

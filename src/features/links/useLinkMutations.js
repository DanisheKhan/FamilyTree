import { useMutation } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useInvalidateFamilyData } from '../people/useFamilyData'

export function useLinkMutations() {
  const invalidate = useInvalidateFamilyData()

  const addParentChildLink = useMutation({
    mutationFn: async ({ child_id, parent_id, kind = 'biological' }) => {
      const { data, error } = await supabase
        .from('parent_child')
        .insert({ child_id, parent_id, kind })
        .select('child_id, parent_id, kind, created_at')
        .single()

      if (error) throw error
      return data
    },
    onSuccess: invalidate,
  })

  const updateParentChildKind = useMutation({
    mutationFn: async ({ child_id, parent_id, kind }) => {
      const { data, error } = await supabase
        .from('parent_child')
        .update({ kind })
        .eq('child_id', child_id)
        .eq('parent_id', parent_id)
        .select('child_id, parent_id, kind, created_at')
        .single()

      if (error) throw error
      return data
    },
    onSuccess: invalidate,
  })

  const removeParentChildLink = useMutation({
    mutationFn: async ({ child_id, parent_id }) => {
      const { error } = await supabase
        .from('parent_child')
        .delete()
        .eq('child_id', child_id)
        .eq('parent_id', parent_id)

      if (error) throw error
    },
    onSuccess: invalidate,
  })

  return { addParentChildLink, updateParentChildKind, removeParentChildLink }
}

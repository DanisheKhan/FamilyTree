import { useMutation } from '@tanstack/react-query'
import { normalizePersonTextFields } from '../../lib/format'
import { removePersonPhoto } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { useSession } from '../auth/useSession'
import { useInvalidateFamilyData } from './useFamilyData'

const PERSON_RETURN_BASE =
  'id, first_name, last_name, nickname, gender, birth_date, birth_precision, death_date, is_living, birth_place, current_city, occupation, photo_path, notes, created_at, updated_at'
const PERSON_RETURN_EXTENDED = `${PERSON_RETURN_BASE}, death_precision`

function stripExtendedPersonFields(payload) {
  const { death_precision: _dp, ...rest } = payload || {}
  return rest
}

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

async function insertPersonRow(normalized, userId) {
  const { data, error } = await supabase
    .from('persons')
    .insert({
      ...normalized,
      created_by: userId ?? null,
    })
    .select(PERSON_RETURN_EXTENDED)
    .single()

  if (error?.code === '42703') {
    const fallback = await supabase
      .from('persons')
      .insert({
        ...stripExtendedPersonFields(normalized),
        created_by: userId ?? null,
      })
      .select(PERSON_RETURN_BASE)
      .single()
    if (fallback.error) throw fallback.error
    return fallback.data
  }
  if (error) throw error
  return data
}

export function usePersonMutations() {
  const { user } = useSession()
  const invalidate = useInvalidateFamilyData()

  const createPerson = useMutation({
    mutationFn: async (payload) => {
      const normalized = normalizePersonTextFields(payload)
      return insertPersonRow(normalized, user?.id ?? null)
    },
    onSuccess: invalidate,
  })

  const createPersonWithLinks = useMutation({
    mutationFn: async ({ person, parentLinks = [], spouseLinks = [] }) => {
      const normalized = normalizePersonTextFields(person)
      const { data, error } = await supabase.rpc('create_person_with_links', {
        p_person: normalized,
        p_parent_links: parentLinks,
        p_spouse_links: spouseLinks,
      })

      if (!error && data) return data

      // Graceful fallback when RPC migration is not yet deployed: insert + compensate on error
      if (error && error.code !== 'PGRST202' && error.code !== '42883') {
        throw error
      }

      const created = await insertPersonRow(normalized, user?.id ?? null)
      try {
        for (const link of parentLinks) {
          const child_id = link.child_id || created.id
          const parent_id = link.parent_id || created.id
          const { error: linkErr } = await supabase
            .from('parent_child')
            .insert({ child_id, parent_id, kind: link.kind || 'biological' })
          if (linkErr) throw linkErr
        }
        for (const sp of spouseLinks) {
          const partner1_id = sp.partner1_id || created.id
          const partner2_id = sp.partner2_id || created.id
          if (partner1_id === partner2_id) continue
          const unionPayload = {
            partner1_id,
            partner2_id,
            status: sp.status || 'married',
            start_date: sp.start_date || null,
            end_date: sp.end_date || null,
            notes: sp.notes || null,
          }
          const { error: uErr } = await supabase.from('unions').insert(unionPayload)
          if (uErr && uErr.code !== '23505') throw uErr
        }
        return created
      } catch (err) {
        // Compensate: remove newly created orphan person & any partial links if link step failed
        await supabase.from('parent_child').delete().or(`child_id.eq.${created.id},parent_id.eq.${created.id}`)
        await supabase.from('unions').delete().or(`partner1_id.eq.${created.id},partner2_id.eq.${created.id}`)
        await supabase.from('persons').delete().eq('id', created.id)
        throw err
      }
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
        .select(PERSON_RETURN_EXTENDED)
        .single()

      if (error?.code === '42703') {
        const fallback = await supabase
          .from('persons')
          .update(stripExtendedPersonFields(normalized))
          .eq('id', id)
          .select(PERSON_RETURN_BASE)
          .single()
        if (fallback.error) throw fallback.error
        return fallback.data
      }

      if (error) throw error
      return data
    },
    onSuccess: invalidate,
  })

  const deletePerson = useMutation({
    mutationFn: async (arg) => {
      const id = typeof arg === 'string' ? arg : arg?.id
      let photoPath = typeof arg === 'object' ? arg?.photoPath : null
      if (!photoPath) {
        const { data: existing } = await supabase
          .from('persons')
          .select('photo_path')
          .eq('id', id)
          .maybeSingle()
        photoPath = existing?.photo_path || null
      }
      const { error } = await supabase.from('persons').delete().eq('id', id)
      if (error) throw error
      if (photoPath) {
        removePersonPhoto(photoPath).catch(() => {})
      }
      return id
    },
    onSuccess: invalidate,
  })

  const mergeDuplicatePersons = useMutation({
    mutationFn: async ({ keepId, duplicateId }) => {
      const { data, error } = await supabase.rpc('merge_duplicate_persons', {
        p_keep_id: keepId,
        p_duplicate_id: duplicateId,
      })
      if (error) throw error
      return data
    },
    onSuccess: invalidate,
  })

  return {
    createPerson,
    createPersonWithLinks,
    updatePerson,
    deletePerson,
    mergeDuplicatePersons,
  }
}

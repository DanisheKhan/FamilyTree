import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { buildFamilyGraph } from '../../lib/relations/graph'

export const FAMILY_GRAPH_QUERY_KEY = ['family-graph']

const PERSON_PUBLIC_COLUMNS =
  'id, first_name, last_name, nickname, gender, birth_date, birth_precision, death_date, is_living, birth_place, current_city, occupation, photo_path, notes, created_at, updated_at'

const UNION_COLUMNS =
  'id, partner1_id, partner2_id, status, start_date, end_date, notes, created_at, updated_at'

const PARENT_CHILD_COLUMNS = 'child_id, parent_id, kind, created_at'

async function fetchAllRows(table, columns, orderBy) {
  const pageSize = 1000
  let from = 0
  const all = []

  while (true) {
    let query = supabase.from(table).select(columns).range(from, from + pageSize - 1)
    if (orderBy) {
      for (const item of orderBy) {
        query = query.order(item.column, { ascending: item.ascending ?? true })
      }
    }

    const { data, error } = await query
    if (error) throw error
    const rows = data || []
    all.push(...rows)
    if (rows.length < pageSize) break
    from += pageSize
  }

  return all
}

export async function fetchFamilyDataset() {
  const [persons, unions, parentChild, settingsRes] = await Promise.all([
    fetchAllRows('persons', PERSON_PUBLIC_COLUMNS, [
      { column: 'last_name', ascending: true },
      { column: 'first_name', ascending: true },
      { column: 'id', ascending: true },
    ]),
    fetchAllRows('unions', UNION_COLUMNS, [
      { column: 'start_date', ascending: true },
      { column: 'id', ascending: true },
    ]),
    fetchAllRows('parent_child', PARENT_CHILD_COLUMNS, [
      { column: 'child_id', ascending: true },
      { column: 'parent_id', ascending: true },
    ]),
    supabase
      .from('app_settings')
      .select('id, default_root_person_id, creator_person_id, updated_at')
      .eq('id', 1)
      .maybeSingle(),
  ])

  if (settingsRes.error) throw settingsRes.error

  return {
    persons,
    unions,
    parentChild,
    settings: settingsRes.data || { id: 1, default_root_person_id: null, creator_person_id: null },
  }
}

export function useFamilyData() {
  const query = useQuery({
    queryKey: FAMILY_GRAPH_QUERY_KEY,
    queryFn: fetchFamilyDataset,
    staleTime: 60 * 1000,
  })

  const graph = useMemo(() => {
    const data = query.data
    if (!data) return buildFamilyGraph([], [], [])
    return buildFamilyGraph(data.persons, data.unions, data.parentChild)
  }, [query.data])

  return {
    ...query,
    persons: query.data?.persons ?? [],
    unions: query.data?.unions ?? [],
    parentChild: query.data?.parentChild ?? [],
    settings: query.data?.settings ?? {
      id: 1,
      default_root_person_id: null,
      creator_person_id: null,
    },
    graph,
  }
}

export function useInvalidateFamilyData() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: FAMILY_GRAPH_QUERY_KEY })
}

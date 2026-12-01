import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Shield, Users } from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { EmptyState } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Chip } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, PageHeader } from '../../components/ui/Card'
import { Field, Select } from '../../components/ui/FormFields'
import { useToast } from '../../components/ui/useToast'
import { formatPrecisionDate } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { useSession } from '../auth/useSession'
import { useFamilyData, useInvalidateFamilyData } from '../people/useFamilyData'

export function MembersPage() {
  const { user, refreshProfile } = useSession()
  const { persons, graph, settings } = useFamilyData()
  const invalidateFamily = useInvalidateFamilyData()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const [selectedRootId, setSelectedRootId] = useState('')

  const profilesQuery = useQuery({
    queryKey: ['admin-profiles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, email, display_name, role, person_id, created_at')
        .order('created_at', { ascending: true })
      if (error) throw error
      return data || []
    },
  })

  const updateProfileMutation = useMutation({
    mutationFn: async ({ userId, values }) => {
      const { error } = await supabase
        .from('profiles')
        .update(values)
        .eq('user_id', userId)
      if (error) throw error
    },
    onSuccess: async (_data, vars) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-profiles'] })
      if (vars.userId === user?.id) {
        await refreshProfile()
      }
    },
  })

  const updateRootMutation = useMutation({
    mutationFn: async (rootPersonId) => {
      const { error } = await supabase
        .from('app_settings')
        .update({ default_root_person_id: rootPersonId || null })
        .eq('id', 1)
      if (error) throw error
    },
    onSuccess: invalidateFamily,
  })

  const profiles = profilesQuery.data || []
  const adminCount = profiles.filter((p) => p.role === 'admin').length
  const effectiveRoot = selectedRootId || settings?.default_root_person_id || ''

  const handleRoleChange = async (profileRow, nextRole) => {
    try {
      await updateProfileMutation.mutateAsync({
        userId: profileRow.user_id,
        values: { role: nextRole },
      })
      toast({
        title: 'Access updated',
        description: `${profileRow.email || profileRow.display_name} is now ${nextRole}.`,
      })
    } catch (err) {
      toast({ tone: 'error', title: 'Could not update role', description: err.message })
    }
  }

  const handlePersonLinkChange = async (profileRow, nextPersonId) => {
    try {
      await updateProfileMutation.mutateAsync({
        userId: profileRow.user_id,
        values: { person_id: nextPersonId || null },
      })
      toast({ title: 'Linked profile updated' })
    } catch (err) {
      toast({ tone: 'error', title: 'Could not link person', description: err.message })
    }
  }

  const handleSaveRoot = async () => {
    try {
      await updateRootMutation.mutateAsync(effectiveRoot)
      toast({ title: 'Default tree root saved' })
    } catch (err) {
      toast({ tone: 'error', title: 'Could not update default root', description: err.message })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="KHAN FAMILY - ADMIN"
        title="Members & Roles"
        subtitle="Control who can edit the family tree. Invite new accounts in Supabase Auth, then assign Editor or Admin access here."
        actions={
          <Chip>
            <span className="font-mono font-semibold">{profiles.length}</span>
            <span>Accounts</span>
          </Chip>
        }
      />

      {/* Default Root Ancestor Setting */}
      <Card className="p-6">
        <p className="eyebrow">TREE CONFIGURATION</p>
        <h2 className="mt-1 text-lg font-semibold text-text">Default Tree Root Ancestor</h2>
        <p className="mt-1 text-sm text-text-muted">
          This person appears at the top of the Descendants view when anyone opens the site.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 sm:max-w-md">
            <Field label="Default root person">
              <PersonPicker
                persons={persons}
                graph={graph}
                value={effectiveRoot}
                onChange={setSelectedRootId}
                placeholder="Select oldest ancestor..."
              />
            </Field>
          </div>
          <Button
            onClick={handleSaveRoot}
            disabled={updateRootMutation.isPending || !effectiveRoot}
          >
            {updateRootMutation.isPending ? 'Saving...' : 'Save Default Root'}
          </Button>
        </div>
      </Card>

      {/* Invited accounts list */}
      {profilesQuery.isLoading ? (
        <Card className="p-8 text-sm text-text-muted">Loading invited accounts...</Card>
      ) : profilesQuery.error ? (
        <EmptyState
          icon={Shield}
          title="Unable to load members"
          description={profilesQuery.error.message}
        />
      ) : profiles.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No invited accounts yet"
          description="Invite family members from Supabase Dashboard > Authentication > Users. They will appear here automatically."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-muted">
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                    User
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Role
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Linked Person
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Added
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {profiles.map((row) => {
                  const isSoleAdmin = row.role === 'admin' && adminCount <= 1
                  return (
                    <tr key={row.user_id}>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-text">
                            {row.display_name || row.email || 'Account'}
                          </span>
                          {row.user_id === user?.id ? (
                            <Badge tone="primary">You</Badge>
                          ) : null}
                        </div>
                        <div className="text-xs text-text-muted">{row.email || row.user_id}</div>
                      </td>

                      <td className="px-4 py-3.5">
                        <Select
                          aria-label={`Role for ${row.email || row.user_id}`}
                          value={row.role}
                          disabled={updateProfileMutation.isPending}
                          onChange={(e) => handleRoleChange(row, e.target.value)}
                          className="w-36"
                        >
                          <option value="viewer" disabled={isSoleAdmin}>
                            Viewer (read-only)
                          </option>
                          <option value="editor" disabled={isSoleAdmin}>
                            Editor
                          </option>
                          <option value="admin">Admin</option>
                        </Select>
                      </td>

                      <td className="min-w-[260px] px-4 py-3.5">
                        <PersonPicker
                          persons={persons}
                          graph={graph}
                          value={row.person_id || ''}
                          onChange={(nextId) => handlePersonLinkChange(row, nextId)}
                          placeholder="Optional: link to tree person..."
                        />
                      </td>

                      <td className="px-4 py-3.5 font-mono text-xs text-text-muted">
                        {formatPrecisionDate(row.created_at, 'day')}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

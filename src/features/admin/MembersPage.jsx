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
import { useLanguage } from '../i18n/useLanguage'
import { useFamilyData, useInvalidateFamilyData } from '../people/useFamilyData'

export function MembersPage() {
  const { user, refreshProfile } = useSession()
  const { isUrdu, t } = useLanguage()
  const { persons, graph, settings } = useFamilyData()
  const invalidateFamily = useInvalidateFamilyData()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const [selectedRootId, setSelectedRootId] = useState('')
  const [selectedCreatorId, setSelectedCreatorId] = useState(undefined)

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

  const updateCreatorMutation = useMutation({
    mutationFn: async (creatorPersonId) => {
      const { error } = await supabase
        .from('app_settings')
        .update({ creator_person_id: creatorPersonId || null })
        .eq('id', 1)
      if (error) throw error
    },
    onSuccess: invalidateFamily,
  })

  const profiles = profilesQuery.data || []
  const adminCount = profiles.filter((p) => p.role === 'admin').length
  const effectiveRoot = selectedRootId || settings?.default_root_person_id || ''
  const effectiveCreator =
    selectedCreatorId !== undefined ? selectedCreatorId : settings?.creator_person_id || ''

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

  const handleSaveCreator = async () => {
    try {
      await updateCreatorMutation.mutateAsync(effectiveCreator)
      toast({ title: t('creatorSaved') })
    } catch (err) {
      toast({ tone: 'error', title: 'Could not update creator highlight', description: err.message })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<span className={isUrdu ? 'font-urdu text-xs normal-case' : ''}>{t('adminEyebrow')}</span>}
        title={<span className={isUrdu ? 'font-urdu text-3xl' : ''}>{t('membersRoles')}</span>}
        subtitle={<span className={isUrdu ? 'font-urdu text-base' : ''}>{t('membersSubtitle')}</span>}
        actions={
          <Chip>
            <span className="font-mono font-semibold">{profiles.length}</span>
            <span className={isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}>{t('accountsCount')}</span>
          </Chip>
        }
      />

      {/* Default Root Ancestor Setting */}
      <Card className="p-4 sm:p-6">
        <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
          {t('treeConfig')}
        </p>
        <h2 className={`mt-1 text-lg font-semibold text-text ${isUrdu ? 'font-urdu text-xl' : ''}`}>
          {t('defaultRootTitle')}
        </h2>
        <p className={`mt-1 text-sm text-text-muted ${isUrdu ? 'font-urdu text-base' : ''}`}>
          {t('defaultRootDesc')}
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 sm:max-w-md">
            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('defaultRootLabel')}</span>}>
              <PersonPicker
                persons={persons}
                graph={graph}
                value={effectiveRoot}
                onChange={setSelectedRootId}
                placeholder={t('selectMember')}
              />
            </Field>
          </div>
          <Button
            onClick={handleSaveRoot}
            disabled={updateRootMutation.isPending || !effectiveRoot}
          >
            <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
              {updateRootMutation.isPending ? t('saving') : t('saveDefaultRoot')}
            </span>
          </Button>
        </div>

        <div className="mt-6 border-t border-border pt-6">
          <h3 className={`text-base font-semibold text-text ${isUrdu ? 'font-urdu text-lg' : ''}`}>
            {t('creatorTitle')}
          </h3>
          <p className={`mt-1 text-sm text-text-muted ${isUrdu ? 'font-urdu text-base' : ''}`}>
            {t('creatorDesc')}
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 sm:max-w-md">
              <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('creatorLabel')}</span>}>
                <PersonPicker
                  persons={persons}
                  graph={graph}
                  value={effectiveCreator}
                  onChange={setSelectedCreatorId}
                  placeholder={t('selectMember')}
                />
              </Field>
            </div>
            <Button
              onClick={handleSaveCreator}
              disabled={updateCreatorMutation.isPending}
            >
              <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                {updateCreatorMutation.isPending ? t('saving') : t('saveCreator')}
              </span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Invited accounts list */}
      {profilesQuery.isLoading ? (
        <Card className={`p-8 text-sm text-text-muted ${isUrdu ? 'font-urdu text-base' : ''}`}>
          {t('loadingAccounts')}
        </Card>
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
        <>
          {/* Mobile Account Cards */}
          <div className="space-y-3 md:hidden">
            {profiles.map((row) => {
              const isSoleAdmin = row.role === 'admin' && adminCount <= 1
              return (
                <Card key={`m-${row.user_id}`} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-text">
                          {row.display_name || row.email || 'Account'}
                        </span>
                        {row.user_id === user?.id ? <Badge tone="primary">You</Badge> : null}
                      </div>
                      <div className="truncate text-xs text-text-muted">
                        {row.email || row.user_id}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-text-muted">
                      {formatPrecisionDate(row.created_at, 'day')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Field label="Role">
                      <Select
                        aria-label={`Role for ${row.email || row.user_id} (mobile)`}
                        value={row.role}
                        disabled={updateProfileMutation.isPending}
                        onChange={(e) => handleRoleChange(row, e.target.value)}
                      >
                        <option value="viewer" disabled={isSoleAdmin}>
                          Viewer (read-only)
                        </option>
                        <option value="editor" disabled={isSoleAdmin}>
                          Editor
                        </option>
                        <option value="admin">Admin</option>
                      </Select>
                    </Field>
                    <Field label="Linked Person">
                      <PersonPicker
                        persons={persons}
                        graph={graph}
                        value={row.person_id || ''}
                        onChange={(nextId) => handlePersonLinkChange(row, nextId)}
                        placeholder="Optional: link to tree person..."
                      />
                    </Field>
                  </div>
                </Card>
              )
            })}
          </div>

          {/* Desktop Accounts Table */}
          <Card className="hidden overflow-hidden md:block">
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
        </>
      )}
    </div>
  )
}

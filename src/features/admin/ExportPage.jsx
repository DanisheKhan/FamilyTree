import { useState } from 'react'
import { Download, Info } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card, PageHeader, StatCard } from '../../components/ui/Card'
import { useToast } from '../../components/ui/useToast'
import { supabase } from '../../lib/supabase'
import { useFamilyData } from '../people/useFamilyData'

export function ExportPage() {
  const { persons, unions, parentChild } = useFamilyData()
  const { toast } = useToast()
  const [exporting, setExporting] = useState(false)

  const handleExportJson = async () => {
    setExporting(true)
    try {
      const [pRes, uRes, lRes, sRes] = await Promise.all([
        supabase
          .from('persons')
          .select(
            'id, first_name, last_name, nickname, gender, birth_date, birth_precision, death_date, is_living, birth_place, current_city, occupation, photo_path, notes, created_by, created_at, updated_at',
          )
          .order('created_at', { ascending: true }),
        supabase
          .from('unions')
          .select('id, partner1_id, partner2_id, status, start_date, end_date, notes, created_at, updated_at')
          .order('created_at', { ascending: true }),
        supabase
          .from('parent_child')
          .select('child_id, parent_id, kind, created_at')
          .order('created_at', { ascending: true }),
        supabase
          .from('app_settings')
          .select('id, default_root_person_id, updated_at')
          .eq('id', 1)
          .maybeSingle(),
      ])

      if (pRes.error) throw pRes.error
      if (uRes.error) throw uRes.error
      if (lRes.error) throw lRes.error
      if (sRes.error) throw sRes.error

      const payload = {
        schema_version: 1,
        exported_at: new Date().toISOString(),
        project: 'khan-family-tree',
        counts: {
          persons: pRes.data.length,
          unions: uRes.data.length,
          parent_child: lRes.data.length,
        },
        app_settings: sRes.data,
        persons: pRes.data,
        unions: uRes.data,
        parent_child: lRes.data,
      }

      const json = JSON.stringify(payload, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const dateStamp = new Date().toISOString().slice(0, 10)
      const link = document.createElement('a')
      link.href = url
      link.download = `khan-family-tree-backup-${dateStamp}.json`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast({
        title: 'Backup downloaded',
        description: `Exported ${pRes.data.length} people and ${uRes.data.length} marriages.`,
      })
    } catch (err) {
      toast({ tone: 'error', title: 'Export failed', description: err.message })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="KHAN FAMILY - ADMIN"
        title="Export Data"
        subtitle="Download a complete JSON snapshot of all family members, marriages, and parent-child links."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="PEOPLE" value={persons.length} caption="Records to export" />
        <StatCard label="MARRIAGES" value={unions.length} caption="Union records" />
        <StatCard label="PARENT LINKS" value={parentChild.length} caption="Lineage edges" />
      </div>

      <Card className="p-6 lg:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="eyebrow">BACKUP ARCHIVE</p>
            <h2 className="mt-1 text-lg font-semibold text-text">Download JSON Backup</h2>
            <p className="mt-1 max-w-xl text-sm text-text-muted">
              Save a monthly copy outside Supabase. Free-tier Supabase projects can pause after
              inactivity and do not include managed point-in-time backups.
            </p>
          </div>

          <Button onClick={handleExportJson} disabled={exporting} className="shrink-0">
            <Download className="h-4 w-4" />
            <span>{exporting ? 'Preparing JSON...' : 'Download JSON Backup'}</span>
          </Button>
        </div>

        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-border bg-surface-muted/70 px-4 py-3 text-xs text-text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            Export includes `persons`, `unions`, `parent_child`, and `app_settings`. Private login
            account emails from `profiles` are excluded from the family tree backup file.
          </span>
        </div>
      </Card>
    </div>
  )
}

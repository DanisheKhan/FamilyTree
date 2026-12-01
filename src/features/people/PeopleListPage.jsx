import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Search, Users } from 'lucide-react'
import { Avatar, EmptyState } from '../../components/ui/Avatar'
import { Badge, Chip } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/Card'
import { Input, Select } from '../../components/ui/FormFields'
import { Table } from '../../components/ui/Table'
import { formatPrecisionDate, getFullName } from '../../lib/format'
import { useSession } from '../auth/useSession'
import { useFamilyData } from './useFamilyData'

const PAGE_SIZE = 25

export function PeopleListPage() {
  const navigate = useNavigate()
  const { canEdit } = useSession()
  const { persons, graph, isLoading, error } = useFamilyData()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [genderFilter, setGenderFilter] = useState('all')
  const [page, setPage] = useState(1)

  const livingCount = useMemo(
    () => persons.filter((person) => person.is_living).length,
    [persons],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return persons.filter((person) => {
      if (statusFilter === 'living' && !person.is_living) return false
      if (statusFilter === 'deceased' && person.is_living) return false
      if (genderFilter !== 'all' && person.gender !== genderFilter) return false
      if (!q) return true
      const full = getFullName(person).toLowerCase()
      const nick = (person.nickname || '').toLowerCase()
      const city = (person.current_city || '').toLowerCase()
      const place = (person.birth_place || '').toLowerCase()
      return full.includes(q) || nick.includes(q) || city.includes(q) || place.includes(q)
    })
  }, [persons, search, statusFilter, genderFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, currentPage])

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (person) => (
        <div className="flex items-center gap-3">
          <Avatar person={person} size="sm" />
          <div className="min-w-0">
            <div className="font-medium text-text">{getFullName(person)}</div>
            {person.nickname ? (
              <div className="text-xs text-text-muted">&ldquo;{person.nickname}&rdquo;</div>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      key: 'gender',
      header: 'Gender',
      render: (person) => (
        <span className="capitalize text-text-muted">{person.gender}</span>
      ),
    },
    {
      key: 'born',
      header: 'Born',
      render: (person) => (
        <span className="font-mono text-xs text-text">
          {person.birth_date
            ? formatPrecisionDate(person.birth_date, person.birth_precision)
            : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (person) => (
        <Badge tone={person.is_living ? 'living' : 'deceased'}>
          {person.is_living ? 'Living' : 'Deceased'}
        </Badge>
      ),
    },
    {
      key: 'city',
      header: 'City',
      render: (person) => (
        <span className="text-text-muted">
          {person.current_city || person.birth_place || '—'}
        </span>
      ),
    },
    {
      key: 'spouses',
      header: 'Spouse(s)',
      render: (person) => {
        const spouses = graph.spousesOf.get(person.id) || []
        if (spouses.length === 0) return <span className="text-text-muted">—</span>
        return (
          <span className="text-sm text-text">
            {spouses.map((s) => getFullName(s.person)).join(', ')}
          </span>
        )
      },
    },
  ]

  if (error) {
    return (
      <EmptyState
        icon={Users}
        title="Unable to load people"
        description={error.message || 'Check your connection and refresh the page.'}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="KHAN FAMILY - DIRECTORY"
        title="People"
        subtitle="Browse, search, and filter everyone recorded in the Khan family tree."
        actions={
          <>
            <Chip>
              <span className="font-mono font-semibold">{persons.length}</span>
              <span>Members</span>
            </Chip>
            <Chip>
              <span className="font-mono font-semibold text-accent">{livingCount}</span>
              <span>Living</span>
            </Chip>
            {canEdit ? (
              <Link to="/people/new">
                <Button>
                  <Plus className="h-4 w-4" />
                  <span>Add Person</span>
                </Button>
              </Link>
            ) : null}
          </>
        }
      />

      {/* Search and filters */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Filter by name, nickname, or city..."
            className="pl-10"
          />
        </div>
        <div className="md:col-span-3">
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">All statuses</option>
            <option value="living">Living only</option>
            <option value="deceased">Deceased only</option>
          </Select>
        </div>
        <div className="md:col-span-3">
          <Select
            aria-label="Filter by gender"
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">All genders</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-sm text-text-muted">
          Loading family directory...
        </div>
      ) : (
        <>
          <Table
            columns={columns}
            rows={pageRows}
            getRowKey={(row) => row.id}
            onRowClick={(person) => navigate(`/people/${person.id}`)}
            emptyState={
              <EmptyState
                icon={Users}
                title="No matching people"
                description="Try clearing your search term or status filter."
              />
            }
          />

          {filtered.length > PAGE_SIZE ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm">
              <span className="text-text-muted">
                Showing{' '}
                <span className="font-mono font-medium text-text">
                  {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filtered.length)}
                </span>{' '}
                of <span className="font-mono font-medium text-text">{filtered.length}</span>
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </Button>
                <span className="px-2 font-mono text-xs text-text-muted">
                  Page {currentPage} / {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Users,
} from 'lucide-react'
import { Avatar, EmptyState } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, PageHeader } from '../../components/ui/Card'
import { Input, Select } from '../../components/ui/FormFields'
import { Table } from '../../components/ui/Table'
import { formatLifespan, formatPrecisionDate, getFullName } from '../../lib/format'
import { useSession } from '../auth/useSession'
import { useLanguage } from '../i18n/useLanguage'
import { useTreeView } from '../tree/treeSidebarContext'
import { useFamilyData } from './useFamilyData'

const PAGE_SIZE = 25

export function PeopleListPage() {
  const navigate = useNavigate()
  const { canEdit } = useSession()
  const { isUrdu, t } = useLanguage()
  const { persons, graph, isLoading, error } = useFamilyData()
  const { generationByPersonId } = useTreeView()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [genderFilter, setGenderFilter] = useState('all')
  const [generationFilter, setGenerationFilter] = useState('all')
  const [cityFilter, setCityFilter] = useState('all')
  const [sortBy, setSortBy] = useState('name')
  const [viewLayout, setViewLayout] = useState('table')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [page, setPage] = useState(1)

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (genderFilter !== 'all' ? 1 : 0) +
    (generationFilter !== 'all' ? 1 : 0) +
    (cityFilter !== 'all' ? 1 : 0)

  const availableGenerations = useMemo(() => {
    const gens = new Set(generationByPersonId.values())
    return [...gens].sort((a, b) => a - b)
  }, [generationByPersonId])

  const availableCities = useMemo(() => {
    const citySet = new Set()
    for (const p of persons) {
      const c = (p.current_city || p.birth_place || '').trim()
      if (c) citySet.add(c)
    }
    return [...citySet].sort((a, b) => a.localeCompare(b))
  }, [persons])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = persons.filter((person) => {
      if (statusFilter === 'living' && !person.is_living) return false
      if (statusFilter === 'deceased' && person.is_living) return false
      if (genderFilter !== 'all' && person.gender !== genderFilter) return false

      const gen = generationByPersonId.get(person.id)
      if (generationFilter !== 'all' && String(gen || '') !== generationFilter) return false

      const cityVal = (person.current_city || person.birth_place || '').trim()
      if (cityFilter !== 'all' && cityVal !== cityFilter) return false

      if (!q) return true
      const full = getFullName(person).toLowerCase()
      const nick = (person.nickname || '').toLowerCase()
      const occ = (person.occupation || '').toLowerCase()
      const city = (person.current_city || '').toLowerCase()
      const place = (person.birth_place || '').toLowerCase()
      return full.includes(q) || nick.includes(q) || occ.includes(q) || city.includes(q) || place.includes(q)
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'birth_asc') {
        return (a.birth_date || '9999-12-31').localeCompare(b.birth_date || '9999-12-31')
      }
      if (sortBy === 'birth_desc') {
        return (b.birth_date || '0000-01-01').localeCompare(a.birth_date || '0000-01-01')
      }
      if (sortBy === 'generation') {
        const ga = generationByPersonId.get(a.id) ?? 99
        const gb = generationByPersonId.get(b.id) ?? 99
        if (ga !== gb) return ga - gb
      }
      return getFullName(a).localeCompare(getFullName(b))
    })
  }, [persons, search, statusFilter, genderFilter, generationFilter, cityFilter, sortBy, generationByPersonId])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, currentPage])

  const columns = [
    {
      key: 'name',
      header: t('colName'),
      render: (person) => {
        const gen = generationByPersonId.get(person.id)
        return (
          <div className="flex items-center gap-3">
            <Avatar person={person} size="sm" showStatusDot previewOnClick />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-text">{getFullName(person)}</span>
                {gen ? (
                  <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-muted">
                    G{gen}
                  </span>
                ) : null}
              </div>
              {person.nickname || person.occupation ? (
                <div className="truncate text-xs text-text-muted">
                  {person.nickname ? `"${person.nickname}"` : ''}
                  {person.nickname && person.occupation ? ' · ' : ''}
                  {person.occupation || ''}
                </div>
              ) : null}
            </div>
          </div>
        )
      },
    },
    {
      key: 'born',
      header: t('colBorn'),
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
      header: t('colStatus'),
      render: (person) => (
        <Badge tone={person.is_living ? 'living' : 'deceased'} className={isUrdu ? 'font-urdu text-xs' : ''}>
          {person.is_living ? t('living') : t('deceased')}
        </Badge>
      ),
    },
    {
      key: 'city',
      header: t('colCity'),
      render: (person) => (
        <span className="text-text-muted">
          {person.current_city || person.birth_place || '—'}
        </span>
      ),
    },
    {
      key: 'spouses',
      header: t('colSpouses'),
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
    {
      key: 'actions',
      header: t('colActions'),
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (person) => (
        <div
          className="inline-flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Link
            to={`/?focus=${person.id}`}
            title={`Focus ${getFullName(person)} on tree`}
            aria-label={`Focus ${getFullName(person)} on tree`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </Link>
          {canEdit ? (
            <Link
              to={`/people/${person.id}/edit`}
              title={`Edit ${getFullName(person)}`}
              aria-label={`Edit ${getFullName(person)}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      ),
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
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${t('brandName')} · ${t('peopleDirectory')}`}
        title={<span className={isUrdu ? 'font-urdu text-4xl' : ''}>{t('people')}</span>}
        subtitle={<span className={isUrdu ? 'font-urdu text-base' : ''}>{t('peopleSubtitle')}</span>}
        actions={
          canEdit ? (
            <Link to="/people/new">
              <Button>
                <Plus className="h-4 w-4" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {t('addPerson')}
                </span>
              </Button>
            </Link>
          ) : null
        }
      />

      {/* Faceted Filters & Sort Toolbar */}
      <Card className="p-3 sm:p-3.5">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="flex items-center gap-2 md:col-span-4">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                type="search"
                size="sm"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder={t('filterDirectoryPlaceholder')}
                dir={isUrdu ? 'rtl' : 'ltr'}
                className={`pl-9 ${isUrdu ? 'font-urdu' : ''}`}
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors md:hidden ${
                mobileFiltersOpen || activeFilterCount > 0
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border bg-surface text-text'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 ? (
                <span className="rounded-full bg-primary px-1.5 py-0.5 font-mono text-[10px] leading-none font-semibold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
          </div>

          <div className={mobileFiltersOpen ? 'md:col-span-2' : 'hidden md:col-span-2 md:block'}>
            <Select
              size="sm"
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="all">{t('allStatuses')}</option>
              <option value="living">{t('livingOnly')}</option>
              <option value="deceased">{t('deceasedOnly')}</option>
            </Select>
          </div>

          <div className={mobileFiltersOpen ? 'md:col-span-2' : 'hidden md:col-span-2 md:block'}>
            <Select
              size="sm"
              aria-label="Filter by gender"
              value={genderFilter}
              onChange={(e) => {
                setGenderFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="all">{t('allGenders')}</option>
              <option value="male">{t('male')}</option>
              <option value="female">{t('female')}</option>
            </Select>
          </div>

          <div className={mobileFiltersOpen ? 'md:col-span-2' : 'hidden md:col-span-2 md:block'}>
            <Select
              size="sm"
              aria-label="Filter by generation"
              value={generationFilter}
              onChange={(e) => {
                setGenerationFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="all">{t('allGenerations')}</option>
              {availableGenerations.map((g) => (
                <option key={g} value={String(g)}>
                  {t('generationN', { count: g })}
                </option>
              ))}
            </Select>
          </div>

          <div className={mobileFiltersOpen ? 'md:col-span-2' : 'hidden md:col-span-2 md:block'}>
            <Select
              size="sm"
              aria-label="Filter by city"
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="all">{t('allCities')}</option>
              {availableCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-text-muted">
          <span className={isUrdu ? 'font-urdu text-sm' : ''}>
            {t('showingMembersCount', { shown: filtered.length, total: persons.length })}
          </span>

          <div className="flex items-center gap-2">
            <Select
              size="sm"
              fullWidth={false}
              aria-label="Sort members"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-8 text-xs"
            >
              <option value="name">{t('sortName')}</option>
              <option value="generation">{t('sortGeneration')}</option>
              <option value="birth_asc">{t('sortBirthAsc')}</option>
              <option value="birth_desc">{t('sortBirthDesc')}</option>
            </Select>

            <div className="hidden h-8 items-center rounded-xl border border-border bg-surface-muted/70 p-0.5 md:inline-flex">
              <button
                type="button"
                onClick={() => setViewLayout('table')}
                aria-label="Table view"
                className={`inline-flex h-full w-7 cursor-pointer items-center justify-center rounded-lg ${
                  viewLayout === 'table' ? 'bg-surface text-text shadow-xs' : 'text-text-muted'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('cards')}
                aria-label="Card grid view"
                className={`inline-flex h-full w-7 cursor-pointer items-center justify-center rounded-lg ${
                  viewLayout === 'cards' ? 'bg-surface text-text shadow-xs' : 'text-text-muted'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-sm text-text-muted">
          Loading family directory...
        </div>
      ) : (
        <>
          {/* Table view (desktop when viewLayout === 'table') */}
          <div className={viewLayout === 'table' ? 'hidden md:block' : 'hidden'}>
            <Table
              columns={columns}
              rows={pageRows}
              getRowKey={(row) => row.id}
              onRowClick={(person) => navigate(`/people/${person.id}`)}
              emptyState={
                <EmptyState
                  icon={Users}
                  title="No matching people"
                  description="Try clearing your search term or active filters."
                />
              }
            />
          </div>

          {/* Responsive Card Grid (always shown on mobile, or on desktop when viewLayout === 'cards') */}
          <div className={viewLayout === 'cards' ? 'block' : 'block md:hidden'}>
            {pageRows.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No matching people"
                description="Try clearing your search term or active filters."
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {pageRows.map((person) => {
                  const gen = generationByPersonId.get(person.id)
                  const spouses = graph.spousesOf.get(person.id) || []
                  return (
                    <Card
                      key={person.id}
                      className="flex flex-col justify-between p-4 transition-colors hover:border-primary/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/people/${person.id}`}
                          className="flex min-w-0 flex-1 items-center gap-3"
                        >
                          <Avatar person={person} size="md" showStatusDot previewOnClick />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-semibold text-text">
                                {getFullName(person)}
                              </span>
                              {gen ? (
                                <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-muted">
                                  G{gen}
                                </span>
                              ) : null}
                            </div>
                            <div className="truncate font-mono text-xs text-text-muted">
                              {formatLifespan(person)}
                            </div>
                          </div>
                        </Link>
                        <Badge tone={person.is_living ? 'living' : 'deceased'} className={isUrdu ? 'font-urdu text-xs' : ''}>
                          {person.is_living ? t('living') : t('deceased')}
                        </Badge>
                      </div>

                      <div className="mt-3 space-y-1 text-xs text-text-muted">
                        {(person.current_city || person.birth_place || person.occupation) ? (
                          <div className="truncate">
                            {[person.occupation, person.current_city || person.birth_place]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        ) : null}
                        {spouses.length > 0 ? (
                          <div className={`truncate ${isUrdu ? 'font-urdu text-xs' : ''}`}>
                            {t('spousePrefix')} {spouses.map((s) => getFullName(s.person)).join(', ')}
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5">
                        <Link
                          to={`/people/${person.id}`}
                          className={`text-xs font-medium text-primary hover:underline ${isUrdu ? 'font-urdu text-sm leading-none' : ''}`}
                        >
                          {t('viewProfile')} &rarr;
                        </Link>
                        <div className="flex items-center gap-1.5">
                          <Link
                            to={`/?focus=${person.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] font-medium text-text hover:bg-surface-muted"
                          >
                            <Crosshair className="h-3 w-3" />
                            <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                              {t('treeBtn')}
                            </span>
                          </Link>
                          {canEdit ? (
                            <Link
                              to={`/people/${person.id}/edit`}
                              className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] font-medium text-text hover:bg-surface-muted"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit</span>
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </div>

          {filtered.length > PAGE_SIZE ? (
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm sm:justify-between">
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

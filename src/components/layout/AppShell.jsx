import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  BookOpen,
  ChevronDown,
  Crosshair,
  Download,
  ExternalLink,
  GitFork,
  LogIn,
  LogOut,
  Menu,
  Search,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useSession } from '../../features/auth/useSession'
import { useFamilyData } from '../../features/people/useFamilyData'
import { RelationFinderModal } from '../../features/tree/RelationFinderModal'
import { RelationGuideModal } from '../../features/tree/RelationGuideSection'
import { useTreeView } from '../../features/tree/treeSidebarContext'
import { formatLifespan, getFullName, getInitials } from '../../lib/format'
import { Avatar } from '../ui/Avatar'
import { Badge } from '../ui/Badge'

function TopNavTab({ to, icon: Icon, label, end = false, onClick }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        `inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all ${
          isActive
            ? 'border border-border bg-surface font-semibold text-text shadow-xs'
            : 'border border-transparent text-text-muted hover:text-text'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-primary' : ''}`} />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  )
}

export function AppShell() {
  const { user, profile, role, canEdit, isAdmin, signOut } = useSession()
  const { persons, graph } = useFamilyData()
  const {
    unions,
    livingCount,
    marriedCouplesCount,
    generationsCount,
    citiesCount,
    generationByPersonId,
    guideOpen,
    openGuide,
    closeGuide,
    relationFinderState,
    openRelationFinder,
    closeRelationFinder,
    handleJumpSearch,
  } = useTreeView()

  const navigate = useNavigate()
  const location = useLocation()
  const isTreePage = location.pathname === '/'

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeResultIndex, setActiveResultIndex] = useState(0)
  const [adminMenuOpen, setAdminMenuOpen] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const searchInputRef = useRef(null)
  const searchBoxRef = useRef(null)
  const adminMenuRef = useRef(null)
  const statsRef = useRef(null)
  const userMenuRef = useRef(null)

  useEffect(() => {
    const handleOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchOpen(false)
      }
      if (adminMenuRef.current && !adminMenuRef.current.contains(e.target)) {
        setAdminMenuOpen(false)
      }
      if (statsRef.current && !statsRef.current.contains(e.target)) {
        setStatsOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  // Global keyboard shortcut: "/" or Ctrl/Cmd+K focuses search
  useEffect(() => {
    const handleGlobalKey = (e) => {
      const tag = e.target?.tagName?.toLowerCase()
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
        setSearchOpen(true)
      } else if (!isTyping && e.key === '/') {
        e.preventDefault()
        searchInputRef.current?.focus()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [])

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return persons
      .filter((person) => {
        const full = getFullName(person).toLowerCase()
        const nick = (person.nickname || '').toLowerCase()
        const city = (person.current_city || '').toLowerCase()
        const birthPlace = (person.birth_place || '').toLowerCase()
        return full.includes(q) || nick.includes(q) || city.includes(q) || birthPlace.includes(q)
      })
      .slice(0, 8)
  }, [persons, searchQuery])

  const safeActiveIndex = searchResults.length > 0 ? Math.min(activeResultIndex, searchResults.length - 1) : 0

  const handleSelectPerson = (personId) => {
    setSearchQuery('')
    setSearchOpen(false)
    setActiveResultIndex(0)
    if (isTreePage) {
      handleJumpSearch(personId)
    } else {
      navigate(`/people/${personId}`)
    }
  }

  const handleOpenProfile = (e, personId) => {
    e.stopPropagation()
    setSearchQuery('')
    setSearchOpen(false)
    navigate(`/people/${personId}`)
  }

  const handleLocateInTree = (e, personId) => {
    e.stopPropagation()
    setSearchQuery('')
    setSearchOpen(false)
    if (isTreePage) {
      handleJumpSearch(personId)
    } else {
      navigate(`/?focus=${personId}`)
    }
  }

  const handleSignOut = async () => {
    setUserMenuOpen(false)
    await signOut()
    navigate('/')
  }

  const initials = getInitials(profile?.display_name || user?.email || 'KF')
  const deceasedCount = Math.max(0, persons.length - livingCount)
  const roleLabel =
    role === 'admin' ? 'Admin' : role === 'editor' ? 'Editor' : role === 'viewer' ? 'Viewer' : 'Guest'

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text lg:h-screen lg:overflow-hidden">
      {/* Unified 56px Top Navigation Bar */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2.5 border-b border-border bg-surface px-3 lg:static lg:px-5">
        {/* Left: Brand + Primary Segmented Tabs */}
        <div className="flex min-w-0 items-center gap-2.5 lg:gap-4">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-text hover:bg-surface-muted lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link to="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-bold tracking-tight text-white shadow-xs">
              KF
            </div>
            <div className="hidden min-w-0 leading-tight sm:block">
              <div className="truncate text-sm font-semibold text-text">Khan Family</div>
              <div className="eyebrow text-[9.5px]">FAMILY ARCHIVE</div>
            </div>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-xl border border-border/80 bg-surface-muted/75 p-0.5 lg:flex"
          >
            <TopNavTab to="/" icon={GitFork} label="Family Tree" end />
            <TopNavTab to="/people" icon={Users} label="People" />
          </nav>

          {canEdit ? (
            <Link
              to="/people/new"
              className="hidden h-8 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-medium text-white transition-colors hover:bg-primary-hover xl:inline-flex"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add Person</span>
            </Link>
          ) : null}
        </div>

        {/* Center: Unified Global Search */}
        <div ref={searchBoxRef} className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setActiveResultIndex(0)
              setSearchOpen(true)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearchOpen(false)
                searchInputRef.current?.blur()
              } else if (e.key === 'ArrowDown' && searchResults.length > 0) {
                e.preventDefault()
                setActiveResultIndex((idx) => (idx + 1) % searchResults.length)
              } else if (e.key === 'ArrowUp' && searchResults.length > 0) {
                e.preventDefault()
                setActiveResultIndex((idx) => (idx - 1 + searchResults.length) % searchResults.length)
              } else if (e.key === 'Enter' && searchResults.length > 0) {
                e.preventDefault()
                handleSelectPerson(searchResults[safeActiveIndex].id)
              }
            }}
            placeholder={
              isTreePage
                ? 'Search member to locate on tree...'
                : 'Search member by name, nickname, or city...'
            }
            aria-label="Search family members"
            className="h-9 w-full rounded-xl border border-border bg-surface-muted/60 py-1.5 pr-12 pl-9 text-sm text-text placeholder:text-text-muted/75 focus:border-primary focus:bg-surface focus:outline-none"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-text-muted sm:inline-block">
            /
          </kbd>

          {searchOpen && searchQuery.trim() ? (
            <div className="absolute right-0 left-0 z-40 mt-1.5 overflow-hidden rounded-2xl border border-border bg-surface shadow-lg">
              {searchResults.length === 0 ? (
                <div className="px-4 py-3 text-sm text-text-muted">
                  No matching family member found.
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {searchResults.map((person, index) => {
                    const gen = generationByPersonId.get(person.id)
                    const isActive = index === safeActiveIndex
                    return (
                      <li key={person.id}>
                        <div
                          role="button"
                          tabIndex={0}
                          onMouseEnter={() => setActiveResultIndex(index)}
                          onClick={() => handleSelectPerson(person.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              handleSelectPerson(person.id)
                            }
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-left transition-colors ${
                            isActive ? 'bg-surface-muted' : 'hover:bg-surface-muted/70'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Avatar person={person} size="sm" showStatusDot />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-medium text-text">
                                  {getFullName(person)}
                                </span>
                                {gen ? (
                                  <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-muted">
                                    G{gen}
                                  </span>
                                ) : null}
                              </div>
                              <div className="truncate text-xs text-text-muted">
                                {person.nickname ? `"${person.nickname}" · ` : ''}
                                {person.current_city || person.birth_place || 'Khan Family'}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="hidden font-mono text-xs text-text-muted sm:inline">
                              {formatLifespan(person)}
                            </span>
                            {isTreePage ? (
                              <button
                                type="button"
                                onClick={(e) => handleOpenProfile(e, person.id)}
                                title="Open full profile"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-text-muted hover:text-primary"
                              >
                                <ExternalLink className="h-3 w-3" />
                                <span className="hidden sm:inline">Profile</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleLocateInTree(e, person.id)}
                                title="Locate in tree"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-text-muted hover:text-primary"
                              >
                                <Crosshair className="h-3 w-3" />
                                <span className="hidden sm:inline">Tree</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        {/* Right: Guide, Compare Relation, Archive Overview Popover, Admin Menu, Auth */}
        <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
          <button
            type="button"
            onClick={openGuide}
            title="Lines and relations visual guide"
            className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted md:inline-flex"
          >
            <BookOpen className="h-3.5 w-3.5 text-primary" />
            <span className="hidden xl:inline">Guide</span>
          </button>

          <button
            type="button"
            onClick={() => openRelationFinder()}
            title="Compare relationship between two members"
            className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted md:inline-flex"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-primary" />
            <span className="hidden xl:inline">Compare</span>
          </button>

          {/* Archive Overview Pill + Popover */}
          <div ref={statsRef} className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setStatsOpen((prev) => !prev)}
              className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface-muted/60 px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
            >
              <span className="font-mono font-semibold text-primary">{persons.length}</span>
              <span className="text-text-muted">Members</span>
              <span className="text-border">·</span>
              <span className="font-mono font-semibold text-primary">{generationsCount}</span>
              <span className="text-text-muted">Gens</span>
              <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
            </button>

            {statsOpen ? (
              <div className="absolute top-full right-0 z-40 mt-2 w-80 rounded-2xl border border-border bg-surface p-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <p className="eyebrow">ARCHIVE OVERVIEW</p>
                  <Badge tone="neutral">{roleLabel}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-border bg-surface-muted/45 p-3">
                    <div className="font-mono text-base font-semibold text-accent">{livingCount}</div>
                    <div className="mt-0.5 text-text-muted">Living members</div>
                  </div>
                  <div className="rounded-xl border border-border bg-surface-muted/45 p-3">
                    <div className="font-mono text-base font-semibold text-text-muted">
                      {deceasedCount}
                    </div>
                    <div className="mt-0.5 text-text-muted">Deceased</div>
                  </div>
                  <div className="rounded-xl border border-border bg-surface-muted/45 p-3">
                    <div className="font-mono text-base font-semibold text-text">
                      {marriedCouplesCount}
                    </div>
                    <div className="mt-0.5 text-text-muted">
                      Active couples ({unions.length})
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-surface-muted/45 p-3">
                    <div className="font-mono text-base font-semibold text-text">{citiesCount}</div>
                    <div className="mt-0.5 text-text-muted">Cities represented</div>
                  </div>
                </div>
                <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-border pt-3">
                  <Link
                    to="/people"
                    onClick={() => setStatsOpen(false)}
                    className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-xl border border-border bg-surface px-3 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
                  >
                    Directory
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setStatsOpen(false)
                      openRelationFinder()
                    }}
                    className="inline-flex h-9 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-primary px-3 text-xs font-medium text-white transition-colors hover:bg-primary-hover"
                  >
                    Relation Finder
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* Admin Menu */}
          {isAdmin ? (
            <div ref={adminMenuRef} className="relative hidden lg:block">
              <button
                type="button"
                aria-label="Admin menu"
                onClick={() => setAdminMenuOpen((prev) => !prev)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
              >
                <Shield className="h-3.5 w-3.5 text-primary" />
                <span>Admin</span>
                <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
              </button>

              {adminMenuOpen ? (
                <div className="absolute top-full right-0 z-40 mt-2 w-52 rounded-2xl border border-border bg-surface p-1.5 shadow-lg">
                  <Link
                    to="/admin/members"
                    onClick={() => setAdminMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-text hover:bg-surface-muted"
                  >
                    <Shield className="h-3.5 w-3.5 text-primary" />
                    <span>Members &amp; Roles</span>
                  </Link>
                  <Link
                    to="/admin/export"
                    onClick={() => setAdminMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-text hover:bg-surface-muted"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    <span>Export Data</span>
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* User Account / Sign In */}
          <div ref={userMenuRef} className="relative flex items-center">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-2 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary font-mono text-[11px] font-semibold text-white">
                    {initials}
                  </span>
                  <span className="hidden max-w-[96px] truncate xl:inline">
                    {profile?.display_name || user.email}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
                </button>

                {userMenuOpen ? (
                  <div className="absolute top-full right-0 z-40 mt-2 w-60 rounded-2xl border border-border bg-surface p-2 shadow-lg">
                    <div className="border-b border-border px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-text">
                          {profile?.display_name || user.email}
                        </span>
                        <Badge tone={role === 'admin' ? 'primary' : role === 'editor' ? 'living' : 'neutral'}>
                          {roleLabel}
                        </Badge>
                      </div>
                      <div className="truncate text-xs text-text-muted">{user.email}</div>
                    </div>
                    {profile?.person_id ? (
                      <Link
                        to={`/people/${profile.person_id}`}
                        onClick={() => setUserMenuOpen(false)}
                        className="mt-1 flex w-full items-center rounded-xl px-3 py-2 text-sm text-text hover:bg-surface-muted"
                      >
                        My Profile
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-danger hover:bg-surface-muted"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign out</span>
                    </button>
                  </div>
                ) : null}
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
              >
                <LogIn className="h-3.5 w-3.5 text-primary" />
                <span>Sign in</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-text/30 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-surface p-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-xs font-bold text-white">
                  KF
                </div>
                <div>
                  <div className="text-sm font-semibold text-text">Khan Family</div>
                  <div className="eyebrow text-[9.5px]">FAMILY ARCHIVE</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-1.5">
              <TopNavTab
                to="/"
                icon={GitFork}
                label="Family Tree"
                end
                onClick={() => setMobileMenuOpen(false)}
              />
              <TopNavTab
                to="/people"
                icon={Users}
                label="People Directory"
                onClick={() => setMobileMenuOpen(false)}
              />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  openGuide()
                }}
                className="flex h-9 w-full items-center gap-2 rounded-xl px-3 text-xs font-medium text-text hover:bg-surface-muted"
              >
                <BookOpen className="h-3.5 w-3.5 text-primary" />
                <span>Lines &amp; Relations Guide</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  openRelationFinder()
                }}
                className="flex h-9 w-full items-center gap-2 rounded-xl px-3 text-xs font-medium text-text hover:bg-surface-muted"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-primary" />
                <span>Compare Relationship</span>
              </button>
              {canEdit ? (
                <Link
                  to="/people/new"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-9 w-full items-center gap-2 rounded-xl bg-primary px-3 text-xs font-medium text-white"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Add Person</span>
                </Link>
              ) : null}
            </div>

            {isAdmin ? (
              <div className="mt-5 border-t border-border pt-4">
                <p className="eyebrow px-2 pb-1.5">ADMIN</p>
                <div className="space-y-1">
                  <Link
                    to="/admin/members"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-text hover:bg-surface-muted"
                  >
                    <Shield className="h-3.5 w-3.5 text-primary" />
                    <span>Members &amp; Roles</span>
                  </Link>
                  <Link
                    to="/admin/export"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-text hover:bg-surface-muted"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    <span>Export Data</span>
                  </Link>
                </div>
              </div>
            ) : null}

            <div className="mt-auto rounded-xl border border-border bg-surface-muted/40 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-text">
                  {persons.length} Members · {generationsCount} Gens
                </span>
                <Badge tone="neutral">{roleLabel}</Badge>
              </div>
              <div className="mt-1 text-text-muted">
                {livingCount} living · {deceasedCount} deceased · {marriedCouplesCount} couples
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Full-Width Main Workspace */}
      <main
        className={
          isTreePage
            ? 'relative isolate flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-bg'
            : 'min-h-0 w-full flex-1 overflow-y-auto px-4 py-6 lg:px-8'
        }
        style={isTreePage ? undefined : { scrollbarGutter: 'stable' }}
      >
        <div className={isTreePage ? 'flex min-h-0 flex-1 flex-col' : 'mx-auto w-full max-w-7xl'}>
          <Outlet />
        </div>
      </main>

      <RelationFinderModal
        open={relationFinderState.open}
        onClose={closeRelationFinder}
        persons={persons}
        graph={graph}
        initialPersonAId={relationFinderState.personAId}
        initialPersonBId={relationFinderState.personBId}
        onFocusPerson={(pid) => {
          if (isTreePage) {
            handleJumpSearch(pid)
          } else {
            navigate(`/?focus=${pid}`)
          }
        }}
      />
      <RelationGuideModal open={guideOpen} onClose={closeGuide} />
    </div>
  )
}

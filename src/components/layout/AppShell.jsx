import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronDown,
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
import { TreeSidebarPanel } from '../../features/tree/TreeSidebarPanel'
import { useTreeView } from '../../features/tree/treeSidebarContext'
import { formatLifespan, getFullName, getInitials } from '../../lib/format'
import { Avatar } from '../ui/Avatar'
import { Badge } from '../ui/Badge'

function SegmentedNavTab({ to, icon: Icon, label, end = false, onNavigate }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs transition-all ${
          isActive
            ? 'border border-border bg-surface font-semibold text-text shadow-xs'
            : 'border border-transparent font-medium text-text-muted hover:text-text'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-primary' : ''}`} />
          <span className="truncate">{label}</span>
        </>
      )}
    </NavLink>
  )
}

function CompactNavRow({ to, icon: Icon, label, onNavigate, centered = false }) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex h-8 items-center ${centered ? 'justify-center' : ''} gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors ${
          isActive
            ? 'border-primary/30 bg-surface-muted text-primary'
            : 'border-border bg-surface text-text hover:bg-surface-muted/70'
        }`
      }
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </NavLink>
  )
}

function SidebarContent({
  canEdit,
  isAdmin,
  user,
  profile,
  role,
  isTreePage,
  onNavigate,
}) {
  const displayName =
    profile?.display_name || user?.email || (user ? 'Family Member' : 'Public Guest')

  const roleLabel =
    role === 'admin'
      ? 'Admin'
      : role === 'editor'
        ? 'Editor'
        : role === 'viewer'
          ? 'Viewer'
          : 'Read-only'

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Brand Bar */}
      <div className="flex h-14 shrink-0 items-center border-b border-border px-4">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-bold tracking-tight text-white">
            KF
          </div>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-semibold text-text">Khan Family</div>
            <div className="eyebrow text-[10px]">FAMILY ARCHIVE</div>
          </div>
        </Link>
      </div>

      {/* Redesigned Compact Nav Bar */}
      <nav aria-label="Primary navigation" className="shrink-0 space-y-2 border-b border-border px-3 py-2.5">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-border/80 bg-surface-muted/70 p-1">
          <SegmentedNavTab to="/" icon={GitFork} label="Family Tree" end onNavigate={onNavigate} />
          <SegmentedNavTab to="/people" icon={Users} label="People" onNavigate={onNavigate} />
        </div>

        {canEdit ? (
          <CompactNavRow
            to="/people/new"
            icon={UserPlus}
            label="Add Person"
            centered
            onNavigate={onNavigate}
          />
        ) : null}

        {isAdmin ? (
          <div className="pt-0.5">
            <p className="eyebrow px-1 pb-1 text-[10px]">ADMIN</p>
            <div className="grid grid-cols-2 gap-1.5">
              <CompactNavRow
                to="/admin/members"
                icon={Shield}
                label="Members & Roles"
                onNavigate={onNavigate}
              />
              <CompactNavRow
                to="/admin/export"
                icon={Download}
                label="Export Data"
                onNavigate={onNavigate}
              />
            </div>
          </div>
        ) : null}
      </nav>

      {/* Workspace Context & Selected Person Inspector */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3">
        {isTreePage ? <TreeSidebarPanel onActionNavigate={onNavigate} /> : null}
      </div>

      {/* Compact User Footer */}
      <div className="shrink-0 border-t border-border px-4 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-text">{displayName}</div>
            <div className="truncate text-[11px] text-text-muted">
              {user ? user.email : 'Viewing public archive'}
            </div>
          </div>
          <Badge tone={role === 'admin' ? 'primary' : role === 'editor' ? 'living' : 'neutral'}>
            {roleLabel}
          </Badge>
        </div>
      </div>
    </div>
  )
}

export function AppShell() {
  const { user, profile, role, canEdit, isAdmin, signOut } = useSession()
  const { persons } = useFamilyData()
  const { handleJumpSearch } = useTreeView()
  const navigate = useNavigate()
  const location = useLocation()
  const isTreePage = location.pathname === '/'

  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const searchBoxRef = useRef(null)
  const userMenuRef = useRef(null)

  useEffect(() => {
    const handleOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return persons
      .filter((person) => {
        const full = getFullName(person).toLowerCase()
        const nick = (person.nickname || '').toLowerCase()
        const city = (person.current_city || '').toLowerCase()
        return full.includes(q) || nick.includes(q) || city.includes(q)
      })
      .slice(0, 8)
  }, [persons, searchQuery])

  const handleSelectPerson = (personId) => {
    setSearchQuery('')
    setSearchOpen(false)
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
    navigate(`/?focus=${personId}`)
  }

  const handleSignOut = async () => {
    setUserMenuOpen(false)
    await signOut()
    navigate('/')
  }

  const initials = getInitials(profile?.display_name || user?.email || 'KF')

  return (
    <div className="min-h-screen bg-bg text-text">
      {/* Desktop fixed sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[320px] border-r border-border bg-surface lg:block">
        <SidebarContent
          canEdit={canEdit}
          isAdmin={isAdmin}
          user={user}
          profile={profile}
          role={role}
          isTreePage={isTreePage}
        />
      </aside>

      {/* Mobile slide-in sidebar drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-text/30"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-80 max-w-[85vw] border-r border-border bg-surface shadow-lg">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3.5 right-3.5 rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-text"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent
              canEdit={canEdit}
              isAdmin={isAdmin}
              user={user}
              profile={profile}
              role={role}
              isTreePage={isTreePage}
              onNavigate={() => setMobileNavOpen(false)}
            />
          </aside>
        </div>
      ) : null}

      <div
        className={
          isTreePage
            ? 'flex min-h-screen flex-col lg:h-screen lg:overflow-hidden lg:pl-[320px]'
            : 'flex min-h-screen flex-col lg:pl-[320px]'
        }
      >
        {/* Slim Unified Topbar */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 lg:px-5">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-text hover:bg-surface-muted lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div ref={searchBoxRef} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setSearchOpen(true)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchResults.length > 0) {
                    e.preventDefault()
                    handleSelectPerson(searchResults[0].id)
                  }
                }}
                placeholder={
                  isTreePage
                    ? 'Search person to locate on tree...'
                    : 'Search person by name, nickname, or city...'
                }
                aria-label="Search family members"
                className="h-9 w-full rounded-xl border border-border bg-surface-muted/60 py-1.5 pr-3 pl-9 text-sm text-text placeholder:text-text-muted/75 focus:border-primary focus:bg-surface focus:outline-none"
              />

              {searchOpen && searchQuery.trim() ? (
                <div className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-2xl border border-border bg-surface shadow-md">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-text-muted">
                      No matching family member found.
                    </div>
                  ) : (
                    <ul className="divide-y divide-border">
                      {searchResults.map((person) => (
                        <li key={person.id}>
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => handleSelectPerson(person.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                handleSelectPerson(person.id)
                              }
                            }}
                            className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-left transition-colors hover:bg-surface-muted"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Avatar person={person} size="sm" />
                              <div className="min-w-0">
                                <div className="truncate text-sm font-medium text-text">
                                  {getFullName(person)}
                                </div>
                                <div className="truncate text-xs text-text-muted">
                                  {person.current_city || person.birth_place || 'Khan Family'}
                                </div>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-mono text-xs text-text-muted">
                                {formatLifespan(person)}
                              </span>
                              {isTreePage ? (
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenProfile(e, person.id)}
                                  title="Open full profile"
                                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-text-muted hover:text-primary"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  <span>Profile</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => handleLocateInTree(e, person.id)}
                                  title="Locate in tree"
                                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-text-muted hover:text-primary"
                                >
                                  <GitFork className="h-3 w-3" />
                                  <span>Tree</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          <div ref={userMenuRef} className="relative flex items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1 text-sm font-medium text-text transition-colors hover:bg-surface-muted"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary font-mono text-xs font-semibold text-white">
                    {initials}
                  </span>
                  <ChevronDown className="h-4 w-4 text-text-muted" />
                </button>

                {userMenuOpen ? (
                  <div className="absolute top-full right-0 z-30 mt-2 w-60 rounded-2xl border border-border bg-surface p-2 shadow-md">
                    <div className="border-b border-border px-3 py-2.5">
                      <div className="truncate text-sm font-medium text-text">
                        {profile?.display_name || user.email}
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
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-danger hover:bg-surface-muted"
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
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-1.5 text-sm font-medium text-text transition-colors hover:bg-surface-muted"
              >
                <LogIn className="h-4 w-4 text-primary" />
                <span>Sign in</span>
              </Link>
            )}
          </div>
        </header>

        {/* Page body: full-bleed on Tree page, padded container elsewhere */}
        <main
          className={
            isTreePage
              ? 'flex min-h-0 w-full flex-1 flex-col p-0'
              : 'mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 lg:px-8 lg:py-7'
          }
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}

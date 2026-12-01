import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  Download,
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
import { formatLifespan, getFullName, getInitials } from '../../lib/format'
import { Avatar } from '../ui/Avatar'
import { Badge } from '../ui/Badge'

function NavItem({ to, icon: Icon, label, end = false, onNavigate }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
          isActive
            ? 'bg-surface-muted text-text'
            : 'text-text-muted hover:bg-surface-muted/60 hover:text-text'
        }`
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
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
      <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-bold tracking-tight text-white">
            KF
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-text">Khan Family</div>
            <div className="eyebrow text-[11px]">FAMILY ARCHIVE</div>
          </div>
        </Link>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
        <nav className="space-y-5" aria-label="Primary navigation">
          <div>
            <p className="eyebrow px-3 pb-2">FAMILY</p>
            <div className="space-y-1">
              <NavItem to="/" icon={GitFork} label="Family Tree" end onNavigate={onNavigate} />
              <NavItem to="/people" icon={Users} label="People" onNavigate={onNavigate} />
              {canEdit ? (
                <NavItem
                  to="/people/new"
                  icon={UserPlus}
                  label="Add Person"
                  onNavigate={onNavigate}
                />
              ) : null}
            </div>
          </div>

          {isAdmin ? (
            <div>
              <p className="eyebrow px-3 pb-2">ADMIN</p>
              <div className="space-y-1">
                <NavItem
                  to="/admin/members"
                  icon={Shield}
                  label="Members & Roles"
                  onNavigate={onNavigate}
                />
                <NavItem
                  to="/admin/export"
                  icon={Download}
                  label="Export Data"
                  onNavigate={onNavigate}
                />
              </div>
            </div>
          ) : null}
        </nav>

        {isTreePage ? <TreeSidebarPanel onActionNavigate={onNavigate} /> : null}
      </div>

      <div className="shrink-0 border-t border-border px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-text">{displayName}</div>
            <div className="truncate text-xs text-text-muted">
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
    navigate(`/people/${personId}`)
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
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[310px] border-r border-border bg-surface lg:block">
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
              className="absolute top-4 right-4 rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-text"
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

      <div className="flex min-h-screen flex-col lg:pl-[310px]">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface px-4 lg:px-8">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-text hover:bg-surface-muted lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div ref={searchBoxRef} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setSearchOpen(true)
                }}
                placeholder="Search person by name, nickname, or city..."
                aria-label="Search family members"
                className="h-10 w-full rounded-xl border border-border bg-surface-muted/60 py-2 pr-3.5 pl-10 text-sm text-text placeholder:text-text-muted/75 focus:border-primary focus:bg-surface focus:outline-none"
              />

              {searchOpen && searchQuery.trim() ? (
                <div className="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border border-border bg-surface shadow-md">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-text-muted">
                      No matching family member found.
                    </div>
                  ) : (
                    <ul className="divide-y divide-border">
                      {searchResults.map((person) => (
                        <li key={person.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectPerson(person.id)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-muted"
                          >
                            <div className="flex min-w-0 items-center gap-3">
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
                            <span className="shrink-0 font-mono text-xs text-text-muted">
                              {formatLifespan(person)}
                            </span>
                          </button>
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
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-text transition-colors hover:bg-surface-muted"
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
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-medium text-text transition-colors hover:bg-surface-muted"
              >
                <LogIn className="h-4 w-4 text-primary" />
                <span>Sign in</span>
              </Link>
            )}
          </div>
        </header>

        {/* Page body */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 lg:px-8 lg:py-7">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

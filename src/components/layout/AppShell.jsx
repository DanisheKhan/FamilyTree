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
  Globe,
  LogIn,
  LogOut,
  Menu,
  Search,
  Shield,
  UserPlus,
  Users,
  UsersRound,
  X,
} from 'lucide-react'
import { useSession } from '../../features/auth/useSession'
import { useLanguage } from '../../features/i18n/useLanguage'
import { LANGUAGES } from '../../features/i18n/translations'
import { useFamilyData } from '../../features/people/useFamilyData'
import { RelationFinderModal } from '../../features/tree/RelationFinderModal'
import { RelationGuideModal } from '../../features/tree/RelationGuideSection'
import { RelativesDirectoryModal } from '../../features/tree/RelativesDirectoryModal'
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
  const { language, setLanguage, isUrdu, t } = useLanguage()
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
    relativesDirectoryState,
    openRelativesDirectory,
    closeRelativesDirectory,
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
  const [langMenuOpen, setLangMenuOpen] = useState(false)
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(max-width: 639px)').matches
      : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(max-width: 639px)')
    const onChange = (e) => setIsCompactViewport(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const searchInputRef = useRef(null)
  const searchBoxRef = useRef(null)
  const adminMenuRef = useRef(null)
  const statsRef = useRef(null)
  const userMenuRef = useRef(null)
  const langMenuRef = useRef(null)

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
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangMenuOpen(false)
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
    <div
      className={`flex flex-col bg-bg text-text ${
        isTreePage
          ? 'h-[100dvh] overflow-hidden'
          : 'min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden'
      }`}
    >
      {/* Unified 56px Top Navigation Bar */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-2.5 sm:px-3 lg:static lg:px-5">
        {/* Left: Brand + Primary Segmented Tabs */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-text hover:bg-surface-muted lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link to="/" className="flex shrink-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-bold tracking-tight text-white shadow-xs">
              KF
            </div>
            <div className="hidden min-w-0 leading-tight sm:block">
              <div className={`truncate text-sm font-semibold text-text ${isUrdu ? 'font-urdu text-[15px] leading-[1.35]' : ''}`}>
                {t('brandName')}
              </div>
              <div className={`eyebrow hidden text-[9.5px] 2xl:block ${isUrdu ? 'font-urdu text-[11px] normal-case' : ''}`}>
                {t('brandSubtitle')}
              </div>
            </div>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-0.5 rounded-xl border border-border/80 bg-surface-muted/75 p-0.5 lg:flex"
          >
            <TopNavTab to="/" icon={GitFork} label={t('familyTree')} end />
            <TopNavTab to="/people" icon={Users} label={t('people')} />
          </nav>

          {canEdit ? (
            <Link
              to="/people/new"
              className="hidden h-8 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-2.5 text-xs font-medium text-white transition-colors hover:bg-primary-hover xl:inline-flex"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span className={isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}>{t('addPerson')}</span>
            </Link>
          ) : null}
        </div>

        {/* Center: Spacious Unified Global Search */}
        <div ref={searchBoxRef} className="relative mx-0.5 min-w-0 flex-1 sm:mx-1 sm:max-w-lg">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-text-muted sm:left-3" />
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
                ? isCompactViewport
                  ? t('searchTreeShort')
                  : t('searchTreePlaceholder')
                : isCompactViewport
                  ? t('searchDirectoryShort')
                  : t('searchDirectoryPlaceholder')
            }
            dir={isUrdu ? 'rtl' : 'ltr'}
            aria-label="Search family members"
            className={`h-9 w-full rounded-xl border border-border bg-surface-muted/60 py-1.5 pr-3 pl-8 text-sm text-text placeholder:text-text-muted/75 focus:border-primary focus:bg-surface focus:outline-none sm:pr-12 sm:pl-9 ${isUrdu ? 'font-urdu' : ''}`}
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-text-muted sm:inline-block">
            /
          </kbd>

          {searchOpen && searchQuery.trim() ? (
            <div className="fixed inset-x-2.5 top-[3.75rem] z-40 max-h-[62dvh] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface shadow-lg sm:absolute sm:inset-x-0 sm:top-full sm:mt-1.5 sm:max-h-[70vh]">
              {searchResults.length === 0 ? (
                <div className={`px-4 py-3 text-sm text-text-muted ${isUrdu ? 'font-urdu' : ''}`}>
                  {t('noMatchFound')}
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
                                title={t('profileBtn')}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-text-muted hover:text-primary"
                              >
                                <ExternalLink className="h-3 w-3" />
                                <span className={`hidden sm:inline ${isUrdu ? 'font-urdu text-xs leading-none' : ''}`}>
                                  {t('profileBtn')}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleLocateInTree(e, person.id)}
                                title={t('treeBtn')}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-text-muted hover:text-primary"
                              >
                                <Crosshair className="h-3 w-3" />
                                <span className={`hidden sm:inline ${isUrdu ? 'font-urdu text-xs leading-none' : ''}`}>
                                  {t('treeBtn')}
                                </span>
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

        {/* Right: Grouped Relations Actions, Language Menu, Archive Stats, Admin, User Avatar */}
        <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
          <div className="hidden h-8 items-center gap-0.5 rounded-xl border border-border bg-surface-muted/65 p-0.5 md:inline-flex">
            <button
              type="button"
              onClick={() => openRelativesDirectory()}
              title="View relatives and relations in English, Hindi, and Urdu"
              className="inline-flex h-full cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface hover:shadow-xs"
            >
              <UsersRound className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className={`hidden xl:inline ${isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}`}>
                {t('relatives')}
              </span>
            </button>
            <span className="h-3.5 w-px bg-border" aria-hidden="true" />
            <button
              type="button"
              onClick={() => openRelationFinder()}
              title="Compare relationship between two members"
              className="inline-flex h-full cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface hover:shadow-xs"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className={`hidden xl:inline ${isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}`}>
                {t('compare')}
              </span>
            </button>
          </div>

          {/* Compact Language Dropdown Menu */}
          <div ref={langMenuRef} className="relative hidden sm:block">
            <button
              type="button"
              aria-label="Language selector"
              onClick={() => setLangMenuOpen((prev) => !prev)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
            >
              <Globe className="h-3.5 w-3.5 text-primary" />
              <span className={language === 'ur' ? 'font-urdu text-[13px] leading-[1.35]' : ''}>
                {LANGUAGES.find((l) => l.code === language)?.short || 'EN'}
              </span>
              <ChevronDown className="h-3 w-3 text-text-muted" />
            </button>

            {langMenuOpen ? (
              <div
                role="menu"
                aria-label="Choose language"
                className="absolute top-full right-0 z-40 mt-2 w-36 rounded-2xl border border-border bg-surface p-1.5 shadow-lg"
              >
                {LANGUAGES.map((lang) => {
                  const active = language === lang.code
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        setLanguage(lang.code)
                        setLangMenuOpen(false)
                      }}
                      lang={lang.code}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                        lang.code === 'ur' ? 'font-urdu text-sm leading-[1.4]' : ''
                      } ${
                        active
                          ? 'bg-primary/10 font-semibold text-primary'
                          : 'text-text hover:bg-surface-muted'
                      }`}
                    >
                      <span>{lang.label}</span>
                      {active ? <span className="h-1.5 w-1.5 rounded-full bg-primary" /> : null}
                    </button>
                  )
                })}
              </div>
            ) : null}
          </div>

          {/* Compact Archive Overview Pill + Popover */}
          <div ref={statsRef} className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setStatsOpen((prev) => !prev)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-border bg-surface-muted/60 px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
            >
              <span className="font-mono font-semibold text-primary">{persons.length}</span>
              <span className={`text-text-muted ${isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}`}>
                {t('members')}
              </span>
              <ChevronDown className="h-3 w-3 text-text-muted" />
            </button>

            {statsOpen ? (
              <div className="absolute top-full right-0 z-40 mt-2 w-80 rounded-2xl border border-border bg-surface p-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                    {t('archiveOverview')}
                  </p>
                  <Badge tone="neutral">{roleLabel}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-border bg-surface-muted/45 p-3">
                    <div className="font-mono text-base font-semibold text-accent">{livingCount}</div>
                    <div className={`mt-0.5 text-text-muted ${isUrdu ? 'font-urdu' : ''}`}>
                      {t('livingMembers')}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-surface-muted/45 p-3">
                    <div className="font-mono text-base font-semibold text-text-muted">
                      {deceasedCount}
                    </div>
                    <div className={`mt-0.5 text-text-muted ${isUrdu ? 'font-urdu' : ''}`}>
                      {t('deceasedMembers')}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-surface-muted/45 p-3">
                    <div className="font-mono text-base font-semibold text-text">
                      {marriedCouplesCount}
                    </div>
                    <div className={`mt-0.5 text-text-muted ${isUrdu ? 'font-urdu' : ''}`}>
                      {t('activeCouples')} ({unions.length})
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-surface-muted/45 p-3">
                    <div className="font-mono text-base font-semibold text-text">{citiesCount}</div>
                    <div className={`mt-0.5 text-text-muted ${isUrdu ? 'font-urdu' : ''}`}>
                      {t('citiesRepresented')}
                    </div>
                  </div>
                </div>
                <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-border pt-3">
                  <Link
                    to="/people"
                    onClick={() => setStatsOpen(false)}
                    className={`inline-flex h-9 items-center justify-center whitespace-nowrap rounded-xl border border-border bg-surface px-3 text-xs font-medium text-text transition-colors hover:bg-surface-muted ${isUrdu ? 'font-urdu text-sm leading-none' : ''}`}
                  >
                    {t('people')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setStatsOpen(false)
                      openRelationFinder()
                    }}
                    className={`inline-flex h-9 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-primary px-3 text-xs font-medium text-white transition-colors hover:bg-primary-hover ${isUrdu ? 'font-urdu text-sm leading-none' : ''}`}
                  >
                    {t('relationshipFinder')}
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
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>{t('admin')}</span>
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
                    <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                      {t('membersRoles')}
                    </span>
                  </Link>
                  <Link
                    to="/admin/export"
                    onClick={() => setAdminMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-text hover:bg-surface-muted"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                      {t('exportData')}
                    </span>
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
                  title={profile?.display_name || user.email}
                  aria-label="Account menu"
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-1.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary font-mono text-[11px] font-semibold text-white">
                    {initials}
                  </span>
                  <ChevronDown className="h-3 w-3 text-text-muted" />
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
                        className={`mt-1 flex w-full items-center rounded-xl px-3 py-2 text-sm text-text hover:bg-surface-muted ${isUrdu ? 'font-urdu' : ''}`}
                      >
                        {t('myProfile')}
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className={`mt-1 flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-danger hover:bg-surface-muted ${isUrdu ? 'font-urdu' : ''}`}
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{t('signOut')}</span>
                    </button>
                  </div>
                ) : null}
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted sm:px-3"
              >
                <LogIn className="h-3.5 w-3.5 text-primary" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>{t('signIn')}</span>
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
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto overscroll-contain border-r border-border bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-xs font-bold text-white">
                  KF
                </div>
                <div>
                  <div className={`text-sm font-semibold text-text ${isUrdu ? 'font-urdu text-base leading-none' : ''}`}>
                    {t('brandName')}
                  </div>
                  <div className={`eyebrow text-[9.5px] ${isUrdu ? 'font-urdu text-[11px] normal-case' : ''}`}>
                    {t('brandSubtitle')}
                  </div>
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
              <NavLink
                to="/"
                end
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium transition-colors ${
                    isActive
                      ? 'border border-border bg-surface-muted/80 font-semibold text-text'
                      : 'text-text hover:bg-surface-muted'
                  }`
                }
              >
                <GitFork className="h-4 w-4 shrink-0 text-primary" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>{t('familyTree')}</span>
              </NavLink>
              <NavLink
                to="/people"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium transition-colors ${
                    isActive
                      ? 'border border-border bg-surface-muted/80 font-semibold text-text'
                      : 'text-text hover:bg-surface-muted'
                  }`
                }
              >
                <Users className="h-4 w-4 shrink-0 text-primary" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>{t('peopleDirectory')}</span>
              </NavLink>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  openRelativesDirectory()
                }}
                className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-xs font-medium text-text hover:bg-surface-muted"
              >
                <UsersRound className="h-4 w-4 shrink-0 text-primary" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {t('relativesTitle')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  openGuide()
                }}
                className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-xs font-medium text-text hover:bg-surface-muted"
              >
                <BookOpen className="h-4 w-4 shrink-0 text-primary" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {t('guideFullTitle')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  openRelationFinder()
                }}
                className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-xs font-medium text-text hover:bg-surface-muted"
              >
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-primary" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {t('compareFullTitle')}
                </span>
              </button>
              <div className="pt-1">
                <p className="eyebrow px-2 pb-1 text-[10px]">LANGUAGE</p>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface-muted/70 p-0.5">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setLanguage(lang.code)}
                      lang={lang.code}
                      className={`h-8 cursor-pointer rounded-lg text-xs font-medium ${
                        lang.code === 'ur' ? 'font-urdu text-sm leading-none' : ''
                      } ${
                        language === lang.code
                          ? 'bg-surface font-semibold text-primary shadow-xs'
                          : 'text-text-muted'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>
              {canEdit ? (
                <Link
                  to="/people/new"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-2 flex h-10 w-full items-center gap-2.5 rounded-xl bg-primary px-3 text-xs font-medium text-white"
                >
                  <UserPlus className="h-4 w-4 shrink-0" />
                  <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>{t('addPerson')}</span>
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
            : 'min-h-0 w-full flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-6 lg:px-8'
        }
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
      <RelativesDirectoryModal
        open={relativesDirectoryState.open}
        onClose={closeRelativesDirectory}
        persons={persons}
        graph={graph}
        initialPersonId={relativesDirectoryState.personId}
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

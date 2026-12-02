import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, UserPlus, X } from 'lucide-react'
import { formatLifespan, getFullName } from '../lib/format'
import { matchesPersonQuery } from '../lib/relations/validation'
import { Avatar } from './ui/Avatar'

export function PersonPicker({
  persons,
  graph,
  value,
  onChange,
  excludeIds = [],
  placeholder = 'Search and select a person...',
  allowUnknown = false,
  unknownLabel = 'Unknown parent',
  onCreateNew,
  disabled = false,
  compact = false,
  prefixLabel = '',
  allowClear = true,
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [menuStyle, setMenuStyle] = useState(null)

  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const searchInputRef = useRef(null)
  const excludedSet = useMemo(() => new Set(excludeIds), [excludeIds])

  const computeMenuStyle = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return null
    const rect = trigger.getBoundingClientRect()
    const viewportW = window.innerWidth
    const viewportH = window.innerHeight
    const desiredWidth = compact ? Math.max(rect.width, 320) : Math.max(rect.width, 340)
    const width = Math.min(desiredWidth, viewportW - 24)
    const left = Math.min(Math.max(12, rect.left), viewportW - width - 12)

    const spaceBelow = viewportH - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const maxListHeight = 290
    const openUpward = spaceBelow < 210 && spaceAbove > spaceBelow

    return {
      left: `${left}px`,
      width: `${width}px`,
      ...(openUpward
        ? {
            bottom: `${viewportH - rect.top + 6}px`,
            maxHeight: `${Math.min(maxListHeight, Math.max(160, spaceAbove))}px`,
          }
        : {
            top: `${rect.bottom + 6}px`,
            maxHeight: `${Math.min(maxListHeight, Math.max(160, spaceBelow))}px`,
          }),
    }
  }, [compact])

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev
      if (next) {
        setMenuStyle(computeMenuStyle())
        window.requestAnimationFrame(() => {
          searchInputRef.current?.focus({ preventScroll: true })
        })
      }
      return next
    })
  }

  useEffect(() => {
    if (!open) return undefined

    const handleOutside = (e) => {
      const inTrigger = containerRef.current?.contains(e.target)
      const inMenu = menuRef.current?.contains(e.target)
      if (!inTrigger && !inMenu) {
        setOpen(false)
      }
    }
    const handleReposition = () => {
      setMenuStyle(computeMenuStyle())
    }

    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [open, computeMenuStyle])

  const selectedPerson = value && value !== '__unknown__' ? graph?.personById.get(value) : null

  const { matches, totalMatches } = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = persons
      .filter((person) => !excludedSet.has(person.id))
      .filter((person) => matchesPersonQuery(person, q))

    if (q) {
      filtered.sort((a, b) => {
        const aName = getFullName(a).toLowerCase()
        const bName = getFullName(b).toLowerCase()
        const aStarts = aName.startsWith(q) ? 0 : 1
        const bStarts = bName.startsWith(q) ? 0 : 1
        if (aStarts !== bStarts) return aStarts - bStarts
        return aName.localeCompare(bName)
      })
    }

    return {
      matches: filtered.slice(0, 40),
      totalMatches: filtered.length,
    }
  }, [persons, excludedSet, query])

  const getParentsSummary = (personId) => {
    const parents = graph?.parentsOf.get(personId) || []
    if (parents.length === 0) return ''
    return `of ${parents.map((p) => getFullName(p.person)).join(' & ')}`
  }

  const dropdownContent =
    open && menuStyle ? (
      <div
        ref={menuRef}
        style={menuStyle}
        className="fixed z-[70] flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl"
      >
        <div className="shrink-0 border-b border-border p-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type a name to filter..."
              className="w-full rounded-xl border border-border bg-surface-muted/60 py-2 pr-3 pl-9 text-sm text-text placeholder:text-text-muted/70 focus:border-primary focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-border">
          {allowUnknown ? (
            <button
              type="button"
              onClick={() => {
                onChange('__unknown__')
                setOpen(false)
              }}
              className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-sm text-text-muted hover:bg-surface-muted"
            >
              <span>{unknownLabel}</span>
              {value === '__unknown__' ? <Check className="h-4 w-4 text-primary" /> : null}
            </button>
          ) : null}

          {matches.length === 0 ? (
            <div className="px-4 py-4 text-center text-sm text-text-muted">
              No matching person in database.
            </div>
          ) : (
            matches.map((person) => {
              const parentHint = getParentsSummary(person.id)
              const isSelected = value === person.id
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => {
                    onChange(person.id)
                    setOpen(false)
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-muted ${
                    isSelected ? 'bg-surface-muted/70' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar person={person} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-text">
                        {getFullName(person)}
                        {person.nickname ? (
                          <span className="ml-1.5 text-xs font-normal text-text-muted">
                            ({person.nickname})
                          </span>
                        ) : null}
                      </div>
                      <div className="truncate text-xs text-text-muted">
                        {parentHint || person.current_city || person.birth_place || 'No parents linked'}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs text-text-muted">
                      {formatLifespan(person)}
                    </span>
                    {isSelected ? <Check className="h-4 w-4 text-primary" /> : null}
                  </div>
                </button>
              )
            })
          )}
          {totalMatches > matches.length ? (
            <div className="bg-surface-muted/40 px-3.5 py-2 text-center text-[11px] text-text-muted">
              Showing {matches.length} of {totalMatches} matches — type more to narrow
            </div>
          ) : null}
        </div>

        {onCreateNew ? (
          <div className="shrink-0 border-t border-border bg-surface-muted/50 p-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onCreateNew(query.trim())
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-primary hover:bg-surface"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>
                {query.trim()
                  ? `Create new person "${query.trim()}"`
                  : 'Not in database? Create new person'}
              </span>
            </button>
          </div>
        ) : null}
      </div>
    ) : null

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-surface text-left transition-colors hover:bg-surface-muted/40 focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:bg-surface-muted ${
          compact ? 'h-8 px-2.5 text-xs' : 'h-10 px-3 text-sm'
        }`}
      >
        {value === '__unknown__' ? (
          <span className="truncate font-medium text-text-muted">{unknownLabel}</span>
        ) : selectedPerson ? (
          <span className="flex min-w-0 flex-1 items-center gap-2">
            {!compact ? <Avatar person={selectedPerson} size="xs" /> : null}
            {prefixLabel ? (
              <span className="shrink-0 text-[11px] font-medium text-text-muted">
                {prefixLabel}
              </span>
            ) : null}
            <span className="truncate font-medium text-text">{getFullName(selectedPerson)}</span>
            {!compact ? (
              <span className="hidden shrink-0 font-mono text-xs text-text-muted sm:inline">
                {formatLifespan(selectedPerson)}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="truncate text-text-muted">{placeholder}</span>
        )}

        <span className="flex shrink-0 items-center gap-1">
          {allowClear && value ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation()
                onChange('')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation()
                  onChange('')
                }
              }}
              className="rounded p-0.5 text-text-muted hover:bg-surface-muted hover:text-text"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
          <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
        </span>
      </button>

      {dropdownContent && typeof document !== 'undefined'
        ? createPortal(dropdownContent, document.body)
        : dropdownContent}
    </div>
  )
}

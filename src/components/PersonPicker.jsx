import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, UserPlus, X } from 'lucide-react'
import { formatLifespan, getFullName } from '../lib/format'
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
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef(null)
  const excludedSet = useMemo(() => new Set(excludeIds), [excludeIds])

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const selectedPerson = value && value !== '__unknown__' ? graph?.personById.get(value) : null

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    return persons
      .filter((person) => !excludedSet.has(person.id))
      .filter((person) => {
        if (!q) return true
        const name = getFullName(person).toLowerCase()
        const nick = (person.nickname || '').toLowerCase()
        const city = (person.current_city || '').toLowerCase()
        return name.includes(q) || nick.includes(q) || city.includes(q)
      })
      .slice(0, 40)
  }, [persons, excludedSet, query])

  const getParentsSummary = (personId) => {
    const parents = graph?.parentsOf.get(personId) || []
    if (parents.length === 0) return ''
    return `of ${parents.map((p) => getFullName(p.person)).join(' & ')}`
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-surface text-left transition-colors hover:bg-surface-muted/40 focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:bg-surface-muted ${
          compact ? 'h-8 px-2.5 text-xs' : 'px-3.5 py-2.5 text-sm'
        }`}
      >
        {value === '__unknown__' ? (
          <span className="font-medium text-text-muted">{unknownLabel}</span>
        ) : selectedPerson ? (
          <span className="flex min-w-0 items-center gap-2">
            {!compact ? <Avatar person={selectedPerson} size="sm" /> : null}
            {prefixLabel ? (
              <span className="shrink-0 text-[11px] font-medium text-text-muted">
                {prefixLabel}
              </span>
            ) : null}
            <span className="truncate font-semibold text-text">{getFullName(selectedPerson)}</span>
            {!compact ? (
              <span className="shrink-0 font-mono text-xs text-text-muted">
                {formatLifespan(selectedPerson)}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="text-text-muted">{placeholder}</span>
        )}

        <span className="flex shrink-0 items-center gap-1">
          {value ? (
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
          <ChevronDown className="h-4 w-4 text-text-muted" />
        </span>
      </button>

      {open ? (
        <div
          className={`absolute left-0 z-40 mt-1.5 overflow-hidden rounded-2xl border border-border bg-surface shadow-lg ${
            compact ? 'w-72 sm:w-80' : 'right-0'
          }`}
        >
          <div className="border-b border-border p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a name to filter..."
                className="w-full rounded-xl border border-border bg-surface-muted/60 py-2 pr-3 pl-9 text-sm text-text placeholder:text-text-muted/70 focus:border-primary focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-border">
            {allowUnknown ? (
              <button
                type="button"
                onClick={() => {
                  onChange('__unknown__')
                  setOpen(false)
                }}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm text-text-muted hover:bg-surface-muted"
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
                    className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-muted ${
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
          </div>

          {onCreateNew ? (
            <div className="border-t border-border bg-surface-muted/50 p-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onCreateNew(query.trim())
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-primary hover:bg-surface"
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
      ) : null}
    </div>
  )
}

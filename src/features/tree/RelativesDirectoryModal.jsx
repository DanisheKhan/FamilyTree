import { useContext, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Crosshair, ExternalLink, Search, UsersRound } from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { Avatar } from '../../components/ui/Avatar'
import { Modal } from '../../components/ui/Modal'
import { formatLifespan, getFullName } from '../../lib/format'
import {
  formatRelationLabel,
  listPersonRelativesWithRelations,
} from '../../lib/relations/culturalKinship'
import { computeGenerationDepths } from '../../lib/relations/kinship'
import { useLanguage } from '../i18n/useLanguage'
import { LANGUAGES } from '../i18n/translations'
import { TreeViewContext } from './treeSidebarContext'

const CATEGORY_OPTIONS = [
  { key: 'all', labelKey: 'all' },
  { key: 'immediate', labelKey: 'immediate' },
  { key: 'grandparents', labelKey: 'grandparents' },
  { key: 'unclesAunts', labelKey: 'unclesAunts' },
  { key: 'descendants', labelKey: 'children' },
  { key: 'cousins', labelKey: 'cousins' },
  { key: 'inLaws', labelKey: 'inLaws' },
]

function RelativesDirectoryBody({
  persons,
  graph,
  initialPersonId,
  onClose,
  onFocusPerson,
}) {
  const navigate = useNavigate()
  const { language, setLanguage, isUrdu, t } = useLanguage()
  const [personId, setPersonId] = useState(initialPersonId || persons[0]?.id || '')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')

  const treeCtx = useContext(TreeViewContext)
  const generationMap = useMemo(() => {
    if (treeCtx?.generationByPersonId && treeCtx.generationByPersonId.size > 0) {
      return treeCtx.generationByPersonId
    }
    const dated = [...persons]
      .filter((p) => p.birth_date)
      .sort((a, b) => a.birth_date.localeCompare(b.birth_date))
    const rootId = dated[0]?.id || persons[0]?.id
    return computeGenerationDepths(graph, rootId)
  }, [treeCtx?.generationByPersonId, persons, graph])

  const activePerson = personId ? graph.personById.get(personId) : null

  const allRelatives = useMemo(
    () => (personId ? listPersonRelativesWithRelations(graph, personId) : []),
    [graph, personId],
  )

  const filteredRelatives = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allRelatives.filter((item) => {
      if (category !== 'all' && item.relation.category !== category) return false
      if (q && !item.searchText.includes(q)) return false
      return true
    })
  }, [allRelatives, category, query])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <label className="eyebrow block">{t('selectedPerson')}</label>
          <div className="mt-1">
            <PersonPicker
              persons={persons}
              value={personId}
              onChange={(pid) => setPersonId(pid || persons[0]?.id || '')}
              allowClear={false}
              ariaLabel="Select person to view relatives"
            />
          </div>
        </div>

        <div className="flex flex-col sm:items-end">
          <span className="eyebrow mb-1">Language</span>
          <div
            role="group"
            aria-label="Select relation display language"
            className="inline-flex h-9 items-center rounded-xl border border-border bg-surface-muted/70 p-0.5"
          >
            {LANGUAGES.map((lang) => {
              const active = language === lang.code
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  lang={lang.code}
                  className={`inline-flex h-7 cursor-pointer items-center whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    lang.code === 'ur' ? 'font-urdu text-[12.5px] leading-[1.35]' : ''
                  } ${
                    active
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  {lang.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Filter Input & Category Tabs */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchRelatives')}
            aria-label="Filter relatives by name or relation"
            dir={isUrdu ? 'rtl' : 'ltr'}
            className={`h-9 w-full rounded-xl border border-border bg-surface-muted/50 pr-3 pl-9 text-sm text-text placeholder:text-text-muted/70 focus:border-primary focus:bg-surface focus:outline-none ${
              isUrdu ? 'font-urdu' : ''
            }`}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_OPTIONS.map((opt) => {
            const count =
              opt.key === 'all'
                ? allRelatives.length
                : allRelatives.filter((r) => r.relation.category === opt.key).length
            if (opt.key !== 'all' && count === 0) return null
            const active = category === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setCategory(opt.key)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  isUrdu ? 'font-urdu' : ''
                } ${
                  active
                    ? 'border-primary bg-primary text-white'
                    : 'border-border bg-surface text-text-muted hover:bg-surface-muted hover:text-text'
                }`}
              >
                <span>{opt.key === 'descendants' ? (language === 'en' ? 'Descendants' : language === 'hi' ? 'नाती-पोते / भतीजे' : 'پوتے / نواسے / بھتیجے') : t(opt.labelKey)}</span>
                <span className="font-mono text-[10px] opacity-80">({count})</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Relative Name + Relation Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border bg-surface-muted/55 px-4 py-2 text-[11px] font-semibold text-text-muted">
          <span className={isUrdu ? 'font-urdu text-xs' : 'eyebrow'}>
            {t('relativeName')} {activePerson ? `(${filteredRelatives.length})` : ''}
          </span>
          <span className={isUrdu ? 'font-urdu text-xs' : 'eyebrow'}>{t('relationLabel')}</span>
        </div>

        <div className="max-h-80 divide-y divide-border overflow-y-auto">
          {filteredRelatives.length === 0 ? (
            <div className={`px-4 py-10 text-center text-sm text-text-muted ${isUrdu ? 'font-urdu' : ''}`}>
              {t('noRelativesFound')}
            </div>
          ) : (
            filteredRelatives.map(({ person, relation }) => {
              const gen = generationMap.get(person.id)
              const primaryLabel = formatRelationLabel(relation, language)
              return (
                <div
                  key={person.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-surface-muted/45"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar person={person} size="sm" showStatusDot previewOnClick />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-text">
                          {getFullName(person)}
                        </span>
                        {gen ? (
                          <span className="shrink-0 rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-muted">
                            G{gen}
                          </span>
                        ) : null}
                      </div>
                      <div className="truncate font-mono text-[11px] text-text-muted">
                        {formatLifespan(person)}
                        {person.current_city || person.birth_place
                          ? ` · ${person.current_city || person.birth_place}`
                          : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <div
                      dir={isUrdu ? 'rtl' : 'ltr'}
                      lang={language}
                      className={`inline-flex items-center whitespace-nowrap rounded-lg border border-primary/20 bg-primary/8 font-semibold text-primary ${
                        isUrdu
                          ? 'font-urdu px-3 pt-0.5 pb-1.5 text-[12px] leading-[1.55]'
                          : 'px-2.5 py-1 text-xs'
                      }`}
                    >
                      {primaryLabel}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onFocusPerson?.(person.id)
                          onClose?.()
                        }}
                        title="Locate on tree"
                        aria-label={`Locate ${getFullName(person)} on tree`}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:border-primary/40 hover:text-primary"
                      >
                        <Crosshair className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigate(`/people/${person.id}`)
                          onClose?.()
                        }}
                        title="Open profile"
                        aria-label={`Open ${getFullName(person)} profile`}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:border-primary/40 hover:text-primary"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

export function RelativesDirectoryModal({
  open,
  onClose,
  persons,
  graph,
  initialPersonId,
  onFocusPerson,
}) {
  const { isUrdu, t } = useLanguage()

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-3xl"
      title={
        <span className={`inline-flex items-center gap-2 ${isUrdu ? 'font-urdu text-xl' : ''}`}>
          <UsersRound className="h-4 w-4 text-primary" />
          <span>{t('relativesTitle')}</span>
        </span>
      }
      subtitle={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('relativesSubtitle')}</span>}
    >
      {open ? (
        <RelativesDirectoryBody
          key={initialPersonId || 'default'}
          persons={persons}
          graph={graph}
          initialPersonId={initialPersonId}
          onClose={onClose}
          onFocusPerson={onFocusPerson}
        />
      ) : null}
    </Modal>
  )
}

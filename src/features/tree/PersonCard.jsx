import { memo } from 'react'
import { Camera, Code2, Crosshair, ExternalLink, Link2, Plus } from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { formatLifespan, getFullName } from '../../lib/format'
import { translateLineageKind } from '../i18n/translations'
import { useLanguage } from '../i18n/useLanguage'

export const PersonCard = memo(function PersonCard({
  card,
  selected = false,
  highlighted = false,
  isCreator = false,
  dimmed = false,
  generation,
  canEdit = false,
  onSelect,
  onDoubleClick,
  onHoverChange,
  onFocusPerson,
  onOpenProfile,
  onOpenPhoto,
  onQuickAdd,
}) {
  const { person, isLinkedDuplicate, canonicalLabel, roleTag, isCenter, lineageKind } = card
  const { language, isUrdu, t } = useLanguage()
  const isFemale = person.gender === 'female'
  const isDeceased = !person.is_living
  const genNumber = card.generation || generation

  const branchOwnerName = canonicalLabel ? canonicalLabel.replace(/^Under\s+/i, '') : ''
  const localizedCanonical = branchOwnerName
    ? language === 'en'
      ? canonicalLabel
      : t('underBranch', { name: branchOwnerName })
    : ''

  const showCreatorAccent = isCreator && !isLinkedDuplicate

  const borderClasses = isLinkedDuplicate
    ? 'border-[1.5px] border-dashed border-primary/50 bg-surface-duplicate hover:border-primary'
    : selected || isCenter
      ? 'border-[1.5px] border-primary bg-surface ring-2 ring-primary/15'
      : highlighted
        ? 'border-[1.5px] border-accent bg-surface ring-2 ring-accent/20'
        : showCreatorAccent
          ? 'border-[1.5px] border-warning/70 bg-[#FFFDF7] ring-2 ring-warning/20 hover:border-warning hover:shadow-md'
          : isDeceased
            ? 'border border-border/80 bg-surface-deceased hover:border-primary/40 hover:shadow-sm'
            : 'border border-border/90 bg-surface hover:border-primary/45 hover:shadow-md'

  const crestBg = showCreatorAccent
    ? '#FEF4DC'
    : isDeceased
      ? 'var(--surface-muted)'
      : isFemale
        ? 'var(--female-tint)'
        : 'var(--male-tint)'
  const genderBarColor = showCreatorAccent
    ? 'var(--warning)'
    : isFemale
      ? 'var(--female-bar)'
      : 'var(--male-bar)'

  const locationOrRole = isLinkedDuplicate
    ? null
    : roleTag && roleTag !== 'Parent' && roleTag !== 'Child' && roleTag !== 'married'
      ? roleTag
      : person.current_city || person.birth_place || null

  const detailedSubline =
    person.nickname && person.occupation
      ? `"${person.nickname}" · ${person.occupation}`
      : person.nickname
        ? `"${person.nickname}"`
        : person.occupation || null

  const ariaParts = [
    getFullName(person),
    formatLifespan(person),
    isDeceased ? 'Deceased' : 'Living',
    isLinkedDuplicate && canonicalLabel ? canonicalLabel : null,
  ].filter(Boolean)

  return (
    <div
      style={{
        left: `${card.x}px`,
        top: `${card.y}px`,
        width: `${card.width}px`,
        height: `${card.height}px`,
      }}
      onMouseEnter={() => onHoverChange?.(person.id)}
      onMouseLeave={() => onHoverChange?.('')}
      className={`tree-card-item group absolute transition-opacity duration-150 hover:z-20 ${dimmed ? 'opacity-40' : 'opacity-100'}`}
    >
      <div
        onClick={(e) => {
          e.stopPropagation()
          onSelect?.(card)
        }}
        onDoubleClick={(e) => {
          e.stopPropagation()
          onDoubleClick?.(card)
        }}
        style={{
          boxShadow: selected || isCenter ? 'var(--shadow-card-hover)' : 'var(--shadow-card)',
        }}
        className={`relative flex h-full w-full cursor-pointer flex-col rounded-t-[28px] rounded-b-[16px] text-center transition-[border-color,box-shadow] duration-150 ${borderClasses}`}
      >
        {/* Top Heritage Crest Band with symmetric wings around the portrait medallion */}
        <div
          className="relative flex h-9 shrink-0 items-center justify-between rounded-t-[27px] border-b border-border/50 px-3"
          style={{ backgroundColor: crestBg }}
        >
          {/* Subtle top gender accent bar */}
          <span
            aria-hidden="true"
            className="absolute top-0 left-1/2 h-[2.5px] w-10 -translate-x-1/2 rounded-b-full"
            style={{ backgroundColor: genderBarColor }}
          />

          {/* Left wing: Generation / Focus indicator at rest, Focus & Profile actions on hover */}
          <div className="relative z-20 flex items-center">
            {isCenter ? (
              <span
                className={`rounded-full bg-primary px-1.5 text-[9px] font-semibold uppercase tracking-wider text-white transition-opacity duration-150 group-hover:opacity-0 ${isUrdu ? 'font-urdu pt-0.5 pb-1 text-[10px] leading-[1.45] normal-case' : 'py-0.5'}`}
              >
                {t('focus')}
              </span>
            ) : genNumber ? (
              <span className="tree-card-gen font-mono text-[10px] font-semibold text-text-muted/80 transition-opacity duration-150 group-hover:opacity-0 group-focus-within:opacity-0">
                G{genNumber}
              </span>
            ) : null}

            <div className="tree-card-actions pointer-events-none absolute left-0 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
              {!isCenter ? (
                <button
                  type="button"
                  title={`Focus tree on ${person.first_name}`}
                  aria-label={`Focus tree on ${getFullName(person)}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onFocusPerson?.(person.id)
                  }}
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Crosshair className="h-3 w-3" />
                </button>
              ) : null}
              <button
                type="button"
                title={`Open ${person.first_name}'s profile`}
                aria-label={`Open ${getFullName(person)}'s profile`}
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenProfile?.(person.id)
                }}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
              >
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Right wing: Linked indicator at rest, Photo & Add Child actions on hover */}
          <div className="relative z-20 flex items-center justify-end">
            {isLinkedDuplicate ? (
              <Link2
                className="h-3.5 w-3.5 text-primary transition-opacity duration-150 group-hover:opacity-0 group-focus-within:opacity-0"
                aria-label="Linked duplicate card"
              />
            ) : null}

            {canEdit ? (
              <div className="tree-card-actions pointer-events-none absolute right-0 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                <button
                  type="button"
                  title={`Upload photo for ${person.first_name}`}
                  aria-label={`Upload photo for ${getFullName(person)}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenPhoto?.(person.id)
                  }}
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Camera className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title={`Add child for ${person.first_name}`}
                  aria-label={`Add child for ${getFullName(person)}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onQuickAdd?.(person.id)
                  }}
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-primary text-white transition-colors hover:bg-primary-hover"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Centered Circular Portrait Medallion straddling the crest seam */}
        <div className="pointer-events-auto absolute top-2 left-1/2 z-10 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full bg-surface ring-1 ring-border/70">
          <Avatar person={person} size="card" circle showStatusDot previewOnClick />
        </div>

        {/* Centered Typography Body (consistent baseline across 2-line and 3-line cards) */}
        <button
          type="button"
          aria-label={ariaParts.join(', ')}
          onClick={(e) => {
            e.stopPropagation()
            onSelect?.(card)
          }}
          className="flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-start px-3 pt-[26px] pb-2.5 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <div
            className={`tree-card-name w-full truncate text-[13.5px] font-semibold tracking-[-0.01em] ${
              isDeceased ? 'text-text-muted' : 'text-text'
            }`}
          >
            {getFullName(person)}
          </div>

          <div className="mt-0.5 flex w-full items-center justify-center gap-1 text-[11px] text-text-muted">
            <span className="truncate tabular-nums">
              {formatLifespan(person)}
            </span>

            {locationOrRole ? (
              <span className="tree-card-location truncate capitalize text-text-muted/85">
                · {locationOrRole}
              </span>
            ) : null}
          </div>

          {isLinkedDuplicate && localizedCanonical ? (
            <div className={`mt-0.5 w-full truncate text-[10px] font-medium text-accent ${isUrdu ? 'font-urdu text-xs' : ''}`}>
              {localizedCanonical} ↗
            </div>
          ) : showCreatorAccent ? (
            <div className={`mt-0.5 inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full border border-warning/35 bg-warning/15 px-2 text-[9.5px] font-semibold text-[#8A5A00] ${isUrdu ? 'font-urdu pt-0.5 pb-1 text-[10px] leading-[1.4]' : 'py-0'}`}>
              <Code2 className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{t('creatorBadge')}</span>
            </div>
          ) : lineageKind && lineageKind !== 'biological' ? (
            <div className={`tree-card-lineage mt-0.5 inline-flex items-center rounded-full bg-warning/12 px-2 text-[9.5px] font-medium capitalize text-warning ${isUrdu ? 'font-urdu pt-0.5 pb-1 text-[10px] leading-[1.45]' : 'py-0'}`}>
              {translateLineageKind(language, lineageKind)}
            </div>
          ) : detailedSubline ? (
            <div className="tree-card-subline mt-0.5 w-full truncate text-[10px] text-text-muted/80">
              {detailedSubline}
            </div>
          ) : null}
        </button>
      </div>
    </div>
  )
})

import { memo } from 'react'
import { Camera, Crosshair, ExternalLink, Link2, Plus } from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { formatLifespan, getFullName } from '../../lib/format'
import { translateLineageKind } from '../i18n/translations'
import { useLanguage } from '../i18n/useLanguage'

export const PersonCard = memo(function PersonCard({
  card,
  selected = false,
  highlighted = false,
  dimmed = false,
  zoomTier = 'standard',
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

  const borderClasses = isLinkedDuplicate
    ? 'border-[1.5px] border-dashed border-primary/55 bg-surface-duplicate hover:border-primary'
    : selected || isCenter
      ? 'border-2 border-primary bg-surface ring-4 ring-primary/15'
      : highlighted
        ? 'border-2 border-accent bg-surface ring-4 ring-accent/20'
        : isDeceased
          ? 'border border-border bg-surface-deceased hover:border-primary/55 hover:shadow-md'
          : 'border border-border bg-surface hover:border-primary/55 hover:shadow-md'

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
      className={`tree-card-item group absolute transition-opacity duration-150 ${dimmed ? 'opacity-40' : 'opacity-100'}`}
    >
      {/* Hover quick-action pill positioned cleanly ABOVE the card with an invisible hover bridge */}
      <div className="pointer-events-none absolute -top-8 right-1.5 z-30 pb-2 opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
        <div className="flex items-center gap-0.5 rounded-full border border-border bg-surface px-1 py-0.5 shadow-md">
          {!isCenter ? (
            <button
              type="button"
              title={`Focus tree on ${person.first_name}`}
              aria-label={`Focus tree on ${getFullName(person)}`}
              onClick={(e) => {
                e.stopPropagation()
                onFocusPerson?.(person.id)
              }}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-muted hover:text-primary"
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
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-muted hover:text-primary"
          >
            <ExternalLink className="h-3 w-3" />
          </button>

          {canEdit ? (
            <>
              <button
                type="button"
                title={`Upload photo for ${person.first_name}`}
                aria-label={`Upload photo for ${getFullName(person)}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenPhoto?.(person.id)
                }}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-muted hover:text-primary"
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
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <Plus className="h-3 w-3" />
              </button>
            </>
          ) : null}
        </div>
      </div>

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
        className={`relative flex h-full w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-2xl pr-3.5 pl-4 text-left transition-[border-color,box-shadow] duration-150 ${borderClasses}`}
      >
        {/* Inset rounded gender accent pill (never clipped by card corner radius) */}
        <span
          aria-hidden="true"
          className="absolute top-2.5 bottom-2.5 left-1.5 z-10 w-[3.5px] rounded-full"
          style={{ backgroundColor: isFemale ? 'var(--female-bar)' : 'var(--male-bar)' }}
        />

        <Avatar person={person} size="card" showStatusDot previewOnClick />

        <button
          type="button"
          aria-label={ariaParts.join(', ')}
          onClick={(e) => {
            e.stopPropagation()
            onSelect?.(card)
          }}
          className="flex h-full min-w-0 flex-1 cursor-pointer flex-col justify-center text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={`truncate ${
                zoomTier === 'compact' ? 'text-[14px] font-bold' : 'text-[13.5px] font-semibold'
              } ${isDeceased ? 'text-text-muted' : 'text-text'}`}
            >
              {getFullName(person)}
            </span>

            {isLinkedDuplicate ? (
              <Link2
                className="h-3.5 w-3.5 shrink-0 text-primary"
                aria-label="Linked duplicate card"
              />
            ) : isCenter ? (
              <span className={`shrink-0 rounded-full bg-primary px-2 text-[9px] font-semibold uppercase tracking-wider text-white ${isUrdu ? 'font-urdu pt-0.5 pb-1 text-[10px] leading-[1.45] normal-case' : 'py-0.5'}`}>
                {t('focus')}
              </span>
            ) : genNumber && zoomTier !== 'compact' ? (
              <span className="shrink-0 rounded-md bg-surface-muted px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-text-muted">
                G{genNumber}
              </span>
            ) : null}
          </div>

          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="truncate font-mono text-[11.5px] text-text-muted">
              {formatLifespan(person)}
            </span>

            {zoomTier !== 'compact' && locationOrRole ? (
              <span className="truncate text-[11px] capitalize text-text-muted/90">
                · {locationOrRole}
              </span>
            ) : null}
          </div>

          {isLinkedDuplicate && localizedCanonical ? (
            <div className={`mt-0.5 truncate text-[10.5px] font-medium text-accent ${isUrdu ? 'font-urdu text-xs' : ''}`}>
              {localizedCanonical} ↗
            </div>
          ) : lineageKind && lineageKind !== 'biological' && zoomTier !== 'compact' ? (
            <div className={`mt-0.5 inline-flex items-center rounded bg-warning/12 px-1.5 text-[10px] font-medium capitalize text-warning ${isUrdu ? 'font-urdu pt-0.5 pb-1 text-[10.5px] leading-[1.45]' : 'py-0'}`}>
              {translateLineageKind(language, lineageKind)}
            </div>
          ) : zoomTier === 'detailed' && detailedSubline ? (
            <div className="mt-0.5 truncate text-[10.5px] text-text-muted/90">
              {detailedSubline}
            </div>
          ) : null}
        </button>
      </div>
    </div>
  )
})

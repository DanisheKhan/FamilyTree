import { useLanguage } from '../../features/i18n/useLanguage'

/**
 * Displays the kinship relation pill strictly in the active language (no mixed
 * companion languages), using Jameel Noori Nastaleeq (Jami Nuri) for Urdu.
 */
export function CulturalRelationBadge({ relation, compact = false, className = '' }) {
  const { language } = useLanguage()
  if (!relation) return null

  if (language === 'ur') {
    return (
      <span
        dir="rtl"
        lang="ur"
        className={`font-urdu inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-primary/20 bg-primary/8 font-semibold text-primary ${
          compact
            ? 'px-2.5 pt-0.5 pb-1 text-[10.5px] leading-[1.55]'
            : 'px-3 pt-0.5 pb-1.5 text-[11.5px] leading-[1.55]'
        } ${className}`}
      >
        {relation.ur}
      </span>
    )
  }

  if (language === 'hi') {
    return (
      <span
        lang="hi"
        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-primary/20 bg-primary/8 font-semibold text-primary ${
          compact ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-0.5 text-[11px]'
        } ${className}`}
      >
        {relation.hi}
      </span>
    )
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-border bg-surface-muted/80 font-medium text-text ${
        compact ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-0.5 text-[11px]'
      } ${className}`}
    >
      {relation.en}
    </span>
  )
}

import { useState } from 'react'
import { ZoomIn } from 'lucide-react'
import { getFullName, getInitials } from '../../lib/format'
import { getPersonPhotoUrl } from '../../lib/storage'
import { usePhotoLightbox } from './photoLightboxContext'

export function Avatar({
  person,
  name,
  size = 'md',
  circle = false,
  showStatusDot = false,
  previewOnClick = false,
  className = '',
}) {
  const label = name || (person ? getFullName(person) : '?')
  const initials = getInitials(label)
  const isFemale = person?.gender === 'female'
  const isDeceased = person && person.is_living === false
  const photoUrl = getPersonPhotoUrl(person?.photo_path)
  const [failedUrl, setFailedUrl] = useState('')
  const lightbox = usePhotoLightbox()

  const showImage = Boolean(photoUrl && failedUrl !== photoUrl)
  const canPreview = Boolean(previewOnClick && showImage && lightbox && person)

  const sizes = {
    pill: 'h-6 w-6 text-[10px]',
    xs: 'h-7 w-7 text-[11px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-xs',
    card: 'h-11 w-11 text-[13px]',
    lg: 'h-14 w-14 text-base',
    xl: 'h-20 w-20 text-lg',
  }

  const paletteStyle = isDeceased
    ? {
        backgroundColor: 'var(--surface-muted)',
        color: isFemale ? 'var(--female-text)' : 'var(--text-muted)',
      }
    : {
        backgroundColor: isFemale ? 'var(--female-tint)' : 'var(--male-tint)',
        color: isFemale ? 'var(--female-text)' : 'var(--male-text)',
      }

  const innerContent = (
    <>
      {showImage ? (
        <img
          src={photoUrl}
          alt={label}
          decoding="async"
          onError={() => setFailedUrl(photoUrl)}
          className={`h-full w-full ${circle ? 'rounded-full' : 'rounded-[11px]'} object-cover object-top`}
        />
      ) : (
        initials
      )}
      {canPreview ? (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 flex items-center justify-center ${circle ? 'rounded-full' : 'rounded-[11px]'} bg-primary/45 text-white opacity-0 transition-opacity duration-150 group-hover/avatar:opacity-100 group-focus-visible/avatar:opacity-100`}
        >
          <ZoomIn className="h-3.5 w-3.5 drop-shadow" />
        </span>
      ) : null}
      {showStatusDot && person ? (
        <span
          className={`pointer-events-none absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface ${
            person.is_living ? 'bg-accent' : 'bg-neutral-400'
          }`}
        />
      ) : null}
    </>
  )

  const sharedClasses = `relative inline-flex shrink-0 items-center justify-center p-0 leading-none ${circle ? 'rounded-full' : 'rounded-xl'} border border-black/[0.07] font-mono font-semibold ${
    sizes[size] || sizes.md
  } ${className}`

  if (canPreview) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          lightbox.openPhoto(person)
        }}
        onDoubleClick={(e) => e.stopPropagation()}
        title={`View ${label}'s photo`}
        aria-label={`View photo of ${label}`}
        className={`${sharedClasses} group/avatar cursor-zoom-in transition-[box-shadow,transform] duration-150 hover:ring-2 hover:ring-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
      >
        {innerContent}
      </button>
    )
  }

  return (
    <div style={showImage ? undefined : paletteStyle} className={sharedClasses} aria-hidden={!showImage}>
      {innerContent}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
      {Icon ? (
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-muted text-primary">
          <Icon className="h-5 w-5" />
        </div>
      ) : null}
      <h3 className="mt-4 text-base font-semibold text-text">{title}</h3>
      {description ? <p className="mt-1 max-w-md text-sm text-text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

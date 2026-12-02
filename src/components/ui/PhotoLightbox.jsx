import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, ImagePlus, X } from 'lucide-react'
import { useSession } from '../../features/auth/useSession'
import { useLanguage } from '../../features/i18n/useLanguage'
import { PersonPhotoModal } from '../../features/people/PersonPhotoModal'
import { formatLifespan, getFullName } from '../../lib/format'
import { getPersonPhotoUrl } from '../../lib/storage'
import { PhotoLightboxContext } from './photoLightboxContext'

export function PhotoLightboxProvider({ children }) {
  const [targetPerson, setTargetPerson] = useState(null)
  const [replacePerson, setReplacePerson] = useState(null)
  const { canEdit } = useSession()
  const { isUrdu, t } = useLanguage()

  const openPhoto = useCallback((person) => {
    if (!person?.photo_path) return
    setTargetPerson(person)
  }, [])

  const closePhoto = useCallback(() => {
    setTargetPerson(null)
  }, [])

  const handleOpenReplace = useCallback(() => {
    if (!targetPerson) return
    const nextPerson = targetPerson
    setTargetPerson(null)
    setReplacePerson(nextPerson)
  }, [targetPerson])

  const photoUrl = targetPerson ? getPersonPhotoUrl(targetPerson.photo_path) : null

  useEffect(() => {
    if (!photoUrl) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setTargetPerson(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [photoUrl])

  const subtitleParts = targetPerson
    ? [
        formatLifespan(targetPerson),
        targetPerson.current_city || targetPerson.birth_place || null,
        targetPerson.nickname ? `"${targetPerson.nickname}"` : null,
      ].filter(Boolean)
    : []

  return (
    <PhotoLightboxContext.Provider value={{ openPhoto, closePhoto }}>
      {children}

      {targetPerson && photoUrl ? (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closePhoto()
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-text/30 p-4 backdrop-blur-[1px]"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Photo of ${getFullName(targetPerson)}`}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-7 w-[3.5px] shrink-0 rounded-full"
                  style={{
                    backgroundColor:
                      targetPerson.gender === 'female' ? 'var(--female-bar)' : 'var(--male-bar)',
                  }}
                />
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-text">
                    {getFullName(targetPerson)}
                  </h2>
                  {subtitleParts.length > 0 ? (
                    <p className="truncate font-mono text-xs text-text-muted">
                      {subtitleParts.join(' · ')}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {canEdit ? (
                  <button
                    type="button"
                    onClick={handleOpenReplace}
                    title={t('replacePhoto')}
                    aria-label={`Replace photo of ${getFullName(targetPerson)}`}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-medium text-white transition-colors hover:bg-primary-hover"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span className={`hidden sm:inline ${isUrdu ? 'font-urdu text-xs leading-none' : ''}`}>
                      {t('replacePhoto')}
                    </span>
                  </button>
                ) : null}
                <a
                  href={photoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open image in new tab"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface-muted/50 px-2.5 text-xs font-medium text-text-muted transition-colors hover:border-primary/40 hover:bg-surface-muted hover:text-primary"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className={`hidden sm:inline ${isUrdu ? 'font-urdu text-xs leading-none' : ''}`}>
                    {t('openOriginal')}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={closePhoto}
                  aria-label="Close photo viewer"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="tree-canvas-grid flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
              <div className="overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-md">
                <img
                  src={photoUrl}
                  alt={getFullName(targetPerson)}
                  className="max-h-[70vh] max-w-full rounded-xl object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {replacePerson ? (
        <PersonPhotoModal
          key={`lightbox-replace-${replacePerson.id}`}
          open={Boolean(replacePerson)}
          onClose={() => setReplacePerson(null)}
          person={replacePerson}
        />
      ) : null}
    </PhotoLightboxContext.Provider>
  )
}

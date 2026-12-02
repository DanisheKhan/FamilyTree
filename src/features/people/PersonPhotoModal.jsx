import { useRef, useState } from 'react'
import { Camera, ImagePlus, Trash2 } from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import { getFullName } from '../../lib/format'
import { MAX_COMPRESSED_KB, removePersonPhoto, uploadPersonPhoto } from '../../lib/storage'
import { useLanguage } from '../i18n/useLanguage'
import { usePersonMutations } from './usePersonMutations'

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  return `${(kb / 1024).toFixed(2)} MB`
}

export function PersonPhotoModal({ open, onClose, person }) {
  const { toast } = useToast()
  const { updatePerson } = usePersonMutations()
  const { isUrdu, t } = useLanguage()
  const fileInputRef = useRef(null)
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState(null)

  if (!person) return null

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleResetAndClose = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setSelectedFile(null)
    setPreviewUrl('')
    setProgress(null)
    onClose?.()
  }

  const handleUpload = async () => {
    if (!selectedFile) return
    setSaving(true)
    setProgress(0)
    try {
      const oldPath = person.photo_path
      const nextPath = await uploadPersonPhoto(person.id, selectedFile, {
        onProgress: (pct) => setProgress(Math.round(pct)),
      })
      await updatePerson.mutateAsync({
        id: person.id,
        values: { photo_path: nextPath },
      })
      if (oldPath && oldPath !== nextPath) {
        removePersonPhoto(oldPath).catch(() => {})
      }
      toast({
        title: 'Photo updated',
        description: `${getFullName(person)} (compressed under ${MAX_COMPRESSED_KB} KB)`,
      })
      handleResetAndClose()
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Photo upload failed',
        description: err.message || 'Check file type and permissions.',
      })
    } finally {
      setSaving(false)
      setProgress(null)
    }
  }

  const handleRemovePhoto = async () => {
    if (!person.photo_path) return
    setSaving(true)
    try {
      const oldPath = person.photo_path
      await updatePerson.mutateAsync({
        id: person.id,
        values: { photo_path: null },
      })
      await removePersonPhoto(oldPath).catch(() => {})
      toast({ title: 'Photo removed', description: getFullName(person) })
      handleResetAndClose()
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not remove photo',
        description: err.message,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleResetAndClose}
      maxWidth="max-w-md"
      title={
        <span className={isUrdu ? 'font-urdu text-xl' : ''}>
          {t('portraitFor', { name: getFullName(person) })}
        </span>
      }
      subtitle={
        <span className={isUrdu ? 'font-urdu text-sm' : ''}>
          {t('portraitSubtitle', { kb: MAX_COMPRESSED_KB })}
        </span>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-surface-muted/40 p-6">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={getFullName(person)}
              className="h-24 w-24 rounded-2xl border border-border object-cover object-top shadow-xs"
            />
          ) : (
            <Avatar person={person} size="xl" className="!h-24 !w-24 !rounded-2xl !text-xl" />
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                {selectedFile
                  ? t('chooseAnother')
                  : person.photo_path
                    ? t('replacePhoto')
                    : t('choosePhoto')}
              </span>
            </Button>

            {person.photo_path && !selectedFile ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={handleRemovePhoto}
                className="text-danger hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                  {t('remove')}
                </span>
              </Button>
            ) : null}
          </div>

          {selectedFile ? (
            <p className="text-center text-xs text-text-muted">
              Selected: <span className="font-medium text-text">{selectedFile.name}</span>{' '}
              ({formatFileSize(selectedFile.size)}) · &lt; {MAX_COMPRESSED_KB} KB
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={handleResetAndClose} disabled={saving}>
            <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>{t('cancel')}</span>
          </Button>
          <Button onClick={handleUpload} disabled={!selectedFile || saving}>
            <Camera className="h-4 w-4" />
            <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
              {saving
                ? progress != null && progress < 100
                  ? `${progress}%...`
                  : t('uploading')
                : t('savePhoto')}
            </span>
          </Button>
        </div>
      </div>
    </Modal>
  )
}

import { useRef, useState } from 'react'
import { Camera, ImagePlus, Trash2 } from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import { getFullName } from '../../lib/format'
import { removePersonPhoto, uploadPersonPhoto } from '../../lib/storage'
import { usePersonMutations } from './usePersonMutations'

export function PersonPhotoModal({ open, onClose, person }) {
  const { toast } = useToast()
  const { updatePerson } = usePersonMutations()
  const fileInputRef = useRef(null)
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [saving, setSaving] = useState(false)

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
    onClose?.()
  }

  const handleUpload = async () => {
    if (!selectedFile) return
    setSaving(true)
    try {
      const oldPath = person.photo_path
      const nextPath = await uploadPersonPhoto(person.id, selectedFile)
      await updatePerson.mutateAsync({
        id: person.id,
        values: { photo_path: nextPath },
      })
      if (oldPath && oldPath !== nextPath) {
        removePersonPhoto(oldPath).catch(() => {})
      }
      toast({ title: 'Photo updated', description: getFullName(person) })
      handleResetAndClose()
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Photo upload failed',
        description: err.message || 'Check file type, size (max 5 MB), and permissions.',
      })
    } finally {
      setSaving(false)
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
      title={`Portrait for ${getFullName(person)}`}
      subtitle="Upload a portrait photo (JPG, PNG, WebP, or GIF up to 5 MB)."
    >
      <div className="space-y-5">
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-surface-muted/40 p-6">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={getFullName(person)}
              className="h-24 w-24 rounded-2xl border border-border object-cover shadow-xs"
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
              <span>{selectedFile ? 'Choose Another' : person.photo_path ? 'Replace Photo' : 'Choose Photo'}</span>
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
                <span>Remove</span>
              </Button>
            ) : null}
          </div>

          {selectedFile ? (
            <p className="text-xs text-text-muted">
              Selected: <span className="font-medium text-text">{selectedFile.name}</span>
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={handleResetAndClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleUpload} disabled={!selectedFile || saving}>
            <Camera className="h-4 w-4" />
            <span>{saving ? 'Uploading...' : 'Save Photo'}</span>
          </Button>
        </div>
      </div>
    </Modal>
  )
}

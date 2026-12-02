import { supabase } from './supabase'

export const PERSON_PHOTOS_BUCKET = 'person-photos'
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const MAX_FILE_BYTES = 5 * 1024 * 1024

export function getPersonPhotoUrl(photoPath) {
  if (!photoPath) return null
  if (photoPath.startsWith('http://') || photoPath.startsWith('https://')) {
    return photoPath
  }
  const { data } = supabase.storage.from(PERSON_PHOTOS_BUCKET).getPublicUrl(photoPath)
  return data?.publicUrl || null
}

async function optimizePortraitFile(file) {
  if (typeof document === 'undefined' || file.type === 'image/gif') {
    return file
  }
  try {
    const objectUrl = URL.createObjectURL(file)
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = objectUrl
    })
    URL.revokeObjectURL(objectUrl)

    const maxDim = 512
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
    const targetW = Math.max(1, Math.round(img.width * scale))
    const targetH = Math.max(1, Math.round(img.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(img, 0, 0, targetW, targetH)

    const blob = await new Promise((resolve) =>
      canvas.toBlob((res) => resolve(res), 'image/webp', 0.86),
    )
    if (!blob) return file
    return new File([blob], 'portrait.webp', { type: 'image/webp' })
  } catch {
    return file
  }
}

export async function uploadPersonPhoto(personId, file) {
  if (!file) throw new Error('Select an image file first.')
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Unsupported format. Upload a JPG, PNG, WebP, or GIF image.')
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Image must be smaller than 5 MB.')
  }

  const processed = await optimizePortraitFile(file)
  const ext =
    processed.type === 'image/webp'
      ? 'webp'
      : processed.type === 'image/png'
        ? 'png'
        : processed.type === 'image/gif'
          ? 'gif'
          : 'jpg'

  const filePath = `portraits/${personId}-${Date.now()}.${ext}`
  const { data, error } = await supabase.storage
    .from(PERSON_PHOTOS_BUCKET)
    .upload(filePath, processed, {
      cacheControl: '3600',
      upsert: true,
      contentType: processed.type,
    })

  if (error) throw error
  return data.path
}

export async function removePersonPhoto(photoPath) {
  if (!photoPath || photoPath.startsWith('http')) return
  await supabase.storage.from(PERSON_PHOTOS_BUCKET).remove([photoPath])
}

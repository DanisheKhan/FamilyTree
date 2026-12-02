import imageCompression from 'browser-image-compression'
import { supabase } from './supabase'

export const PERSON_PHOTOS_BUCKET = 'person-photos'
export const MAX_COMPRESSED_KB = 300
export const MAX_COMPRESSED_BYTES = MAX_COMPRESSED_KB * 1024
export const MAX_RAW_UPLOAD_MB = 25
const MAX_RAW_UPLOAD_BYTES = MAX_RAW_UPLOAD_MB * 1024 * 1024
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

const MIME_TO_EXT = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/jpeg': 'jpg',
}

export function getPersonPhotoUrl(photoPath) {
  if (!photoPath) return null
  if (photoPath.startsWith('http://') || photoPath.startsWith('https://')) {
    return photoPath
  }
  const { data } = supabase.storage.from(PERSON_PHOTOS_BUCKET).getPublicUrl(photoPath)
  return data?.publicUrl || null
}

/** Compresses any portrait image below 300 KB using browser-image-compression. */
export async function compressPersonPhoto(file, { onProgress } = {}) {
  if (!file) throw new Error('Select an image file first.')
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Unsupported format. Upload a JPG, PNG, WebP, or GIF image.')
  }
  if (file.size > MAX_RAW_UPLOAD_BYTES) {
    throw new Error(`Image must be smaller than ${MAX_RAW_UPLOAD_MB} MB before compression.`)
  }

  // Target slightly under 300 KB so container/header overhead never pushes the output over the cap.
  let compressed = await imageCompression(file, {
    maxSizeMB: 290 / 1024,
    maxWidthOrHeight: 1024,
    useWebWorker: false,
    maxIteration: 15,
    initialQuality: 0.85,
    fileType: 'image/webp',
    onProgress,
  })

  if (compressed.size >= MAX_COMPRESSED_BYTES) {
    compressed = await imageCompression(compressed, {
      maxSizeMB: 240 / 1024,
      maxWidthOrHeight: 640,
      useWebWorker: false,
      maxIteration: 20,
      initialQuality: 0.78,
      fileType: 'image/jpeg',
    })
  }

  const resolvedType = compressed.type && MIME_TO_EXT[compressed.type] ? compressed.type : 'image/jpeg'
  const ext = MIME_TO_EXT[resolvedType] || 'jpg'
  const normalized = new File([compressed], `portrait.${ext}`, {
    type: resolvedType,
    lastModified: Date.now(),
  })

  if (normalized.size >= MAX_COMPRESSED_BYTES) {
    throw new Error(`Could not compress image under ${MAX_COMPRESSED_KB} KB. Please pick a smaller image.`)
  }

  return normalized
}

export async function uploadPersonPhoto(personId, file, { onProgress } = {}) {
  const compressed = await compressPersonPhoto(file, { onProgress })
  const ext = MIME_TO_EXT[compressed.type] || 'jpg'
  const filePath = `portraits/${personId}-${Date.now()}.${ext}`

  const { data, error } = await supabase.storage
    .from(PERSON_PHOTOS_BUCKET)
    .upload(filePath, compressed, {
      cacheControl: '3600',
      upsert: true,
      contentType: compressed.type,
    })

  if (error) throw error
  return data.path
}

export async function removePersonPhoto(photoPath) {
  if (!photoPath || photoPath.startsWith('http')) return
  await supabase.storage.from(PERSON_PHOTOS_BUCKET).remove([photoPath])
}

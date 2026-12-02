import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockImageCompression = vi.fn()
const mockUpload = vi.fn()

vi.mock('browser-image-compression', () => ({
  default: (...args) => mockImageCompression(...args),
}))

vi.mock('./supabase', () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: (...args) => mockUpload(...args),
        getPublicUrl: (path) => ({ data: { publicUrl: `https://example.com/${path}` } }),
        remove: vi.fn().mockResolvedValue({ error: null }),
      }),
    },
  },
}))

const { compressPersonPhoto, uploadPersonPhoto, MAX_COMPRESSED_BYTES, MAX_COMPRESSED_KB } = await import(
  './storage'
)

describe('person photo compression & upload', () => {
  beforeEach(() => {
    mockImageCompression.mockReset()
    mockUpload.mockReset()
  })

  it('compresses every uploaded image below 300 KB via browser-image-compression', async () => {
    const rawFile = new File([new Uint8Array(600 * 1024)], 'ancestor.jpg', { type: 'image/jpeg' })
    const compressedBlob = new File([new Uint8Array(120 * 1024)], 'ancestor.jpg', {
      type: 'image/webp',
    })
    mockImageCompression.mockResolvedValueOnce(compressedBlob)
    mockUpload.mockResolvedValueOnce({ data: { path: 'portraits/p1-123.webp' }, error: null })

    const uploadedPath = await uploadPersonPhoto('p1', rawFile)

    expect(uploadedPath).toBe('portraits/p1-123.webp')
    expect(mockImageCompression).toHaveBeenCalledTimes(1)
    const [passedFile, options] = mockImageCompression.mock.calls[0]
    expect(passedFile).toBe(rawFile)
    expect(options.maxSizeMB).toBeLessThan(MAX_COMPRESSED_KB / 1024)
    expect(options.useWebWorker).toBe(false)
    expect(options.fileType).toBe('image/webp')

    expect(mockUpload).toHaveBeenCalledTimes(1)
    const [storagePath, uploadedFile, uploadOpts] = mockUpload.mock.calls[0]
    expect(storagePath).toMatch(/^portraits\/p1-\d+\.webp$/)
    expect(uploadedFile.size).toBeLessThan(MAX_COMPRESSED_BYTES)
    expect(uploadOpts.contentType).toBe('image/webp')
  })

  it('runs a stricter JPEG fallback pass if initial compression remains 300 KB or larger', async () => {
    const rawFile = new File([new Uint8Array(2 * 1024 * 1024)], 'large.png', { type: 'image/png' })
    const firstPass = new File([new Uint8Array(320 * 1024)], 'large.png', { type: 'image/png' })
    const secondPass = new File([new Uint8Array(180 * 1024)], 'large.jpg', { type: 'image/jpeg' })

    mockImageCompression.mockResolvedValueOnce(firstPass).mockResolvedValueOnce(secondPass)

    const result = await compressPersonPhoto(rawFile)

    expect(mockImageCompression).toHaveBeenCalledTimes(2)
    expect(mockImageCompression.mock.calls[1][1]).toMatchObject({
      maxWidthOrHeight: 640,
      fileType: 'image/jpeg',
      useWebWorker: false,
    })
    expect(result.name).toBe('portrait.jpg')
    expect(result.type).toBe('image/jpeg')
    expect(result.size).toBeLessThan(MAX_COMPRESSED_BYTES)
  })

  it('rejects unsupported file formats and images that cannot compress under 300 KB', async () => {
    const pdfFile = new File([new Uint8Array(100)], 'doc.pdf', { type: 'application/pdf' })
    await expect(compressPersonPhoto(pdfFile)).rejects.toThrow(/Unsupported format/i)

    const rawFile = new File([new Uint8Array(500 * 1024)], 'huge.png', { type: 'image/png' })
    const stillTooBig = new File([new Uint8Array(310 * 1024)], 'huge.jpg', { type: 'image/jpeg' })
    mockImageCompression.mockResolvedValueOnce(stillTooBig).mockResolvedValueOnce(stillTooBig)

    await expect(compressPersonPhoto(rawFile)).rejects.toThrow(/under 300 KB/i)
  })
})

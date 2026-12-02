import { createContext, useContext } from 'react'

export const PhotoLightboxContext = createContext(null)

export function usePhotoLightbox() {
  return useContext(PhotoLightboxContext)
}

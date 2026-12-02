import { createContext, useContext } from 'react'
import { getUiText } from './translations'

export const LanguageContext = createContext(null)

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (ctx) return ctx
  return {
    language: 'en',
    setLanguage: () => {},
    isUrdu: false,
    isHindi: false,
    t: (key, vars) => getUiText('en', key, vars),
  }
}

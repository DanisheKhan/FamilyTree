import { useCallback, useEffect, useMemo, useState } from 'react'
import { getUiText } from './translations'
import { LanguageContext } from './useLanguage'

const STORAGE_KEY = 'khan_family_language'
const VALID_LANGS = new Set(['en', 'hi', 'ur'])

function readInitialLanguage() {
  if (typeof window === 'undefined') return 'en'
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved && VALID_LANGS.has(saved)) return saved
  } catch {
    // Ignore storage access restrictions
  }
  return 'en'
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readInitialLanguage)

  const setLanguage = useCallback((next) => {
    if (!VALID_LANGS.has(next)) return
    setLanguageState(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage write errors
    }
  }, [])

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language
    }
  }, [language])

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      isUrdu: language === 'ur',
      isHindi: language === 'hi',
      t: (key, vars) => getUiText(language, key, vars),
    }),
    [language, setLanguage],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

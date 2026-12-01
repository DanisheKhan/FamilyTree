import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

export function useSession() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useSession must be used inside <AuthProvider>')
  }
  return ctx
}

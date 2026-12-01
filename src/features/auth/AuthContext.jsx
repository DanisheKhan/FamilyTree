import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { AuthContext } from './useSession'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  async function loadProfile(userId) {
    if (!userId) {
      setProfile(null)
      return null
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('user_id, email, display_name, role, person_id')
      .eq('user_id', userId)
      .maybeSingle()

    if (error) {
      console.error('Failed to fetch profile:', error)
      setProfile(null)
      return null
    }
    setProfile(data)
    return data
  }

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      const nextSession = data?.session ?? null
      setSession(nextSession)
      await loadProfile(nextSession?.user?.id ?? null)
      if (active) setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession ?? null)
      if (!nextSession?.user?.id) {
        setProfile(null)
        setLoading(false)
        return
      }
      loadProfile(nextSession.user.id).finally(() => {
        if (active) setLoading(false)
      })
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo(() => {
    const user = session?.user ?? null
    const role = user ? profile?.role ?? 'viewer' : 'guest'
    const canEdit = role === 'editor' || role === 'admin'
    const isAdmin = role === 'admin'

    return {
      session,
      user,
      profile,
      role,
      canEdit,
      isAdmin,
      loading,
      refreshProfile: () => loadProfile(user?.id ?? null),
      signIn: (email, password) =>
        supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        }),
      signOut: () => supabase.auth.signOut(),
    }
  }, [session, profile, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

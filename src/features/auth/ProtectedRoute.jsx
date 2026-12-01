import { Link, Navigate, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useSession } from './useSession'

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, role, loading } = useSession()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="rounded-2xl border border-border bg-surface px-6 py-4 text-sm text-text-muted shadow-xs">
          Checking access permissions...
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <div className="rounded-2xl border border-border bg-surface p-8 shadow-xs">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-muted text-danger">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <p className="eyebrow mt-5">ACCESS RESTRICTED</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-text">
            Permission required
          </h2>
          <p className="mt-2 text-sm text-text-muted">
            Your account currently has <span className="font-mono font-medium text-text">{role}</span>{' '}
            access. Only authorized family editors or admins can open this page.
          </p>
          <div className="mt-6">
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
            >
              Back to Family Tree
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return children
}

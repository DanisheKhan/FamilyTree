import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Lock } from 'lucide-react'
import { useLanguage } from '../i18n/useLanguage'
import { useSession } from './useSession'

const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export function LoginPage() {
  const { user, loading, signIn } = useSession()
  const { isUrdu, t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState('')

  const from = location.state?.from?.pathname || '/'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  if (!loading && user) {
    return <Navigate to={from} replace />
  }

  const onSubmit = async (values) => {
    setServerError('')
    const { error } = await signIn(values.email, values.password)
    if (error) {
      setServerError(error.message || 'Invalid email or password.')
      return
    }
    navigate(from, { replace: true })
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-bg px-4 py-8 sm:py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-sm font-bold tracking-tight text-white">
            KF
          </div>
          <div>
            <div className={`text-base font-semibold text-text ${isUrdu ? 'font-urdu text-lg leading-none' : ''}`}>
              {t('brandName')}
            </div>
            <div className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
              {t('brandSubtitle')}
            </div>
          </div>
        </div>

        <div className="mt-7 border-t border-border pt-6">
          <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
            {t('loginInviteOnly')}
          </p>
          <h1 className={`mt-1.5 text-2xl font-bold tracking-tight text-text ${isUrdu ? 'font-urdu text-3xl' : ''}`}>
            {t('loginTitle')}
          </h1>
          <p className={`mt-1.5 text-sm text-text-muted ${isUrdu ? 'font-urdu text-base' : ''}`}>
            {t('loginSubtitle')}
          </p>
        </div>

        {serverError ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-danger/25 bg-danger/5 px-3.5 py-2.5 text-sm text-danger"
          >
            {serverError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className={`block text-sm font-medium text-text ${isUrdu ? 'font-urdu text-base' : ''}`}>
              {t('emailLabel')}
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
              {...register('email')}
            />
            {errors.email ? (
              <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="login-password" className={`block text-sm font-medium text-text ${isUrdu ? 'font-urdu text-base' : ''}`}>
              {t('passwordLabel')}
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
              {...register('password')}
            />
            {errors.password ? (
              <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span className={isUrdu ? 'font-urdu text-base leading-none' : ''}>
              {isSubmitting ? t('signingIn') : t('signIn')}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 border-t border-border pt-4 text-center">
          <Link
            to="/"
            className={`text-sm font-medium text-accent transition-colors hover:text-primary ${isUrdu ? 'font-urdu text-base' : ''}`}
          >
            {t('viewWithoutSignIn')}
          </Link>
        </div>
      </div>
    </div>
  )
}

import { forwardRef } from 'react'

export function Field({ label, htmlFor, error, hint, required, children }) {
  return (
    <div>
      {label ? (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-text">
          {label}
          {required ? <span className="ml-0.5 text-danger">*</span> : null}
        </label>
      ) : null}
      <div className={label ? 'mt-1.5' : ''}>{children}</div>
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-text-muted">{hint}</p> : null}
    </div>
  )
}

const inputBase =
  'rounded-xl border border-border bg-surface text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none disabled:bg-surface-muted disabled:text-text-muted'

const inputSizes = {
  sm: 'h-9 px-3 py-1.5 text-xs',
  md: 'h-10 px-3.5 py-2 text-sm',
}

export const Input = forwardRef(function Input(
  { className = '', size = 'md', fullWidth = true, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={`${fullWidth ? 'w-full' : 'w-auto'} ${inputBase} ${inputSizes[size] || inputSizes.md} ${className}`}
      {...props}
    />
  )
})

export const Select = forwardRef(function Select(
  { className = '', size = 'md', fullWidth = true, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={`${fullWidth ? 'w-full' : 'w-auto'} ${inputBase} ${inputSizes[size] || inputSizes.md} ${className}`}
      {...props}
    >
      {children}
    </select>
  )
})

export const Textarea = forwardRef(function Textarea({ className = '', rows = 3, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={`w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none disabled:bg-surface-muted disabled:text-text-muted ${className}`}
      {...props}
    />
  )
})

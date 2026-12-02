import {
  Children,
  Fragment,
  forwardRef,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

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

function extractOptionText(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractOptionText).join('')
  if (isValidElement(node)) return extractOptionText(node.props?.children)
  return ''
}

function parseSelectOptions(children) {
  const options = []
  const visit = (nodes) => {
    for (const child of Children.toArray(nodes)) {
      if (!isValidElement(child)) continue
      if (child.type === Fragment) {
        visit(child.props.children)
      } else if (child.type === 'option') {
        const label = extractOptionText(child.props.children).trim()
        const rawVal = child.props.value !== undefined ? child.props.value : label
        options.push({
          value: String(rawVal),
          label,
          disabled: Boolean(child.props.disabled),
        })
      }
    }
  }
  visit(children)
  return options
}

export const Select = forwardRef(function Select(
  {
    className = '',
    size = 'md',
    fullWidth = true,
    children,
    value,
    defaultValue,
    disabled = false,
    id,
    name,
    onChange,
    onBlur,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...restProps
  },
  ref,
) {
  const options = useMemo(() => parseSelectOptions(children), [children])
  const [open, setOpen] = useState(false)
  const [menuStyle, setMenuStyle] = useState(null)
  const [menuDir, setMenuDir] = useState('ltr')
  const [uncontrolledValue, setUncontrolledValue] = useState(() => {
    if (defaultValue !== undefined) return String(defaultValue)
    return options[0]?.value ?? ''
  })

  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const nativeSelectRef = useRef(null)

  const assignSelectRef = useCallback(
    (node) => {
      nativeSelectRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  const currentValue = value !== undefined ? String(value) : uncontrolledValue
  const selectedOption =
    options.find((opt) => opt.value === currentValue) || options[0] || null

  const computeMenuStyle = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return null
    const rect = trigger.getBoundingClientRect()
    const viewportW = window.innerWidth
    const viewportH = window.innerHeight
    const desiredWidth = Math.max(rect.width, 168)
    const width = Math.min(desiredWidth, viewportW - 24)
    const isRtl =
      window.getComputedStyle(trigger).direction === 'rtl' ||
      Boolean(trigger.closest('[dir="rtl"]'))
    setMenuDir(isRtl ? 'rtl' : 'ltr')

    const left = isRtl
      ? Math.max(12, Math.min(rect.right - width, viewportW - width - 12))
      : Math.min(Math.max(12, rect.left), viewportW - width - 12)

    const spaceBelow = viewportH - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const maxListHeight = 260
    const openUpward = spaceBelow < 160 && spaceAbove > spaceBelow

    return {
      left: `${left}px`,
      minWidth: `${rect.width}px`,
      width: `${width}px`,
      ...(openUpward
        ? {
            bottom: `${viewportH - rect.top + 6}px`,
            maxHeight: `${Math.min(maxListHeight, Math.max(120, spaceAbove))}px`,
          }
        : {
            top: `${rect.bottom + 6}px`,
            maxHeight: `${Math.min(maxListHeight, Math.max(120, spaceBelow))}px`,
          }),
    }
  }, [])

  const openMenu = useCallback(() => {
    if (disabled) return
    setMenuStyle(computeMenuStyle())
    setOpen(true)
  }, [disabled, computeMenuStyle])

  const closeMenu = useCallback(() => {
    setOpen(false)
    onBlur?.({ target: nativeSelectRef.current, type: 'blur' })
  }, [onBlur])

  useEffect(() => {
    if (!open) return undefined

    const handleOutside = (e) => {
      const inTrigger = containerRef.current?.contains(e.target)
      const inMenu = menuRef.current?.contains(e.target)
      if (!inTrigger && !inMenu) {
        closeMenu()
      }
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeMenu()
        triggerRef.current?.focus({ preventScroll: true })
      }
    }
    const handleReposition = () => {
      setMenuStyle(computeMenuStyle())
    }

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [open, closeMenu, computeMenuStyle])

  const handleSelectOption = (nextVal) => {
    const selectEl = nativeSelectRef.current
    if (selectEl) {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')
      descriptor?.set?.call(selectEl, nextVal)
      selectEl.dispatchEvent(new Event('change', { bubbles: true }))
    }
    if (value === undefined) {
      setUncontrolledValue(nextVal)
    }
    setOpen(false)
    triggerRef.current?.focus({ preventScroll: true })
  }

  const handleTriggerKeyDown = (e) => {
    if (disabled) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      if (!open) {
        e.preventDefault()
        openMenu()
      }
    }
  }

  const buttonTextSize = size === 'sm' ? 'text-xs' : 'text-sm'
  const optionTextSize = size === 'sm' ? 'text-xs' : 'text-sm'

  const dropdownMenu =
    open && menuStyle
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            dir={menuDir}
            style={menuStyle}
            className="fixed z-[80] flex flex-col overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-xl"
          >
            <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
              {options.map((opt) => {
                const isSelected = opt.value === currentValue
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onClick={() => handleSelectOption(opt.value)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${optionTextSize} ${
                      opt.disabled
                        ? 'cursor-not-allowed text-text-muted/50'
                        : isSelected
                          ? 'bg-primary/10 font-semibold text-primary'
                          : 'text-text hover:bg-surface-muted'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected ? <Check className="h-3.5 w-3.5 shrink-0 text-primary" /> : null}
                  </button>
                )
              })}
            </div>
          </div>,
          document.body,
        )
      : null

  return (
    <div
      ref={containerRef}
      className={`relative ${fullWidth ? 'w-full' : 'inline-block w-auto'}`}
    >
      {/* Hidden native select preserves label association, react-hook-form refs, and test queries */}
      <select
        ref={assignSelectRef}
        id={id}
        name={name}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        onFocus={() => triggerRef.current?.focus({ preventScroll: true })}
        onChange={(e) => {
          if (value === undefined) setUncontrolledValue(e.target.value)
          onChange?.(e)
        }}
        onBlur={onBlur}
        className="sr-only"
        {...restProps}
      >
        {children}
      </select>

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`flex items-center justify-between gap-2 text-left transition-colors hover:bg-surface-muted/40 ${
          fullWidth ? 'w-full' : 'w-auto'
        } ${inputBase} ${inputSizes[size] || inputSizes.md} ${buttonTextSize} ${
          open ? 'border-primary ring-2 ring-primary/10' : ''
        } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${className}`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : ''}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${
            open ? 'rotate-180 text-primary' : ''
          }`}
        />
      </button>

      {dropdownMenu}
    </div>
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

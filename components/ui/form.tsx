'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

import { sphereColorVars } from '@/lib/ui/sphere-colors'

const inputClass =
  'w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-base text-ink outline-none sm:text-sm transition-colors focus:border-accent disabled:opacity-60'

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string
  htmlFor: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-ink-2"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

export function TextInput(props: React.ComponentProps<'input'>) {
  return <input {...props} className={inputClass} />
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={inputClass} />
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={inputClass} />
}

export function SubmitButton({
  children,
  pendingLabel,
  variant = 'primary',
}: {
  children: ReactNode
  pendingLabel?: string
  variant?: 'primary' | 'secondary'
}) {
  const { pending } = useFormStatus()

  const base =
    'rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60'
  const styles =
    variant === 'primary'
      ? 'bg-accent text-on-accent hover:bg-accent-strong'
      : 'border border-line-strong text-ink-2 hover:bg-sunken'

  return (
    <button type="submit" disabled={pending} className={`${base} ${styles}`}>
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  )
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null

  return (
    <p
      role="alert"
      className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
    >
      {message}
    </p>
  )
}

export function ColorPicker({
  name,
  colors,
  defaultValue,
}: {
  name: string
  colors: readonly string[]
  defaultValue: string
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((color) => (
        <label
          key={color}
          className="relative cursor-pointer"
          title={color}
        >
          <input
            type="radio"
            name={name}
            value={color}
            defaultChecked={color === defaultValue}
            className="peer sr-only"
          />
          <span
            aria-hidden
            style={sphereColorVars(color)}
            className="sphere-bg block size-7 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent"
          />
          <span className="sr-only">{color}</span>
        </label>
      ))}
    </div>
  )
}

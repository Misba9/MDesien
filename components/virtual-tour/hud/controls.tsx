'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const glass = 'border border-ivory/15 bg-espresso/70 text-ivory backdrop-blur-md'

export function IconButton({
  label,
  active,
  className,
  children,
  ...rest
}: { label: string; active?: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        'pointer-events-auto inline-flex size-11 shrink-0 items-center justify-center outline-none transition-colors duration-200',
        'hover:bg-ivory/15 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ivory',
        active && 'bg-ivory text-espresso hover:bg-ivory',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[10px] uppercase tracking-[0.24em] text-ivory/60', className)}>{children}</p>
}

export function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="tabular-nums text-ivory/60">{value.toFixed(1)}×</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 h-5 w-full accent-[#c79a56]"
      />
    </label>
  )
}

export function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex border border-ivory/20">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-10 flex-1 px-2 text-xs outline-none transition-colors focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ivory',
            o.value === value ? 'bg-ivory text-espresso' : 'hover:bg-ivory/10',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

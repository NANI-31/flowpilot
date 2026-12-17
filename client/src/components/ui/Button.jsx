import { cn } from '@/lib/cn'

const VARIANTS = {
  primary: 'bg-accent-strong text-white hover:bg-indigo-500 border border-indigo-400/20 shadow-xs',
  secondary: 'bg-elevated text-ink border border-line hover:bg-zinc-800',
  ghost: 'bg-transparent text-ink-muted hover:bg-elevated hover:text-ink border border-transparent',
  danger: 'bg-rose-600 text-white hover:bg-rose-500 border border-transparent',
  success: 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400 border border-transparent',
}

const SIZES = {
  sm: 'h-9 px-3.5 text-xs rounded-lg',
  md: 'h-10 px-4 text-sm rounded-lg',
  lg: 'h-11 px-5 text-base rounded-xl',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-1.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

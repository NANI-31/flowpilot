import { cn } from '@/lib/cn'

const TONES = {
  slate: 'border-zinc-700/80 bg-zinc-800/70 text-zinc-300',
  indigo: 'border-indigo-500/35 bg-indigo-500/12 text-indigo-300',
  sky: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  rose: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
}

export function Badge({ tone = 'slate', className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-medium',
        TONES[tone] || TONES.slate,
        className,
      )}
    >
      {children}
    </span>
  )
}

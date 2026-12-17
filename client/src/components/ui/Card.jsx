import { cn } from '@/lib/cn'

export function Card({ className, children, ...props }) {
  return (
    <div
      className={cn('rounded-xl border border-line bg-surface p-5', className)}
      {...props}
    >
      {children}
    </div>
  )
}

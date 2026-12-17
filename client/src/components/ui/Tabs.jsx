import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cn } from '@/lib/cn'

export const Tabs = TabsPrimitive.Root

export function TabsList({ className, children }) {
  return (
    <TabsPrimitive.List
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-canvas p-1',
        className,
      )}
    >
      {children}
    </TabsPrimitive.List>
  )
}

export function TabsTrigger({ value, className, children }) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      className={cn(
        'cursor-pointer rounded-lg px-3.5 py-2 text-sm font-semibold text-ink-muted transition data-[state=active]:bg-elevated data-[state=active]:text-accent',
        className,
      )}
    >
      {children}
    </TabsPrimitive.Trigger>
  )
}

export const TabsContent = TabsPrimitive.Content

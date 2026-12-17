import { Card } from '@/components/ui/Card'

function MeterBar({ label, used, limit }) {
  const safeLimit = Math.max(Number(limit) || 1, 1)
  const safeUsed = Number(used) || 0
  const pct = Math.min(100, Math.round((safeUsed / safeLimit) * 100))
  const barTone =
    pct >= 95 ? 'bg-rose-400' : pct >= 75 ? 'bg-amber-400' : 'bg-accent'

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="text-ink-muted">{label}</span>
        <span className="font-mono font-semibold text-ink">
          {safeUsed} / {safeLimit}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div className={`h-full rounded-full transition-all ${barTone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function BudgetMeter({ stepsUsed, toolCallsUsed, tokensUsed, budget }) {
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-ink">Execution Budget Caps</h2>
        <span className="font-mono text-xs text-ink-muted">Loop & Cost Guard</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <MeterBar label="Graph Steps" used={stepsUsed} limit={budget?.max_steps ?? 8} />
        <MeterBar label="Tool Calls" used={toolCallsUsed} limit={budget?.max_tool_calls ?? 6} />
        <MeterBar label="LLM Tokens" used={tokensUsed} limit={budget?.max_tokens ?? 12000} />
      </div>
    </Card>
  )
}

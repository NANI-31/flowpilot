import { Cpu, KeyRound, Lock, ShieldCheck, Zap } from 'lucide-react'

const GUARANTEES = [
  {
    icon: Lock,
    title: 'Deterministic Tool Allowlists',
    desc: 'Every LLM-proposed tool call is checked outside the model against tenant policies and Pydantic v2 schemas.',
  },
  {
    icon: ShieldCheck,
    title: 'Restart-Safe HITL Checkpoints',
    desc: 'Sensitive side effects pause at awaiting_approval and resume cleanly from MongoDB checkpoints.',
  },
  {
    icon: KeyRound,
    title: 'SHA-256 Idempotency Keys',
    desc: 'Replays and retries reuse cached tool outputs so emails and CRM mutations never duplicate.',
  },
  {
    icon: Cpu,
    title: 'Hard Execution Budgets',
    desc: 'Configurable max_steps, max_tool_calls, and max_tokens prevent runaway agent loops.',
  },
]

export function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen bg-canvas text-ink lg:grid-cols-12">
      <div className="studio-grid hidden flex-col justify-between border-r border-line bg-surface p-10 lg:col-span-6 lg:flex">
        <div>
          <div className="inline-flex items-center gap-2.5 rounded-xl border border-line bg-canvas px-3 py-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-strong text-white">
              <Zap className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight">FlowPilot Studio</span>
          </div>

          <h1 className="mt-8 text-4xl font-bold tracking-tight text-ink">
            Governed Agentic AI Workflow Orchestration
          </h1>
          <p className="mt-3 max-w-lg text-base leading-relaxed text-ink-muted">
            Built on a single stateful LangGraph orchestrator where the LLM proposes structured
            plans and deterministic Python policies authorize every external action.
          </p>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          {GUARANTEES.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="rounded-xl border border-line bg-canvas/90 p-4"
              >
                <Icon className="h-5 w-5 text-accent" />
                <h2 className="mt-2.5 text-sm font-semibold text-ink">{item.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.desc}</p>
              </div>
            )
          })}
        </div>

        <div className="font-mono text-xs text-zinc-500">
          FastAPI · LangGraph · Instructor · Pydantic v2 · MongoDB Atlas
        </div>
      </div>

      <div className="flex items-center justify-center px-4 py-12 lg:col-span-6">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  )
}

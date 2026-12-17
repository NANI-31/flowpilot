import { CheckCircle2, Cpu, FileCheck2, Lock, Play, ShieldAlert, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/cn'

const GRAPH_NODES = [
  {
    id: 'validate_input',
    label: '01 · Validate Input',
    sub: 'Sanitize & guard',
    icon: ShieldCheck,
  },
  {
    id: 'plan_steps',
    label: '02 · Plan Steps',
    sub: 'Instructor schema',
    icon: Cpu,
  },
  {
    id: 'check_policy',
    label: '03 · Policy & Budget',
    sub: 'Allowlist + RBAC',
    icon: Lock,
  },
  {
    id: 'hitl_gate',
    label: '04 · HITL Gate',
    sub: 'Checkpoint pause',
    icon: ShieldAlert,
  },
  {
    id: 'execute_tool',
    label: '05 · Execute Tool',
    sub: 'Idempotent run',
    icon: Play,
  },
  {
    id: 'verify_step',
    label: '06 · Verify & Loop',
    sub: 'Step check',
    icon: CheckCircle2,
  },
  {
    id: 'finalize_report',
    label: '07 · Finalize',
    sub: 'Audit & report',
    icon: FileCheck2,
  },
]

function resolveNodeVisualState(nodeId, steps = [], executionStatus = '') {
  if (nodeId === 'hitl_gate') {
    if (executionStatus === 'awaiting_approval') return 'paused'
    if (executionStatus === 'rejected') return 'blocked'
    const hadPause = steps.some((s) => s.status === 'awaiting_approval')
    if (hadPause && executionStatus === 'completed') return 'done'
    return 'idle'
  }

  const matching = steps.filter((s) => s.node_name === nodeId)
  if (matching.length === 0) return 'idle'
  const last = matching[matching.length - 1]
  if (last.status === 'blocked' || last.status === 'failed') return 'blocked'
  if (last.status === 'halted_budget') return 'paused'
  if (last.status === 'cached') return 'cached'
  return 'done'
}

const NODE_STYLES = {
  idle: 'border-line bg-surface/90 text-ink-muted hover:border-zinc-600',
  done: 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200',
  cached: 'border-sky-500/45 bg-sky-500/10 text-sky-200',
  paused: 'border-amber-500/60 bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/30',
  blocked: 'border-rose-500/60 bg-rose-500/15 text-rose-200 ring-1 ring-rose-500/30',
}

export function LangGraphDiagram({
  steps = [],
  executionStatus = '',
  approvalRequiredTools = [],
  selectedNode = '',
  onSelectNode,
}) {
  return (
    <div className="studio-grid rounded-xl border border-line bg-canvas p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-accent" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
            LangGraph StateGraph Topology
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Executed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> HITL / Budget
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-400" /> Blocked
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {GRAPH_NODES.map((node, index) => {
          const Icon = node.icon
          const visualState = resolveNodeVisualState(node.id, steps, executionStatus)
          const isGateConfigured =
            node.id === 'hitl_gate' && approvalRequiredTools.length > 0 && visualState === 'idle'
          const activeBorder =
            selectedNode && selectedNode === node.id ? 'ring-2 ring-accent' : ''

          return (
            <div key={node.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectNode && onSelectNode(node.id)}
                className={cn(
                  'group flex min-w-[158px] cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition',
                  isGateConfigured
                    ? 'border-amber-500/35 bg-amber-500/8 text-amber-200'
                    : NODE_STYLES[visualState],
                  activeBorder,
                )}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs font-semibold">{node.label}</div>
                  <div className="truncate text-xs opacity-75">
                    {isGateConfigured
                      ? `Gates: ${approvalRequiredTools.length} tool`
                      : node.sub}
                  </div>
                </div>
              </button>

              {index < GRAPH_NODES.length - 1 ? (
                <span className="hidden font-mono text-xs text-zinc-600 sm:inline">→</span>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

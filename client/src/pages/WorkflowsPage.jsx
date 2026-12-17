import { GitBranch, Play, Plus, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { EmptyState } from '@/components/common/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { LangGraphDiagram } from '@/components/workflows/LangGraphDiagram'
import { RunWorkflowModal } from '@/components/workflows/RunWorkflowModal'
import { WorkflowFormModal } from '@/components/workflows/WorkflowFormModal'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/cn'
import { fetchWorkflows } from '@/store/slices/workflowsSlice'

export function WorkflowsPage() {
  const dispatch = useDispatch()
  const { user } = useAuth()
  const { items, loading, error } = useSelector((state) => state.workflows)

  const [selectedId, setSelectedId] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [runTarget, setRunTarget] = useState(null)

  const canAuthor = user?.role === 'admin' || user?.role === 'operator'

  useEffect(() => {
    dispatch(fetchWorkflows())
  }, [dispatch])

  const activeWorkflow = items.find((wf) => wf.id === selectedId) || items[0] || null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Workflow Studio</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Select a governed blueprint on the left to inspect its LangGraph topology, policies, and budgets.
          </p>
        </div>
        {canAuthor ? (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Workflow
          </Button>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {loading && items.length === 0 ? (
        <Card className="py-12 text-center text-sm text-ink-muted">Loading workflow blueprints...</Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title="No workflows configured"
          description="Create your first governed AI workflow to begin."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {items.map((wf) => {
              const selected = activeWorkflow?.id === wf.id
              return (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => setSelectedId(wf.id)}
                  className={cn(
                    'w-full cursor-pointer rounded-xl border p-4 text-left transition',
                    selected
                      ? 'border-accent bg-indigo-500/10 ring-1 ring-indigo-500/30'
                      : 'border-line bg-surface hover:border-zinc-700',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="slate">{wf.category}</Badge>
                    <div className="flex items-center gap-1.5">
                      {wf.is_template ? <Badge tone="emerald">Template</Badge> : null}
                      <Badge tone="indigo">v{wf.active_version}</Badge>
                    </div>
                  </div>
                  <h2 className="mt-2.5 text-base font-semibold text-ink">{wf.name}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{wf.description}</p>
                </button>
              )
            })}
          </div>

          {activeWorkflow ? (
            <div className="space-y-5 lg:col-span-8">
              <Card className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="indigo">v{activeWorkflow.active_version}</Badge>
                      <span className="font-mono text-xs text-ink-muted">{activeWorkflow.slug}</span>
                    </div>
                    <h2 className="mt-2 text-2xl font-bold text-ink">{activeWorkflow.name}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                      {activeWorkflow.description}
                    </p>
                  </div>

                  {canAuthor ? (
                    <Button size="lg" onClick={() => setRunTarget(activeWorkflow)}>
                      <Play className="h-4 w-4" />
                      Run Workflow
                    </Button>
                  ) : null}
                </div>

                <LangGraphDiagram
                  approvalRequiredTools={activeWorkflow.approval_required_tools || []}
                />

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-line bg-canvas p-4">
                    <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Tool Allowlist & HITL Gates
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {activeWorkflow.allowed_tools.map((tool) => {
                        const gated = activeWorkflow.approval_required_tools?.includes(tool)
                        return (
                          <Badge
                            key={tool}
                            tone={gated ? 'amber' : 'emerald'}
                            className="font-mono"
                          >
                            {gated ? <ShieldCheck className="h-3 w-3" /> : null}
                            {tool}
                          </Badge>
                        )
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-line bg-canvas p-4">
                    <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Execution Budget Limits
                    </p>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 font-mono text-sm">
                      <div className="rounded-lg border border-line bg-surface px-2.5 py-2">
                        <div className="text-xs text-ink-muted">MAX STEPS</div>
                        <div className="mt-0.5 font-bold text-ink">
                          {activeWorkflow.budget?.max_steps}
                        </div>
                      </div>
                      <div className="rounded-lg border border-line bg-surface px-2.5 py-2">
                        <div className="text-xs text-ink-muted">MAX TOOLS</div>
                        <div className="mt-0.5 font-bold text-ink">
                          {activeWorkflow.budget?.max_tool_calls}
                        </div>
                      </div>
                      <div className="rounded-lg border border-line bg-surface px-2.5 py-2">
                        <div className="text-xs text-ink-muted">MAX TOKENS</div>
                        <div className="mt-0.5 font-bold text-ink">
                          {activeWorkflow.budget?.max_tokens}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {activeWorkflow.step_blueprints?.length > 0 ? (
                  <div className="rounded-xl border border-line bg-canvas p-4">
                    <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Blueprint Sequence
                    </p>
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                      {activeWorkflow.step_blueprints.map((step, index) => (
                        <div
                          key={`${activeWorkflow.id}-${index}`}
                          className="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink"
                        >
                          <span className="font-mono text-xs font-bold text-accent">
                            0{index + 1}
                          </span>
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </Card>
            </div>
          ) : null}
        </div>
      )}

      <WorkflowFormModal open={createOpen} onOpenChange={setCreateOpen} />
      <RunWorkflowModal
        workflow={runTarget}
        open={Boolean(runTarget)}
        onOpenChange={(open) => {
          if (!open) setRunTarget(null)
        }}
      />
    </div>
  )
}

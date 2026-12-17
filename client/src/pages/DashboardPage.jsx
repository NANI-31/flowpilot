import {
  Activity,
  ArrowRight,
  CheckSquare,
  GitBranch,
  Play,
  ShieldAlert,
  Wrench,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router'
import { EmptyState } from '@/components/common/EmptyState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { LangGraphDiagram } from '@/components/workflows/LangGraphDiagram'
import { RunWorkflowModal } from '@/components/workflows/RunWorkflowModal'
import { fetchApprovals } from '@/store/slices/approvalsSlice'
import { fetchExecutions } from '@/store/slices/executionsSlice'
import { fetchToolPolicies } from '@/store/slices/toolsSlice'
import { fetchWorkflows } from '@/store/slices/workflowsSlice'

export function DashboardPage() {
  const dispatch = useDispatch()
  const { items: workflows } = useSelector((state) => state.workflows)
  const { items: executions } = useSelector((state) => state.executions)
  const { items: approvals } = useSelector((state) => state.approvals)
  const { policies } = useSelector((state) => state.tools)

  const [selectedWorkflow, setSelectedWorkflow] = useState(null)

  useEffect(() => {
    dispatch(fetchWorkflows())
    dispatch(fetchExecutions())
    dispatch(fetchApprovals('pending'))
    dispatch(fetchToolPolicies())
  }, [dispatch])

  const totalRuns = executions.length
  const completedRuns = executions.filter((e) => e.status === 'completed').length
  const blockedOrHalted = executions.filter((e) =>
    ['failed', 'halted_budget', 'rejected'].includes(e.status),
  ).length
  const completionRate = totalRuns > 0 ? Math.round((completedRuns / totalRuns) * 100) : 0
  const pendingApprovals = approvals.filter((a) => a.status === 'pending')
  const enabledTools = policies.filter((p) => p.is_enabled).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Control Plane Overview</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Real-time LangGraph orchestration health, HITL checkpoints, and policy enforcement.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/approvals">
            <Button variant="secondary">
              <CheckSquare className="h-3.5 w-3.5 text-amber-400" />
              Approvals ({pendingApprovals.length})
            </Button>
          </Link>
          <Link to="/workflows">
            <Button>
              <GitBranch className="h-3.5 w-3.5" />
              Open Studio
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-ink-muted">
            <span>Total Executions</span>
            <Activity className="h-4 w-4 text-accent" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-ink">{totalRuns}</div>
          <div className="mt-1 text-xs text-ink-muted">{workflows.length} blueprints active</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-ink-muted">
            <span>Completion Rate</span>
            <GitBranch className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-emerald-300">
            {completionRate}%
          </div>
          <div className="mt-1 text-xs text-ink-muted">{completedRuns} completed cleanly</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-ink-muted">
            <span>Pending HITL Gates</span>
            <CheckSquare className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-amber-300">
            {pendingApprovals.length}
          </div>
          <div className="mt-1 text-xs text-ink-muted">Paused awaiting reviewer</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-ink-muted">
            <span>Governance Interventions</span>
            <ShieldAlert className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-rose-300">{blockedOrHalted}</div>
          <div className="mt-1 text-xs text-ink-muted">
            {enabledTools}/{policies.length || 4} tools currently enabled
          </div>
        </Card>
      </div>

      <LangGraphDiagram approvalRequiredTools={['email_draft_send']} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">Quick-Launch Blueprints</h2>
              <Link
                to="/workflows"
                className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
              >
                Studio <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {workflows.length === 0 ? (
              <EmptyState icon={GitBranch} title="No workflows yet" />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {workflows.slice(0, 4).map((wf) => (
                  <div
                    key={wf.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-canvas p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="indigo">v{wf.active_version}</Badge>
                        <span className="font-mono text-xs text-ink-muted">{wf.category}</span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-ink">{wf.name}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                        {wf.description}
                      </p>
                    </div>
                    <Button size="sm" onClick={() => setSelectedWorkflow(wf)}>
                      <Play className="h-3 w-3" />
                      Launch Run
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">Recent Executions</h2>
              <Link
                to="/executions"
                className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
              >
                All Runs <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {executions.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No executions yet"
                description="Launch any blueprint above to inspect live LangGraph execution."
              />
            ) : (
              <div className="divide-y divide-line rounded-xl border border-line bg-canvas">
                {executions.slice(0, 5).map((run) => (
                  <Link
                    key={run.id}
                    to={`/executions/${run.id}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition hover:bg-elevated/50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink">
                        {run.workflow_name}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-ink-muted">
                        {run.steps_used} steps · {run.tool_calls_used} tools · {run.tokens_used} tok
                      </div>
                    </div>
                    <StatusBadge status={run.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">Pending HITL Queue</h2>
              <Link
                to="/approvals"
                className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
              >
                Review Inbox <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {pendingApprovals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line bg-canvas px-4 py-8 text-center text-sm text-ink-muted">
                No workflows waiting on human approval right now.
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingApprovals.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    to="/approvals"
                    className="block rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 transition hover:border-amber-400/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{item.workflow_name}</span>
                      <Badge tone="amber" className="font-mono">
                        {item.tool_name}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-xs text-amber-200/80">{item.risk_reason}</p>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">Tool Governance Posture</h2>
              <Link
                to="/tools"
                className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
              >
                Configure <Wrench className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="space-y-2">
              {policies.map((tool) => (
                <div
                  key={tool.id}
                  className="flex items-center justify-between rounded-lg border border-line bg-canvas px-3 py-2 text-sm"
                >
                  <span className="font-mono text-ink">{tool.tool_name}</span>
                  <div className="flex items-center gap-1.5">
                    {tool.requires_approval ? <Badge tone="amber">HITL</Badge> : null}
                    <Badge tone={tool.is_enabled ? 'emerald' : 'rose'}>
                      {tool.is_enabled ? 'On' : 'Off'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <RunWorkflowModal
        workflow={selectedWorkflow}
        open={Boolean(selectedWorkflow)}
        onOpenChange={(open) => {
          if (!open) setSelectedWorkflow(null)
        }}
      />
    </div>
  )
}

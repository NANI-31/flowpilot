import {
  ArrowLeft,
  CheckSquare,
  KeyRound,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useParams } from 'react-router'
import { StatusBadge } from '@/components/common/StatusBadge'
import { BudgetMeter } from '@/components/executions/BudgetMeter'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs'
import { LangGraphDiagram } from '@/components/workflows/LangGraphDiagram'
import { useAuth } from '@/hooks/useAuth'
import { useExecutionStream } from '@/hooks/useExecutionStream'
import { cn } from '@/lib/cn'
import { fetchExecutionDetail, replayExecution } from '@/store/slices/executionsSlice'

export function ExecutionDetailPage() {
  const { executionId } = useParams()
  const dispatch = useDispatch()
  const { user } = useAuth()
  const { active, loading, replaying, error } = useSelector((state) => state.executions)

  const [selectedStepId, setSelectedStepId] = useState(null)
  const [selectedNodeFilter, setSelectedNodeFilter] = useState('')

  const canOperate = user?.role === 'admin' || user?.role === 'operator'

  useEffect(() => {
    if (executionId) {
      dispatch(fetchExecutionDetail(executionId))
    }
  }, [dispatch, executionId])

  useExecutionStream(executionId, active?.status)

  const handleReplay = async () => {
    if (!executionId) return
    const res = await dispatch(replayExecution({ executionId, wait: false }))
    if (replayExecution.fulfilled.match(res)) {
      dispatch(fetchExecutionDetail(executionId))
    }
  }

  if (loading && (!active || active.id !== executionId)) {
    return (
      <Card className="py-12 text-center text-sm text-ink-muted">
        Loading LangGraph execution trace...
      </Card>
    )
  }

  if (!active || active.id !== executionId) {
    return (
      <Card className="py-10 text-center">
        <p className="text-sm text-rose-300">{error || 'Execution not found.'}</p>
        <Link to="/executions" className="mt-4 inline-block">
          <Button variant="secondary">Back to Executions</Button>
        </Link>
      </Card>
    )
  }

  const steps = active.steps || []
  const filteredSteps = selectedNodeFilter
    ? steps.filter((s) => s.node_name === selectedNodeFilter)
    : steps
  const activeStep =
    filteredSteps.find((s) => s.id === selectedStepId) ||
    filteredSteps[filteredSteps.length - 1] ||
    null

  const canReplay =
    canOperate && !['queued', 'running', 'awaiting_approval'].includes(active.status)

  const handleNodeClick = (nodeId) => {
    if (nodeId === 'hitl_gate') {
      setSelectedNodeFilter('')
      return
    }
    setSelectedNodeFilter((prev) => (prev === nodeId ? '' : nodeId))
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/executions"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-accent"
          >
            <ArrowLeft className="h-4 w-4" />
            All Executions
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold tracking-tight">{active.workflow_name}</h1>
            <Badge tone="indigo">v{active.version}</Badge>
            <StatusBadge status={active.status} />
            {['queued', 'running'].includes(active.status) ? (
              <Badge tone="sky">Live SSE Stream</Badge>
            ) : null}
          </div>
          <p className="mt-1 font-mono text-sm text-ink-muted">run_id: {active.id}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {active.status === 'awaiting_approval' ? (
            <Link to="/approvals">
              <Button>
                <CheckSquare className="h-3.5 w-3.5" />
                Review Approval
              </Button>
            </Link>
          ) : null}

          {canReplay ? (
            <Button variant="secondary" disabled={replaying} onClick={handleReplay}>
              <RotateCcw className="h-3.5 w-3.5" />
              {replaying ? 'Replaying...' : 'Idempotent Replay'}
            </Button>
          ) : null}

          <Button
            variant="ghost"
            onClick={() => dispatch(fetchExecutionDetail(executionId))}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {active.error_message ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {active.error_message}
        </div>
      ) : null}

      <LangGraphDiagram
        steps={steps}
        executionStatus={active.status}
        selectedNode={selectedNodeFilter}
        onSelectNode={handleNodeClick}
      />

      <BudgetMeter
        stepsUsed={active.steps_used}
        toolCallsUsed={active.tool_calls_used}
        tokensUsed={active.tokens_used}
        budget={active.budget}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              Execution Steps ({filteredSteps.length})
            </h2>
            {selectedNodeFilter ? (
              <button
                type="button"
                onClick={() => setSelectedNodeFilter('')}
                className="cursor-pointer font-mono text-xs text-accent hover:underline"
              >
                Clear filter ({selectedNodeFilter})
              </button>
            ) : null}
          </div>

          {filteredSteps.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">
              No steps match this node filter yet.
            </p>
          ) : (
            <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {filteredSteps.map((step, index) => {
                const isSelected = activeStep?.id === step.id
                return (
                  <button
                    key={step.id || index}
                    type="button"
                    onClick={() => setSelectedStepId(step.id)}
                    className={cn(
                      'w-full cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition',
                      isSelected
                        ? 'border-accent bg-indigo-500/10 ring-1 ring-indigo-500/30'
                        : 'border-line bg-canvas hover:border-zinc-700',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 truncate">
                        <span className="font-mono text-xs text-accent">
                          #{String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="truncate font-mono text-sm font-semibold text-ink">
                          {step.node_name}
                        </span>
                      </div>
                      <StatusBadge status={step.status} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-ink-muted">
                      <span className="font-mono">
                        {step.tool_name || `step ${step.step_index}`}
                      </span>
                      <span className="font-mono">{step.duration_ms}ms</span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-7">
          <Tabs defaultValue="step">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <TabsList>
                <TabsTrigger value="step">Step Inspector</TabsTrigger>
                <TabsTrigger value="plan">
                  Planned Steps ({active.plan?.steps?.length || 0})
                </TabsTrigger>
                <TabsTrigger value="report">Final Report</TabsTrigger>
              </TabsList>

              <span className="font-mono text-xs text-ink-muted">
                Customer: {active.input_payload?.customer_code || 'N/A'}
              </span>
            </div>

            <TabsContent value="step" className="mt-4 space-y-4">
              {activeStep ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold text-ink">
                        {activeStep.node_name}
                      </span>
                      {activeStep.tool_name ? (
                        <Badge tone="indigo" className="font-mono">
                          {activeStep.tool_name}
                        </Badge>
                      ) : null}
                    </div>
                    <StatusBadge status={activeStep.status} />
                  </div>

                  {activeStep.idempotency_key ? (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs text-emerald-200">
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>{activeStep.idempotency_key}</span>
                    </div>
                  ) : null}

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                        Input Payload
                      </p>
                      <pre className="mt-1.5 max-h-72 overflow-auto rounded-xl border border-line bg-canvas p-3 font-mono text-xs text-zinc-300">
                        {JSON.stringify(activeStep.input_data || {}, null, 2)}
                      </pre>
                    </div>
                    <div>
                      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                        Output Result
                      </p>
                      <pre className="mt-1.5 max-h-72 overflow-auto rounded-xl border border-line bg-canvas p-3 font-mono text-xs text-zinc-300">
                        {JSON.stringify(activeStep.output_data || {}, null, 2)}
                      </pre>
                    </div>
                  </div>
                </>
              ) : (
                <p className="py-10 text-center text-xs text-ink-muted">
                  Select a step on the left to inspect its payloads.
                </p>
              )}
            </TabsContent>

            <TabsContent value="plan" className="mt-4 space-y-2.5">
              {(active.plan?.steps || []).map((planned) => (
                <div
                  key={planned.step_index}
                  className="rounded-xl border border-line bg-canvas p-3.5 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">
                      0{planned.step_index + 1}. {planned.title}
                    </span>
                    <Badge tone="indigo" className="font-mono">
                      {planned.tool_name}
                    </Badge>
                  </div>
                  <p className="mt-1 text-ink-muted">{planned.rationale}</p>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="report" className="mt-4">
              {active.final_report ? (
                <div className="space-y-3">
                  <p className="text-base font-medium text-emerald-300">
                    {active.final_report.summary}
                  </p>
                  <pre className="max-h-80 overflow-auto rounded-xl border border-line bg-canvas p-3 font-mono text-xs text-zinc-300">
                    {JSON.stringify(active.final_report, null, 2)}
                  </pre>
                </div>
              ) : (
                <p className="py-10 text-center text-xs text-ink-muted">
                  Final report will appear once the workflow reaches finalize_report.
                </p>
              )}
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  )
}

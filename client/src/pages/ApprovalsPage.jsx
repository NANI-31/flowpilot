import { Check, CheckSquare, ExternalLink, RefreshCw, ShieldAlert, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router'
import { EmptyState } from '@/components/common/EmptyState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/cn'
import { decideApproval, fetchApprovals } from '@/store/slices/approvalsSlice'

export function ApprovalsPage() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { items, loading, decidingId, error } = useSelector((state) => state.approvals)

  const [statusFilter, setStatusFilter] = useState('pending')
  const [selectedId, setSelectedId] = useState(null)
  const [note, setNote] = useState('')

  const canDecide = user?.role === 'admin' || user?.role === 'reviewer'

  useEffect(() => {
    dispatch(fetchApprovals(statusFilter))
  }, [dispatch, statusFilter])

  const activeApproval = items.find((a) => a.id === selectedId) || items[0] || null

  const handleDecide = async (decision) => {
    if (!activeApproval) return
    const res = await dispatch(
      decideApproval({ approvalId: activeApproval.id, decision, note, wait: false }),
    )
    if (decideApproval.fulfilled.match(res)) {
      setNote('')
      if (decision === 'approved') {
        navigate(`/executions/${res.payload.execution_id}`)
      }
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">HITL Approval Workbench</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Inspect paused tool arguments and approve or reject before external actions execute.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink outline-none focus:border-accent"
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All</option>
          </select>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => dispatch(fetchApprovals(statusFilter))}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {loading && items.length === 0 ? (
        <Card className="py-12 text-center text-sm text-ink-muted">Loading approvals...</Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No approval checkpoints in this queue"
          description="Paused runs requiring human review appear here with their full proposed tool payload."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {items.map((item) => {
              const isSelected = activeApproval?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    'w-full cursor-pointer rounded-xl border p-3.5 text-left transition',
                    isSelected
                      ? 'border-amber-400/60 bg-amber-500/10 ring-1 ring-amber-500/30'
                      : 'border-line bg-surface hover:border-zinc-700',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="indigo" className="font-mono">
                      {item.tool_name}
                    </Badge>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="mt-2 text-sm font-semibold text-ink">
                    {item.workflow_name || 'Workflow Run'} · Step {item.step_index}
                  </div>
                  <div className="mt-1 truncate text-xs text-ink-muted">{item.risk_reason}</div>
                </button>
              )
            })}
          </div>

          {activeApproval ? (
            <Card className="space-y-5 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="amber">
                      <ShieldAlert className="h-3 w-3" />
                      Checkpoint Gate
                    </Badge>
                    <Badge tone="indigo" className="font-mono">
                      {activeApproval.tool_name}
                    </Badge>
                    <StatusBadge status={activeApproval.status} />
                  </div>
                  <h2 className="mt-2.5 text-xl font-bold text-ink">
                    {activeApproval.workflow_name || 'Workflow Execution'} · Step{' '}
                    {activeApproval.step_index}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">{activeApproval.risk_reason}</p>
                </div>

                <Link
                  to={`/executions/${activeApproval.execution_id}`}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
                >
                  Open Execution Trace <ExternalLink className="h-4 w-4" />
                </Link>
              </div>

              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Proposed Tool Arguments (Pydantic-Validated)
                </p>
                <pre className="mt-2 max-h-72 overflow-auto rounded-xl border border-line bg-canvas p-4 font-mono text-sm text-zinc-200">
                  {JSON.stringify(activeApproval.proposed_args || {}, null, 2)}
                </pre>
              </div>

              {activeApproval.status === 'pending' ? (
                canDecide ? (
                  <div className="space-y-3 border-t border-line pt-4">
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Reviewer audit note (recorded in immutable auditLogs)..."
                      className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
                    />
                    <div className="flex flex-wrap justify-end gap-2.5">
                      <Button
                        variant="danger"
                        disabled={decidingId === activeApproval.id}
                        onClick={() => handleDecide('rejected')}
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject & Terminate
                      </Button>
                      <Button
                        variant="success"
                        disabled={decidingId === activeApproval.id}
                        onClick={() => handleDecide('approved')}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {decidingId === activeApproval.id ? 'Resuming...' : 'Approve & Resume Graph'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="border-t border-line pt-3 text-xs text-ink-muted">
                    Reviewer or Admin role is required to approve or reject this checkpoint.
                  </p>
                )
              ) : (
                <div className="rounded-xl border border-line bg-canvas px-4 py-3 text-xs text-ink-muted">
                  Decision: <span className="font-semibold capitalize text-ink">{activeApproval.status}</span>
                  {activeApproval.decision_note ? ` — "${activeApproval.decision_note}"` : ''}
                </div>
              )}
            </Card>
          ) : null}
        </div>
      )}
    </div>
  )
}

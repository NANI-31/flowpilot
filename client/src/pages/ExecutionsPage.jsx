import { Activity, ArrowRight, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router'
import { EmptyState } from '@/components/common/EmptyState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EXECUTION_STATUSES } from '@/config/constants'
import { fetchExecutions } from '@/store/slices/executionsSlice'

export function ExecutionsPage() {
  const dispatch = useDispatch()
  const { items, loading, error } = useSelector((state) => state.executions)
  const [statusFilter, setStatusFilter] = useState('')

  useEffect(() => {
    dispatch(fetchExecutions(statusFilter))
  }, [dispatch, statusFilter])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Live Runs & Execution History</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Click any run to open the split-pane LangGraph trace inspector and replay controls.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink outline-none focus:border-accent"
          >
            <option value="">All Statuses</option>
            {EXECUTION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st.replaceAll('_', ' ')}
              </option>
            ))}
          </select>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => dispatch(fetchExecutions(statusFilter))}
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
        <Card className="py-12 text-center text-sm text-ink-muted">Loading executions...</Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No executions found"
          description="Launch a blueprint from Workflow Studio to inspect LangGraph steps."
          action={
            <Link to="/workflows">
              <Button>Open Workflow Studio</Button>
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-elevated/50 font-mono uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Workflow</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Steps</th>
                <th className="px-4 py-3 font-semibold">Tools</th>
                <th className="px-4 py-3 font-semibold">Tokens</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
                <th className="px-4 py-3 text-right font-semibold">Trace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((run) => (
                <tr key={run.id} className="hover:bg-elevated/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink">{run.workflow_name}</span>
                      <Badge tone="indigo">v{run.version}</Badge>
                    </div>
                    {run.error_message ? (
                      <p className="mt-1 max-w-md truncate text-xs text-rose-300">
                        {run.error_message}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={run.status} />
                  </td>
                  <td className="px-4 py-3 font-mono text-ink">{run.steps_used}</td>
                  <td className="px-4 py-3 font-mono text-ink">{run.tool_calls_used}</td>
                  <td className="px-4 py-3 font-mono text-ink">{run.tokens_used}</td>
                  <td className="px-4 py-3 font-mono text-ink-muted whitespace-nowrap">
                    {new Date(run.updated_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/executions/${run.id}`}
                      className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                    >
                      Inspect <ArrowRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

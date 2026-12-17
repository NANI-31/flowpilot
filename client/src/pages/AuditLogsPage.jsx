import { FileText, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/common/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { apiClient, extractApiError } from '@/lib/apiClient'
import { cn } from '@/lib/cn'

const EVENT_FILTERS = [
  { value: '', label: 'All Events' },
  { value: 'policy_blocked', label: 'Policy Blocks' },
  { value: 'approval_requested', label: 'Approval Gates' },
  { value: 'approval_decided', label: 'Decisions' },
  { value: 'budget_halted', label: 'Budget Halts' },
  { value: 'replayed', label: 'Replays' },
  { value: 'input.injection_sanitized', label: 'Injection Guard' },
  { value: 'tool_executed', label: 'Tool Calls' },
]

const EVENT_TONES = {
  policy_blocked: 'rose',
  budget_halted: 'amber',
  'input.injection_sanitized': 'amber',
  approval_requested: 'amber',
  approval_decided: 'emerald',
  tool_executed: 'indigo',
  replayed: 'sky',
}

export function AuditLogsPage() {
  const [logs, setLogs] = useState([])
  const [eventType, setEventType] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadLogs = useCallback(async (selectedType) => {
    setLoading(true)
    setError(null)
    try {
      const params = selectedType ? { event_type: selectedType } : {}
      const res = await apiClient.get('/audit-logs', { params })
      setLogs(res.data)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load audit logs.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const params = eventType ? { event_type: eventType } : {}
    apiClient
      .get('/audit-logs', { params })
      .then((res) => {
        if (active) {
          setLogs(res.data)
          setError(null)
        }
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Failed to load audit logs.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [eventType])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Governance Audit Trail</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Immutable forensic stream of every auth event, policy block, approval, and tool execution.
          </p>
        </div>

        <Button size="sm" variant="secondary" onClick={() => loadLogs(eventType)}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {EVENT_FILTERS.map((f) => (
          <button
            key={f.value || 'all'}
            type="button"
            onClick={() => setEventType(f.value)}
            className={cn(
              'cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-medium transition',
              eventType === f.value
                ? 'border-accent bg-indigo-500/15 text-indigo-300'
                : 'border-line bg-surface text-ink-muted hover:text-ink',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {loading && logs.length === 0 ? (
        <Card className="py-12 text-center text-sm text-ink-muted">Loading audit stream...</Card>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No audit events match this filter"
          description="Every workflow run, policy block, and reviewer decision is recorded here."
        />
      ) : (
        <div className="space-y-2">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 text-sm"
            >
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone={EVENT_TONES[entry.event_type] || 'slate'} className="font-mono">
                  {entry.event_type}
                </Badge>
                {entry.execution_id ? (
                  <Link
                    to={`/executions/${entry.execution_id}`}
                    className="font-mono text-accent hover:underline"
                  >
                    run:{entry.execution_id.slice(-8)}
                  </Link>
                ) : null}
                <span className="font-mono text-zinc-300">{JSON.stringify(entry.details)}</span>
              </div>

              <span className="font-mono text-xs text-ink-muted whitespace-nowrap">
                {new Date(entry.created_at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

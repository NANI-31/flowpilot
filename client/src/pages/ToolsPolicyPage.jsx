import { Lock, RefreshCw, ShieldAlert, Unlock } from 'lucide-react'
import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs'
import { useAuth } from '@/hooks/useAuth'
import {
  fetchSandboxState,
  fetchToolPolicies,
  updateToolPolicy,
} from '@/store/slices/toolsSlice'

export function ToolsPolicyPage() {
  const dispatch = useDispatch()
  const { user } = useAuth()
  const { policies, sandbox, loading, updatingTool, error } = useSelector((state) => state.tools)

  const isAdmin = user?.role === 'admin'

  useEffect(() => {
    dispatch(fetchToolPolicies())
    dispatch(fetchSandboxState())
  }, [dispatch])

  const handleTogglePolicy = (toolName, payload) => {
    dispatch(updateToolPolicy({ toolName, payload }))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tool Governance & Sandbox State</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Enforce deterministic tool permissions outside the LLM and inspect sandbox business records.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            dispatch(fetchToolPolicies())
            dispatch(fetchSandboxState())
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh State
        </Button>
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {loading && policies.length === 0 ? (
        <Card className="py-10 text-center text-sm text-ink-muted">Loading tool registry...</Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {policies.map((tool) => {
            const busy = updatingTool === tool.tool_name
            return (
              <Card key={tool.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-ink">{tool.display_name}</h2>
                      <p className="font-mono text-sm text-accent">{tool.tool_name}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={tool.risk_level} />
                      <Badge tone={tool.is_enabled ? 'emerald' : 'rose'}>
                        {tool.is_enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-ink-muted">{tool.description}</p>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span className="text-ink-muted">Roles:</span>
                    {tool.allowed_roles.map((role) => (
                      <Badge key={role} tone="slate" className="uppercase">
                        {role}
                      </Badge>
                    ))}
                    <span className="ml-auto font-mono text-ink-muted">
                      Limit: {tool.rate_limit_per_run}/run
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  {tool.requires_approval ? (
                    <Badge tone="amber">
                      <ShieldAlert className="h-3 w-3" />
                      HITL Gate Active
                    </Badge>
                  ) : (
                    <Badge tone="slate">Auto-Execute</Badge>
                  )}

                  {isAdmin ? (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() =>
                          handleTogglePolicy(tool.tool_name, {
                            requires_approval: !tool.requires_approval,
                          })
                        }
                      >
                        {tool.requires_approval ? (
                          <>
                            <Unlock className="h-3 w-3" /> Auto
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" /> Gate
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant={tool.is_enabled ? 'danger' : 'success'}
                        disabled={busy}
                        onClick={() =>
                          handleTogglePolicy(tool.tool_name, { is_enabled: !tool.is_enabled })
                        }
                      >
                        {tool.is_enabled ? 'Disable' : 'Enable'}
                      </Button>
                    </div>
                  ) : null}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Sandbox Business Collections</h2>
          <p className="text-sm text-ink-muted">
            Live state mutated idempotently by executed workflows.
          </p>
        </div>

        <Tabs defaultValue="customers">
          <TabsList>
            <TabsTrigger value="customers">CRM Customers ({sandbox.customers.length})</TabsTrigger>
            <TabsTrigger value="tasks">Ops Tasks ({sandbox.tasks.length})</TabsTrigger>
            <TabsTrigger value="emails">Sandbox Emails ({sandbox.emails.length})</TabsTrigger>
            <TabsTrigger value="reports">Reports ({sandbox.reports.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="customers" className="mt-4 grid gap-3 sm:grid-cols-2">
            {sandbox.customers.map((c) => (
              <div key={c.id} className="rounded-xl border border-line bg-canvas p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-accent">
                    {c.customerCode}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge tone="indigo">{c.tier}</Badge>
                    <StatusBadge status={c.accountStatus} />
                  </div>
                </div>
                <p className="mt-1.5 text-base font-semibold text-ink">
                  {c.name} · {c.company}
                </p>
                <p className="mt-0.5 font-mono text-xs text-ink-muted">
                  MRR: ${c.mrrUsd} · Refund Open: ${c.openRefundAmountUsd || 0}
                </p>
                <p className="mt-1 text-sm text-zinc-300">{c.notes}</p>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="tasks" className="mt-4 space-y-2.5">
            {sandbox.tasks.length === 0 ? (
              <p className="text-xs text-ink-muted">No tasks created yet.</p>
            ) : (
              sandbox.tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-line bg-canvas px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">{t.title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Assignee: {t.assignee} {t.customerCode ? `· ${t.customerCode}` : ''}
                    </p>
                  </div>
                  <Badge tone="amber">{t.priority}</Badge>
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="emails" className="mt-4 space-y-2.5">
            {sandbox.emails.length === 0 ? (
              <p className="text-xs text-ink-muted">No sandbox emails dispatched yet.</p>
            ) : (
              sandbox.emails.map((email) => (
                <div key={email.id} className="rounded-xl border border-line bg-canvas p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-accent">{email.toEmail}</span>
                    <Badge tone="emerald">{email.status}</Badge>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-ink">{email.subject}</p>
                  <p className="mt-1 text-sm text-ink-muted">{email.body}</p>
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="reports" className="mt-4 space-y-2.5">
            {sandbox.reports.length === 0 ? (
              <p className="text-xs text-ink-muted">No reports generated yet.</p>
            ) : (
              sandbox.reports.map((rep) => (
                <div key={rep.id} className="rounded-xl border border-line bg-canvas p-3.5">
                  <p className="text-sm font-semibold text-ink">{rep.title}</p>
                  <p className="mt-1 text-sm text-ink-muted">{rep.summary}</p>
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  )
}

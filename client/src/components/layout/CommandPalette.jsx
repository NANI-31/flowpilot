import { Activity, CheckSquare, FileText, GitBranch, LayoutDashboard, Search, Wrench } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Dialog, DialogContent } from '@/components/ui/Dialog'

const COMMAND_ITEMS = [
  { label: 'Studio Overview', path: '/dashboard', group: 'Navigate', icon: LayoutDashboard },
  { label: 'Workflows & Templates', path: '/workflows', group: 'Navigate', icon: GitBranch },
  { label: 'Live Executions Monitor', path: '/executions', group: 'Navigate', icon: Activity },
  { label: 'HITL Approval Queue', path: '/approvals', group: 'Governance', icon: CheckSquare },
  { label: 'Tools & Governance Policies', path: '/tools', group: 'Governance', icon: Wrench },
  { label: 'Immutable Audit Trail', path: '/audit', group: 'Governance', icon: FileText },
]

export function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  const filtered = COMMAND_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  )

  const handleSelect = (path) => {
    onOpenChange(false)
    setQuery('')
    navigate(path)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Studio Command Palette"
        description="Jump across orchestration views and governance panels."
        className="max-w-lg"
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2">
            <Search className="h-4 w-4 text-ink-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type a destination (e.g. approvals, tools, audit)..."
              className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
            />
          </div>

          <div className="space-y-1">
            {filtered.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleSelect(item.path)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-ink transition hover:bg-elevated"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-accent" />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted">{item.group}</span>
                </button>
              )
            })}
            {filtered.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">No matching studio routes.</p>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

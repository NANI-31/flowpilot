import {
  Activity,
  Building2,
  CheckSquare,
  Command,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { WarmupBanner } from '@/components/common/WarmupBanner'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { fetchApprovals } from '@/store/slices/approvalsSlice'
import { logoutUser } from '@/store/slices/authSlice'

const NAV_GROUPS = [
  {
    title: 'Orchestration',
    items: [
      { to: '/dashboard', label: 'Studio Overview', icon: LayoutDashboard },
      { to: '/workflows', label: 'Workflows', icon: GitBranch },
      { to: '/executions', label: 'Live Runs', icon: Activity },
    ],
  },
  {
    title: 'Governance',
    items: [
      { to: '/approvals', label: 'Approval Queue', icon: CheckSquare, badgeKey: 'approvals' },
      { to: '/tools', label: 'Tool Policies', icon: Wrench },
      { to: '/audit', label: 'Audit Trail', icon: FileText },
    ],
  },
]

const ROUTE_TITLES = {
  '/dashboard': 'Studio Overview',
  '/workflows': 'Workflows & Blueprints',
  '/executions': 'Live Runs & Replay',
  '/approvals': 'HITL Approval Queue',
  '/tools': 'Tool Policies & Sandbox',
  '/audit': 'Governance Audit Trail',
}

export function AppShell({ children }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, organization } = useSelector((state) => state.auth)
  const { items: approvals } = useSelector((state) => state.approvals)

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    dispatch(fetchApprovals('pending'))
  }, [dispatch])

  const pendingCount = approvals.filter((a) => a.status === 'pending').length

  const currentTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/executions/') ? 'Execution Inspector' : 'FlowPilot Studio')

  const handleLogout = async () => {
    await dispatch(logoutUser())
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-ink">
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-line bg-surface transition-all duration-200 lg:flex',
          collapsed ? 'w-[68px]' : 'w-60',
        )}
      >
        <div className="flex h-13 items-center justify-between border-b border-line px-3.5">
          <NavLink to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-strong text-white">
              <Zap className="h-4 w-4" />
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <div className="truncate text-base font-bold tracking-tight">FlowPilot</div>
                <div className="truncate font-mono text-xs text-ink-muted">LangGraph Studio</div>
              </div>
            ) : null}
          </NavLink>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="cursor-pointer rounded-md p-1 text-ink-muted hover:bg-elevated hover:text-ink"
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {organization && !collapsed ? (
          <div className="mx-3 mt-3 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-sm">
            <Building2 className="h-4 w-4 shrink-0 text-accent" />
            <span className="truncate font-medium text-ink">{organization.name}</span>
          </div>
        ) : null}

        <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              {!collapsed ? (
                <p className="mb-1.5 px-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {group.title}
                </p>
              ) : null}
              <div className="space-y-1">
                {group.items.map(({ to, label, icon: Icon, badgeKey }) => (
                  <NavLink
                    key={to}
                    to={to}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition',
                        isActive
                          ? 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30'
                          : 'text-ink-muted hover:bg-elevated hover:text-ink',
                      )
                    }
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed ? <span className="truncate">{label}</span> : null}
                    </span>
                    {!collapsed && badgeKey === 'approvals' && pendingCount > 0 ? (
                      <Badge tone="amber" className="px-2 py-0 font-mono text-xs">
                        {pendingCount}
                      </Badge>
                    ) : null}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-line p-2.5">
          {user && !collapsed ? (
            <div className="mb-2 flex items-center justify-between rounded-lg border border-line bg-canvas px-3 py-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="truncate">{user.name}</span>
                </div>
                <div className="mt-0.5 font-mono text-xs uppercase text-ink-muted">
                  {user.role}
                </div>
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-elevated/60 px-3 py-2 text-sm font-semibold text-ink-muted transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed ? <span>Sign out</span> : null}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-line p-1.5 text-ink lg:hidden"
              aria-label="Toggle mobile navigation"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <div className="flex items-center gap-2 text-sm">
              <span className="hidden font-mono text-ink-muted sm:inline">
                {organization?.slug || 'workspace'} /
              </span>
              <span className="font-semibold text-ink">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-1.5 text-sm text-ink-muted transition hover:border-zinc-600 hover:text-ink"
            >
              <Command className="h-4 w-4 text-accent" />
              <span className="hidden sm:inline">Quick Jump</span>
              <kbd className="rounded bg-elevated px-1.5 py-0.5 font-mono text-xs text-zinc-400">
                Ctrl+K
              </kbd>
            </button>

            <NavLink
              to="/workflows"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent-strong px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Launch Flow</span>
            </NavLink>
          </div>
        </header>

        {mobileOpen ? (
          <div className="border-b border-line bg-surface px-4 py-3 lg:hidden">
            <nav className="grid grid-cols-2 gap-1.5">
              {NAV_GROUPS.flatMap((g) => g.items).map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium',
                      isActive ? 'bg-indigo-500/15 text-indigo-300' : 'text-ink-muted hover:bg-elevated',
                    )
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
              <span className="text-ink-muted">
                {user?.name} ({user?.role})
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer font-semibold text-rose-300"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : null}

        <WarmupBanner />

        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6">{children}</main>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  )
}

import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 text-center text-ink">
      <span className="font-mono text-xs text-accent">404</span>
      <h1 className="mt-2 text-2xl font-bold">Page Not Found</h1>
      <p className="mt-1 text-sm text-ink-muted">
        The requested FlowPilot route does not exist.
      </p>
      <Link to="/dashboard" className="mt-5">
        <Button>Return to Dashboard</Button>
      </Link>
    </div>
  )
}

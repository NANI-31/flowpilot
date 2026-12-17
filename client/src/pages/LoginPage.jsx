import { Zap } from 'lucide-react'
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, Navigate, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'
import { clearAuthError, loginUser } from '@/store/slices/authSlice'

export function LoginPage() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { loading, error } = useSelector((state) => state.auth)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const res = await dispatch(loginUser({ email, password }))
    if (loginUser.fulfilled.match(res)) {
      navigate('/dashboard', { replace: true })
    }
  }

  return (
    <AuthLayout>
      <Card className="p-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-strong text-white lg:hidden">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Sign in to Studio</h2>
            <p className="text-sm text-ink-muted">Access workflows, live traces, and HITL approvals</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error ? (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          ) : null}

          <div>
            <label className="text-sm font-medium text-ink-muted">Work Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                dispatch(clearAuthError())
                setEmail(e.target.value)
              }}
              placeholder="you@company.io"
              className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-ink-muted">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => {
                dispatch(clearAuthError())
                setPassword(e.target.value)
              }}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? 'Authenticating...' : 'Enter Workspace'}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-ink-muted">
          New organization?{' '}
          <Link to="/register" className="font-semibold text-accent hover:underline">
            Create & seed workspace
          </Link>
        </p>
      </Card>
    </AuthLayout>
  )
}

import { Zap } from 'lucide-react'
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, Navigate, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'
import { clearAuthError, registerOrganization } from '@/store/slices/authSlice'

export function RegisterOrgPage() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { loading, error } = useSelector((state) => state.auth)

  const [organizationName, setOrganizationName] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const res = await dispatch(
      registerOrganization({
        organization_name: organizationName,
        name,
        email,
        password,
      }),
    )
    if (registerOrganization.fulfilled.match(res)) {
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
            <h2 className="text-2xl font-bold tracking-tight">Provision Workspace</h2>
            <p className="text-sm text-ink-muted">
              Auto-seeds 3 workflow templates, 4 tools & sandbox CRM data
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error ? (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          ) : null}

          <div>
            <label className="text-sm font-medium text-ink-muted">Organization Name</label>
            <input
              required
              minLength={2}
              value={organizationName}
              onChange={(e) => {
                dispatch(clearAuthError())
                setOrganizationName(e.target.value)
              }}
              placeholder="Acme Operations"
              className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-ink-muted">Admin Full Name</label>
            <input
              required
              minLength={2}
              value={name}
              onChange={(e) => {
                dispatch(clearAuthError())
                setName(e.target.value)
              }}
              placeholder="Siva Chundu"
              className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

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
              placeholder="siva@acme-demo.io"
              className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-ink-muted">Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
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
            {loading ? 'Provisioning...' : 'Create Workspace'}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-ink-muted">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </AuthLayout>
  )
}

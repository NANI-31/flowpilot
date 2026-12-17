import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { ApprovalsPage } from '@/pages/ApprovalsPage'
import { AuditLogsPage } from '@/pages/AuditLogsPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { ExecutionDetailPage } from '@/pages/ExecutionDetailPage'
import { ExecutionsPage } from '@/pages/ExecutionsPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RegisterOrgPage } from '@/pages/RegisterOrgPage'
import { ToolsPolicyPage } from '@/pages/ToolsPolicyPage'
import { WorkflowsPage } from '@/pages/WorkflowsPage'

function ProtectedPage({ children }) {
  return (
    <ProtectedRoute>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterOrgPage />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedPage>
              <DashboardPage />
            </ProtectedPage>
          }
        />
        <Route
          path="/workflows"
          element={
            <ProtectedPage>
              <WorkflowsPage />
            </ProtectedPage>
          }
        />
        <Route
          path="/tools"
          element={
            <ProtectedPage>
              <ToolsPolicyPage />
            </ProtectedPage>
          }
        />
        <Route
          path="/executions"
          element={
            <ProtectedPage>
              <ExecutionsPage />
            </ProtectedPage>
          }
        />
        <Route
          path="/executions/:executionId"
          element={
            <ProtectedPage>
              <ExecutionDetailPage />
            </ProtectedPage>
          }
        />
        <Route
          path="/approvals"
          element={
            <ProtectedPage>
              <ApprovalsPage />
            </ProtectedPage>
          }
        />
        <Route
          path="/audit"
          element={
            <ProtectedPage>
              <AuditLogsPage />
            </ProtectedPage>
          }
        />

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}

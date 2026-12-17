import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { runWorkflow } from '@/store/slices/workflowsSlice'

const SAMPLE_CUSTOMERS = [
  { code: 'CUST-1001', label: 'CUST-1001 · Northstar Logistics ($480 refund)' },
  { code: 'CUST-1002', label: 'CUST-1002 · FinBridge Analytics (VIP onboarding)' },
  { code: 'CUST-1003', label: 'CUST-1003 · Helios Retail Group (SLA at risk)' },
  { code: 'CUST-1004', label: 'CUST-1004 · Vanguard Cloud Ops (INV-8841)' },
]

export function RunWorkflowModal({ workflow, open, onOpenChange }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { submitting, error } = useSelector((state) => state.workflows)

  const [customerCode, setCustomerCode] = useState('CUST-1001')
  const [requestText, setRequestText] = useState(
    'Investigate duplicate March charge, create finance review task, and send resolution update.',
  )
  const [useLlm, setUseLlm] = useState(true)
  const [maxStepsOverride, setMaxStepsOverride] = useState('')

  const handleLaunch = async (event) => {
    event.preventDefault()
    if (!workflow) return

    const payload = {
      customer_code: customerCode,
      request_text: requestText,
      use_llm: useLlm,
    }
    if (maxStepsOverride) {
      payload.budget_override = {
        max_steps: Number(maxStepsOverride),
        max_tool_calls: Number(workflow.budget?.max_tool_calls || 6),
        max_tokens: Number(workflow.budget?.max_tokens || 12000),
      }
    }

    const res = await dispatch(
      runWorkflow({ workflowId: workflow.id, payload, wait: false }),
    )
    if (runWorkflow.fulfilled.match(res)) {
      onOpenChange(false)
      navigate(`/executions/${res.payload.id}`)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={workflow ? `Launch: ${workflow.name}` : 'Launch Workflow'}
        description="Submit a business request to the governed LangGraph orchestrator."
      >
        <form onSubmit={handleLaunch} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          ) : null}

          <div>
            <label className="text-xs font-medium text-ink-muted">Target Sandbox Customer</label>
            <select
              value={customerCode}
              onChange={(e) => setCustomerCode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            >
              {SAMPLE_CUSTOMERS.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-ink-muted">Business Request</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={requestText}
              onChange={(e) => setRequestText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-800 bg-canvas px-3 py-2.5 text-xs text-ink">
              <input
                type="checkbox"
                checked={useLlm}
                onChange={(e) => setUseLlm(e.target.checked)}
                className="accent-sky-400"
              />
              <span>Use LLM Planner (Instructor)</span>
            </label>

            <div>
              <input
                type="number"
                min={1}
                max={20}
                value={maxStepsOverride}
                onChange={(e) => setMaxStepsOverride(e.target.value)}
                placeholder={`Max steps (default ${workflow?.budget?.max_steps || 8})`}
                className="w-full rounded-xl border border-slate-700 bg-canvas px-3 py-2 font-mono text-xs text-ink outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Launching...' : 'Start Execution'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

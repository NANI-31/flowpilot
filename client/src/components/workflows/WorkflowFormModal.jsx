import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { TOOL_NAMES } from '@/config/constants'
import { createWorkflow } from '@/store/slices/workflowsSlice'

export function WorkflowFormModal({ open, onOpenChange }) {
  const dispatch = useDispatch()
  const { submitting, error } = useSelector((state) => state.workflows)

  const [name, setName] = useState('')
  const [category, setCategory] = useState('Operations')
  const [description, setDescription] = useState('')
  const [systemPrompt, setSystemPrompt] = useState(
    'Validate the business request, inspect CRM context, and propose only permitted tool steps.',
  )
  const [allowedTools, setAllowedTools] = useState(['crm_lookup_update', 'task_create_assign', 'report_generate'])
  const [approvalTools, setApprovalTools] = useState(['email_draft_send'])
  const [maxSteps, setMaxSteps] = useState(8)
  const [maxToolCalls, setMaxToolCalls] = useState(6)

  const toggleItem = (list, setter, value) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value])
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const payload = {
      name,
      category,
      description,
      system_prompt: systemPrompt,
      allowed_tools: allowedTools,
      approval_required_tools: approvalTools.filter((t) => allowedTools.includes(t)),
      step_blueprints: allowedTools.map((t) => `Execute ${t}`),
      budget: {
        max_steps: Number(maxSteps),
        max_tool_calls: Number(maxToolCalls),
        max_tokens: 12000,
      },
    }
    const res = await dispatch(createWorkflow(payload))
    if (createWorkflow.fulfilled.match(res)) {
      setName('')
      setDescription('')
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Create Governed Workflow"
        description="Define allowed tools, HITL approval gates, and execution budget caps."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-ink-muted">Workflow Name</label>
              <input
                required
                minLength={3}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Enterprise SLA Escalation"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-ink-muted">Category</label>
              <input
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-ink-muted">Description</label>
            <textarea
              required
              minLength={10}
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what business process this workflow automates..."
              className="mt-1 w-full rounded-xl border border-slate-700 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-ink-muted">System Governance Prompt</label>
            <textarea
              required
              minLength={10}
              rows={2}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-ink-muted">Allowed Tools</p>
              <div className="mt-2 space-y-1.5">
                {TOOL_NAMES.map((tool) => (
                  <label key={tool} className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={allowedTools.includes(tool)}
                      onChange={() => toggleItem(allowedTools, setAllowedTools, tool)}
                      className="accent-sky-400"
                    />
                    <span className="font-mono">{tool}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-ink-muted">Require Human Approval</p>
              <div className="mt-2 space-y-1.5">
                {TOOL_NAMES.map((tool) => (
                  <label key={tool} className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={approvalTools.includes(tool)}
                      onChange={() => toggleItem(approvalTools, setApprovalTools, tool)}
                      className="accent-amber-400"
                    />
                    <span className="font-mono">{tool}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-ink-muted">Max Steps Budget</label>
              <input
                type="number"
                min={1}
                max={20}
                value={maxSteps}
                onChange={(e) => setMaxSteps(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-canvas px-3 py-2 font-mono text-sm text-ink outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-ink-muted">Max Tool Calls Budget</label>
              <input
                type="number"
                min={1}
                max={15}
                value={maxToolCalls}
                onChange={(e) => setMaxToolCalls(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-canvas px-3 py-2 font-mono text-sm text-ink outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || allowedTools.length === 0}>
              {submitting ? 'Creating...' : 'Create Workflow'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

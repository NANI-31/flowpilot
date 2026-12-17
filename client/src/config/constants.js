export const ROLES = ['admin', 'operator', 'reviewer']

export const EXECUTION_STATUSES = [
  'queued',
  'running',
  'awaiting_approval',
  'completed',
  'rejected',
  'failed',
  'halted_budget',
]

export const APPROVAL_STATUSES = ['pending', 'approved', 'rejected']

export const TOOL_NAMES = [
  'crm_lookup_update',
  'task_create_assign',
  'email_draft_send',
  'report_generate',
]

export const STATUS_TONES = {
  queued: 'slate',
  running: 'indigo',
  awaiting_approval: 'amber',
  pending: 'amber',
  completed: 'emerald',
  approved: 'emerald',
  cached: 'sky',
  blocked: 'rose',
  rejected: 'rose',
  failed: 'rose',
  halted_budget: 'amber',
  read: 'sky',
  write: 'amber',
  sensitive: 'rose',
}

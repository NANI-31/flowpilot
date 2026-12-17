import { Badge } from '@/components/ui/Badge'
import { STATUS_TONES } from '@/config/constants'

export function StatusBadge({ status, className }) {
  const tone = STATUS_TONES[status] || 'slate'
  const label = String(status || 'unknown').replaceAll('_', ' ')
  return (
    <Badge tone={tone} className={className}>
      <span className="capitalize">{label}</span>
    </Badge>
  )
}

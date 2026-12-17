import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { apiClient } from '@/lib/apiClient'

export function WarmupBanner() {
  const [warming, setWarming] = useState(false)

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      if (active) setWarming(true)
    }, 1500)

    apiClient
      .get('/health')
      .then(() => {
        if (active) setWarming(false)
      })
      .catch(() => {
        if (active) setWarming(false)
      })
      .finally(() => {
        clearTimeout(timer)
      })

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [])

  if (!warming) return null

  return (
    <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs font-medium text-amber-200">
      <span className="inline-flex items-center gap-2">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Waking up FlowPilot FastAPI backend (Render free-tier cold start)...
      </span>
    </div>
  )
}

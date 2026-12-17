import { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { subscribeExecutionStream } from '@/lib/sseClient'
import {
  appendLiveStep,
  fetchExecutionDetail,
  updateLiveStatus,
} from '@/store/slices/executionsSlice'

const ACTIVE_STATUSES = new Set(['queued', 'running'])

export function useExecutionStream(executionId, status) {
  const dispatch = useDispatch()

  useEffect(() => {
    if (!executionId || !ACTIVE_STATUSES.has(status)) return

    const controller = new AbortController()
    let pollTimer = null

    const startFallbackPoll = () => {
      if (pollTimer) return
      pollTimer = setInterval(() => {
        dispatch(fetchExecutionDetail(executionId))
      }, 2000)
    }

    subscribeExecutionStream(executionId, {
      signal: controller.signal,
      onEvent: (event) => {
        if (event.type === 'step' && event.step) {
          dispatch(appendLiveStep(event.step))
        } else if (event.type === 'status') {
          dispatch(updateLiveStatus(event))
          dispatch(fetchExecutionDetail(executionId))
        }
      },
      onError: () => {
        startFallbackPoll()
      },
    })

    return () => {
      controller.abort()
      if (pollTimer) clearInterval(pollTimer)
    }
  }, [dispatch, executionId, status])
}

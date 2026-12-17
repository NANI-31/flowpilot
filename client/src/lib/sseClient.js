import { API_BASE_URL } from '@/config/env'
import { readStoredSession, refreshAccessToken } from '@/lib/apiClient'

export async function subscribeExecutionStream(executionId, { signal, onEvent, onError }) {
  const openStream = async (token) =>
    fetch(`${API_BASE_URL}/executions/${executionId}/stream`, {
      method: 'GET',
      headers: {
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal,
    })

  let token = readStoredSession()?.tokens?.access_token
  let response = await openStream(token)

  if (response.status === 401) {
    const refreshed = await refreshAccessToken()
    token = refreshed?.tokens?.access_token
    if (token) {
      response = await openStream(token)
    }
  }

  if (!response.ok || !response.body) {
    const err = new Error(`SSE stream failed (${response.status})`)
    if (onError) onError(err)
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      const frames = buffer.split('\n\n')
      buffer = frames.pop() || ''

      for (const frame of frames) {
        const dataLines = frame
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trim())
        if (dataLines.length === 0) continue

        try {
          const parsed = JSON.parse(dataLines.join('\n'))
          if (onEvent) onEvent(parsed)
        } catch {
          // Ignore malformed keepalive frames
        }
      }
    }
  } catch (err) {
    if (err?.name !== 'AbortError' && onError) {
      onError(err)
    }
  } finally {
    reader.releaseLock()
  }
}

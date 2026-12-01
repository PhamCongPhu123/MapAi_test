import { decodeToken, request } from '../../services/api'

export function deviceTripOwner() {
  const token = localStorage.getItem('accessToken')
  const id = token && decodeToken(token)?.id
  return typeof id === 'string' && id ? id : null
}

async function tripRequest(path, options) {
  const response = await request('/trip-planner' + path, { ...options, keepSessionOnFailure: true })
  if (response.status === 401) throw new Error('Hãy đăng nhập lại để dùng tính năng trực tuyến.')
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(data?.message || 'Chưa kết nối được dịch vụ lịch trình.')
  }
  return response.json()
}

export function generateTrip(preferences, signal) {
  return tripRequest('/generate', { method: 'POST', body: JSON.stringify(preferences), signal })
}

export function fetchTripGraph() {
  return tripRequest('/graph', { signal: AbortSignal.timeout?.(90000) })
}

export function exchangeTripRevisions(changes) {
  return tripRequest('/sync', {
    method: 'POST',
    body: JSON.stringify({ changes }),
    signal: AbortSignal.timeout?.(15000),
  })
}

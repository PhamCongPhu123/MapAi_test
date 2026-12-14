import { request } from '../../services/api'
import { getLanguage } from '../../i18n/language'

export { localAccountId as deviceTripOwner } from '../../services/api'

async function tripRequest(path, options) {
  const response = await request('/trip-planner' + path, options)
  if (response.status === 401) throw new Error('Hãy đăng nhập lại để dùng tính năng trực tuyến.')
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(data?.message || 'Chưa kết nối được dịch vụ lịch trình.')
  }
  return response.json()
}

export function generateTrip(preferences, signal, ownerId) {
  return tripRequest('/generate', { method: 'POST', body: JSON.stringify({ ...preferences, language: getLanguage() }), signal, expectedUserId: ownerId })
}

export function reviseTrip(plan, instruction, signal, ownerId) {
  return tripRequest('/revise', {
    method: 'POST', signal, expectedUserId: ownerId,
    body: JSON.stringify({ plan, instruction, language: getLanguage() }),
  })
}

export function fetchTripGraph() {
  return tripRequest('/graph', { signal: AbortSignal.timeout?.(90000) })
}

export function exchangeTripRevisions(ownerId, changes) {
  return tripRequest('/sync', {
    method: 'POST',
    body: JSON.stringify({ changes }),
    expectedUserId: ownerId,
    signal: AbortSignal.timeout?.(15000),
  })
}

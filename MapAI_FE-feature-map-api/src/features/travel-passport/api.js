import API_BASE_URL, { request } from '../../services/api'

export async function loadPassportDestinations() {
  const response = await fetch(API_BASE_URL + '/travel-passport/destinations', {
    cache: 'no-store',
    signal: AbortSignal.timeout?.(15_000),
  })
  if (!response.ok) throw new Error('Chưa tải được danh mục check-in.')
  return response.json()
}

export async function exchangePassport(ownerId, stamps) {
  const response = await request('/travel-passport/sync', {
    method: 'POST',
    body: JSON.stringify({ stamps }),
    expectedUserId: ownerId,
    signal: AbortSignal.timeout?.(15_000),
  })
  if (response.status === 401 || response.status === 403) {
    throw new Error('Hãy đăng nhập lại để đồng bộ hộ chiếu.')
  }
  if (!response.ok) throw new Error('Chưa kết nối được dịch vụ đồng bộ hộ chiếu.')
  return response.json()
}

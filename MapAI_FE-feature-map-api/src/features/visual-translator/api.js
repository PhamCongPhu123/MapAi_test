import API_BASE_URL from '../../services/api'
import { imageBase64 } from './image'

export async function translatePhoto(mode, photo, signal) {
  const response = await fetch(API_BASE_URL + '/visual-translator/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, mimeType: 'image/jpeg', imageBase64: imageBase64(photo) }),
    credentials: 'omit',
    cache: 'no-store',
    signal,
  })
  if (response.status === 413) throw new Error('Ảnh quá lớn để gửi. Hãy chọn ảnh khác.')
  if (response.status === 429) throw new Error('Có nhiều lượt quét liên tiếp. Hãy thử lại sau ít phút.')
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.message || 'Chưa dịch được ảnh. Hãy thử lại.')
  if (data?.mode !== mode || !Array.isArray(data.entries) || data.entries.length === 0 ||
      !data.entries.every(item => item?.original && item.vietnamese && item.english)) {
    throw new Error('Không nhận được bản dịch đầy đủ. Hãy chụp rõ chữ và thử lại.')
  }
  return data
}

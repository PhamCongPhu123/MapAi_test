import { getDeviceLocation } from '../../services/deviceLocation'
import { validFix } from './rules'

const permissionError = 'Bật dịch vụ vị trí và cấp quyền vị trí chính xác cho MapAI trong cài đặt thiết bị.'

export async function locateForPassport() {
  try {
    const position = await getDeviceLocation()
    const fix = {
      lat: position.coords.latitude, lng: position.coords.longitude,
      accuracy: position.coords.accuracy, timestamp: position.timestamp,
    }
    if (validFix(fix)) return { fix }
  } catch (error) {
    if (['INSECURE_CONTEXT', 'GEOLOCATION_UNSUPPORTED'].includes(error?.code)) {
      return { error: 'Định vị trên Web cần HTTPS hoặc localhost và trình duyệt hỗ trợ GPS.' }
    }
    if ([1, 'OS-PLUG-GLOC-0003', 'OS-PLUG-GLOC-0007', 'OS-PLUG-GLOC-0008', 'OS-PLUG-GLOC-0009'].includes(error?.code)) {
      return { error: permissionError }
    }
  }

  return { error: 'Chưa lấy được vị trí GPS. Hãy bật vị trí, thử ở nơi thoáng và định vị lại.' }
}

import { Geolocation } from '@capacitor/geolocation'
import { Capacitor } from '@capacitor/core'
import { validFix } from './rules'

const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 }
const permissionError = 'Bật dịch vụ vị trí và cấp quyền vị trí chính xác cho MapAI trong cài đặt thiết bị.'

export async function locateForPassport() {
  try {
    let position
    if (Capacitor.isNativePlatform()) {
      const permissions = await Geolocation.checkPermissions()
      if (permissions.location !== 'granted' && permissions.coarseLocation !== 'granted') {
        const requested = await Geolocation.requestPermissions({ permissions: ['location'] })
        if (requested.location !== 'granted' && requested.coarseLocation !== 'granted') {
          return { error: permissionError }
        }
      }
      position = await Geolocation.getCurrentPosition(options)
    } else {
      if (!navigator.geolocation) return { error: 'Định vị trên Web cần HTTPS hoặc localhost và trình duyệt hỗ trợ GPS.' }
      position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options))
    }
    const fix = {
      lat: position.coords.latitude, lng: position.coords.longitude,
      accuracy: position.coords.accuracy, timestamp: position.timestamp,
    }
    if (validFix(fix)) return { fix }
  } catch (error) {
    if ([1, 'OS-PLUG-GLOC-0003', 'OS-PLUG-GLOC-0007', 'OS-PLUG-GLOC-0008'].includes(error?.code)) {
      return { error: permissionError }
    }
  }

  return { error: 'Chưa lấy được vị trí GPS. Hãy bật vị trí, thử ở nơi thoáng và định vị lại.' }
}

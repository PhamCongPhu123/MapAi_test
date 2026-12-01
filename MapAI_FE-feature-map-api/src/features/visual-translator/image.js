import { Camera, CameraDirection, CameraResultType } from '@capacitor/camera'

const JPEG_PREFIX = 'data:image/jpeg;base64,'
const MAX_BASE64_LENGTH = 4 * 1024 * 1024
const MAX_FILE_SIZE = 24 * 1024 * 1024
const MAX_EDGE = 2200

function resizedCanvas(source, width, height, maxEdge) {
  if (!width || !height) throw new Error('Ảnh chưa sẵn sàng. Hãy thử lại.')
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Trình duyệt chưa hỗ trợ xử lý ảnh.')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

function encode(source, width, height) {
  const canvas = resizedCanvas(source, width, height, MAX_EDGE)
  let preview = canvas.toDataURL('image/jpeg', 0.9)
  if (preview.length - JPEG_PREFIX.length > MAX_BASE64_LENGTH) {
    preview = canvas.toDataURL('image/jpeg', 0.76)
  }
  if (!preview.startsWith(JPEG_PREFIX) || preview.length - JPEG_PREFIX.length > MAX_BASE64_LENGTH) {
    throw new Error('Ảnh quá lớn để phân tích. Hãy chụp hoặc chọn ảnh khác.')
  }
  const thumb = resizedCanvas(canvas, canvas.width, canvas.height, 480)
  return { preview, thumbnail: thumb.toDataURL('image/jpeg', 0.72) }
}

export async function prepareImage(source) {
  if (source instanceof Blob && source.size > MAX_FILE_SIZE) {
    throw new Error('Hãy chọn ảnh dung lượng dưới 24 MB.')
  }
  if (source instanceof Blob && source.type === 'image/svg+xml') {
    throw new Error('Hãy chọn ảnh chụp JPEG, PNG, WebP hoặc HEIC.')
  }
  const temporary = typeof source !== 'string'
  const url = temporary ? URL.createObjectURL(source) : source
  try {
    const img = new Image()
    await new Promise((resolve, reject) => {
      img.onload = resolve
      img.onerror = () => reject(new Error('Không mở được ảnh. Hãy chọn ảnh định dạng JPEG, PNG hoặc WebP.'))
      img.src = url
    })
    return encode(img, img.naturalWidth, img.naturalHeight)
  } finally {
    if (temporary) URL.revokeObjectURL(url)
  }
}

export async function takeNativePhoto(source) {
  let photo
  try {
    photo = await Camera.getPhoto({
      source,
      direction: CameraDirection.Rear,
      resultType: CameraResultType.Uri,
      width: MAX_EDGE,
      height: MAX_EDGE,
      quality: 95,
      correctOrientation: true,
      saveToGallery: false,
    })
  } catch (error) {
    if (/cancel/i.test(error?.message ?? '')) return null
    throw new Error('Không mở được camera hoặc thư viện ảnh. Hãy kiểm tra quyền trên thiết bị.')
  }
  if (!photo.webPath) throw new Error('Không mở được ảnh từ thiết bị.')
  return prepareImage(photo.webPath)
}

export const captureWebFrame = (video) => encode(video, video.videoWidth, video.videoHeight)
export const imageBase64 = (photo) => photo.preview.slice(JPEG_PREFIX.length)

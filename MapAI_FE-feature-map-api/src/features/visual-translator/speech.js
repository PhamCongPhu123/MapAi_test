import { TextToSpeech } from '@capacitor-community/text-to-speech'
import { Capacitor } from '@capacitor/core'

export const SPEECH_LANGUAGES = {
  vi: { locale: 'vi-VN', label: 'tiếng Việt' },
  en: { locale: 'en-US', label: 'tiếng Anh' },
}

function voiceIndex(voices, language) {
  const matches = (voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === language
  const local = voices.findIndex(voice => matches(voice) && voice.localService)
  if (local >= 0 || !navigator.onLine) return local
  return voices.findIndex(matches)
}

export async function speakTranslation(text, language, signal) {
  const { locale, label } = SPEECH_LANGUAGES[language]
  const unavailable = 'Thiết bị chưa có giọng đọc ' + label + ' khả dụng.'
  if (Capacitor.isNativePlatform()) {
    const { voices } = await TextToSpeech.getSupportedVoices()
    if (signal.aborted) return
    const index = voiceIndex(voices, language)
    if (index < 0) throw new Error(unavailable)
    function stop() { void TextToSpeech.stop().catch(() => {}) }
    signal.addEventListener('abort', stop, { once: true })
    try {
      await TextToSpeech.speak({ text, lang: voices[index].lang.replaceAll('_', '-'), voice: index, rate: 0.9 })
    } finally {
      signal.removeEventListener('abort', stop)
    }
    return
  }

  const synth = window.speechSynthesis
  if (!synth || !window.SpeechSynthesisUtterance) throw new Error('Trình duyệt chưa hỗ trợ phát âm.')

  const voices = synth.getVoices()
  const index = voiceIndex(voices, language)
  if (index < 0 && (voices.length || !navigator.onLine)) throw new Error(unavailable)

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = index >= 0 ? voices[index].lang : locale
  if (index >= 0) utterance.voice = voices[index]
  utterance.rate = 0.9
  let stop
  await new Promise((resolve, reject) => {
    stop = () => {
      synth.cancel()
      resolve()
    }
    signal.addEventListener('abort', stop, { once: true })
    utterance.onend = resolve
    utterance.onerror = () => reject(new Error(unavailable))
    synth.speak(utterance)
  }).finally(() => {
    signal.removeEventListener('abort', stop)
    utterance.onend = null
    utterance.onerror = null
  })
}

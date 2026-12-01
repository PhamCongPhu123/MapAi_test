import { useCallback, useSyncExternalStore } from 'react'
import { getLanguage, getLocale, setLanguage, subscribeLanguage, translate } from './language'

export function useI18n() {
  const language = useSyncExternalStore(subscribeLanguage, getLanguage)
  const t = useCallback((source, params) => translate(source, params, language), [language])
  return { language, locale: getLocale(language), setLanguage, t }
}

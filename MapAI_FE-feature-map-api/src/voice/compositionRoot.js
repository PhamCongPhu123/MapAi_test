import { createVoiceAssistant } from './application/createVoiceAssistant.js';
import { platformSpeechPorts } from './infrastructure/speechAdapters';
import { getLocale } from '../i18n/language';
export function makeVoiceAssistant() {
  return createVoiceAssistant({ ...platformSpeechPorts(), preferences: {
    read() {
      const defaults = { language: getLocale() };
      try { return { ...defaults, ...JSON.parse(localStorage.getItem('mapai-voice-preferences')) }; }
      catch { return defaults; }
    },
    write(value) { try { localStorage.setItem('mapai-voice-preferences', JSON.stringify(value)); } catch { /* In-memory preferences still work. */ } },
  }, timers: { set: (fn, ms) => setTimeout(fn, ms), clear: id => clearTimeout(id) } });
}

/** Filter the compact carousel using provider/mode-scoped favorites and app language. */
import type { CatalogVoice } from './voice-catalog.ts'

/** Return the voices available in the quick carousel. */
export function quickVoiceList<T extends CatalogVoice>(voices: readonly T[], favorites: readonly string[],
  scope: string, locale: string, enabled: boolean): readonly T[] {
  if (!enabled) return voices
  const starred = voices.filter(voice => favorites.includes(scope + voice.id))
  if (starred.length > 0) return starred
  if (!voices.some(voice => voice.languages.some(language => language.trim() !== ''))) return voices
  const base = locale.trim().toLowerCase().split(/[-_]/)[0]
  return voices.filter(voice => voice.languages.some(language => language.trim().toLowerCase().split(/[-_]/)[0] === base))
}

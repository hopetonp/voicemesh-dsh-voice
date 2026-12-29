/** Persisted selections in the detailed voice picker. */
export interface VoicePickerFilters {
  onlyFavorites: boolean
  family: 'flux' | 'aura2' | 'aura' | 'all'
  pack: string | null
  language: string
  fishLanguage?: string
  gender: string
  region: string
}

/** Normalize persisted filter selections for a provider and mode. */
export function normalizeVoicePickerFilters(value: unknown, provider: string): VoicePickerFilters {
  const input = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
  const get = (key: string): unknown => Reflect.get(input, key)
  const family = get('family')
  const fishLanguage = get('fishLanguage')
  const text = (key: string): string => typeof get(key) === 'string' ? String(get(key)) : ''
  return { onlyFavorites: get('onlyFavorites') === true,
    family: family === 'flux' || family === 'aura2' || family === 'aura' || family === 'all'
      ? family : provider === 'deepgram' ? 'flux' : 'all',
    pack: typeof get('pack') === 'string' ? String(get('pack')) : null,
    language: text('language'), ...(typeof fishLanguage === 'string' ? { fishLanguage } : {}),
    gender: text('gender'), region: text('region') }
}

/** Normalize all provider/mode filter selections loaded from storage. */
export function normalizeVoicePickerFilterMap(value: unknown): Record<string, VoicePickerFilters> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(Object.entries(value).filter(([key]) => /^[a-z0-9-]+:(?:tts|sts)$/.test(key))
    .map(([key, filters]) => [key, normalizeVoicePickerFilters(filters, key.split(':')[0] ?? '')]))
}

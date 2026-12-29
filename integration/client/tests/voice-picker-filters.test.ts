import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeVoicePickerFilterMap, normalizeVoicePickerFilters } from '../src/client/voice-picker-filters.ts'

test('detailed filters survive storage per provider and mode', () => {
  const stored = JSON.parse(JSON.stringify({ 'fish:tts': { onlyFavorites: true, family: 'all', pack: 'p', language: 'en', fishLanguage: '', gender: 'female', region: 'US' }, 'deepgram:sts': { family: 'aura2' } }))
  const filters = normalizeVoicePickerFilterMap(stored)
  assert.deepEqual(filters['fish:tts'], stored['fish:tts'])
  assert.equal(filters['deepgram:sts']?.family, 'aura2')
  assert.equal(normalizeVoicePickerFilters(filters['fish:sts'], 'fish').onlyFavorites, false)
  assert.equal(normalizeVoicePickerFilters(undefined, 'deepgram').family, 'flux')
})

test('invalid saved filters use safe defaults', () => {
  assert.deepEqual(normalizeVoicePickerFilterMap(null), {})
  const filters = normalizeVoicePickerFilterMap({ 'fish:tts': { onlyFavorites: 'yes', family: 'bad', pack: 1, language: null, fishLanguage: 2, gender: [], region: {} }, '__proto__:sts': {} })
  assert.deepEqual(filters['fish:tts'], { onlyFavorites: false, family: 'all', pack: null, language: '', gender: '', region: '' })
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { quickVoiceList } from '../src/client/quick-voice-list.ts'

const voice = (id: string, languages: string[]) => ({ id, name: id, description: '', languages, gender: '', region: '' })
const voices = [voice('a', ['en-US']), voice('b', ['zh-CN']), voice('saved', [])]
const ids = (list: readonly { id: string }[]) => list.map(item => item.id)

test('quick list respects scoped favorites and app language fallback', () => {
  assert.deepEqual(ids(quickVoiceList(voices, ['other:tts:b'], 'p:tts:', 'en', false)), ['a', 'b', 'saved'])
  assert.deepEqual(ids(quickVoiceList(voices, ['p:tts:b', 'other:tts:a'], 'p:tts:', 'en', true)), ['b'])
  assert.deepEqual(ids(quickVoiceList(voices, ['other:tts:b'], 'p:tts:', 'EN-gb', true)), ['a'])
  assert.deepEqual(ids(quickVoiceList(voices, [], 'p:tts:', 'fr', true)), [])
  assert.deepEqual(ids(quickVoiceList([voice('saved', [])], [], 'p:tts:', 'fr', true)), ['saved'])
})

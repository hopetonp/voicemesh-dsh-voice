import assert from 'node:assert/strict'
import test from 'node:test'
import { createNormalizedVoiceConfigSource, DEFAULT_VOICE_CONFIG } from '../src/client/config.ts'

test('older saved UI values match the settings defaults in every voice component', () => {
  let saved = { ...DEFAULT_VOICE_CONFIG }
  Object.assign(saved, { voiceUi: null, callPanelAutoSize: null })
  const source = createNormalizedVoiceConfigSource({ getSnapshot: () => saved, subscribe: () => () => {} })

  const initial = source.getSnapshot()
  assert.equal(initial.voiceUi, 'call-panel')
  assert.equal(initial.callPanelAutoSize, true)
  assert.strictEqual(source.getSnapshot(), initial)

  saved = { ...saved, voiceUi: 'current', callPanelAutoSize: false }
  const changed = source.getSnapshot()
  assert.notStrictEqual(changed, initial)
  assert.equal(changed.voiceUi, 'current')
  assert.equal(changed.callPanelAutoSize, false)
})

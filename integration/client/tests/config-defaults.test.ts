import assert from 'node:assert/strict'
import test from 'node:test'
import { createNormalizedVoiceConfigSource, DEFAULT_VOICE_CONFIG, normalizeVoiceConfig } from '../src/client/config.ts'
import { resolveStsSettings } from '../src/client/sts-settings.ts'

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

test('Gemini Live Duplex keeps its own model and voice while sharing the saved Gemini key', () => {
  const config = normalizeVoiceConfig({ stsProvider: 'gemini-live-duplex', geminiStsCredential: 'gemini-sts',
    geminiStsModel: 'gemini-4-live', geminiStsVoice: 'Puck', geminiDuplexModel: 'gemini-live-duplex-2', geminiDuplexVoice: 'Kore' })
  assert.deepEqual(resolveStsSettings(config), { transport: 'websocket', provider: 'gemini-live-duplex', credential: 'gemini-sts',
    model: 'gemini-live-duplex-2', voice: 'Kore', inputSampleRate: 16000, outputSampleRate: 24000 })
  assert.equal(config.geminiStsModel, 'gemini-4-live')
  assert.equal(config.geminiStsVoice, 'Puck')
})

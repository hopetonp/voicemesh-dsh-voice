import assert from 'node:assert/strict'
import test from 'node:test'
import { en, zh, type VoiceKey } from '../src/client/locales.ts'
import { microphoneErrorText } from '../src/client/microphone-error.ts'

const english = (key: VoiceKey): string => en[key]
const chinese = (key: VoiceKey): string => zh[key]

test('missing microphone is named for pipeline exceptions and realtime media details', () => {
  const missing = Object.assign(new Error('Requested device not found'), { name: 'NotFoundError' })
  const message = 'No microphone found. Connect or enable a microphone, then try again.'
  assert.equal(microphoneErrorText(english, missing), message)
  assert.equal(microphoneErrorText(english, 'NotFoundError: Requested device not found'), message)
  assert.equal(microphoneErrorText(chinese, missing), '未找到麦克风。请连接或启用麦克风，然后重试。')
})

test('other microphone acquisition failures use their specific message', () => {
  assert.equal(microphoneErrorText(english, 'NotAllowedError: Permission denied'), en['mic.notAllowed'])
  assert.equal(microphoneErrorText(english, 'NotReadableError: Could not start audio source'), en['mic.notReadable'])
  assert.equal(microphoneErrorText(english, 'OverconstrainedError: sampleRate'), en['mic.overconstrained'])
  assert.equal(microphoneErrorText(english, 'socket-closed: 1006'), null)
  assert.equal(microphoneErrorText(english, new Error('Provider failed')), null)
})

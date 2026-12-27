import assert from 'node:assert/strict'
import test from 'node:test'
import { realtimeIdentity } from '../src/voice-identity.ts'

test('realtime identity uses the current provider and selected voice', () => {
  assert.equal(realtimeIdentity('openai-live', 'marin', '0.1.0-beta.20'),
    'Voicemesh by Hopeton, running 0.1.0-beta.20 with GPT Live and Marin')
  assert.equal(realtimeIdentity('gemini', 'Puck', '0.1.0-beta.20'),
    'Voicemesh by Hopeton, running 0.1.0-beta.20 with Gemini Live and Puck')
  assert.equal(realtimeIdentity('gemini-live-duplex', 'Kore', '0.1.0-beta.21'),
    'Voicemesh by Hopeton, running 0.1.0-beta.21 with Gemini Live Duplex and Kore')
})

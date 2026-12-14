import assert from 'node:assert/strict'
import test from 'node:test'
import { pipelineIdentity } from '../src/client/voice-identity.ts'

test('pipeline identity names the release, synthesis provider, and selected voice', () => {
  assert.equal(pipelineIdentity('DeepSeek', 'Stella', '0.1.0-beta.20'),
    'Voicemesh by Hopeton, running 0.1.0-beta.20 with DeepSeek and Stella')
})

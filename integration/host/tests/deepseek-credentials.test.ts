import assert from 'node:assert/strict'
import test from 'node:test'
import { deepseekApiKeyRefFromConfig, deepseekTtsCredentialStatus, resolveDeepseekTtsKey } from '../src/deepseek-tts-credentials.ts'

test('DeepSeek TTS follows Harness apiKeyEnv and its documented default', () => {
  assert.equal(deepseekApiKeyRefFromConfig(undefined), 'DEEPSEEK_API_KEY')
  assert.equal(deepseekApiKeyRefFromConfig({ apiKeyEnv: 'TEAM_DEEPSEEK_KEY' }), 'TEAM_DEEPSEEK_KEY')
})

test('a dedicated DeepSeek TTS key overrides Harness and clearing it restores fallback', async () => {
  const values = new Map([['DSH_VOICE_DEEPSEEK_TTS_KEY', 'dedicated-secret'], ['TEAM_DEEPSEEK_KEY', 'harness-secret']])
  const calls: string[] = []
  let fallbackRefReads = 0
  const resolve = async (ref: string): Promise<string | undefined> => { calls.push(ref); return values.get(ref) }
  const harnessRef = (): string => { fallbackRefReads += 1; return 'TEAM_DEEPSEEK_KEY' }
  assert.equal(await resolveDeepseekTtsKey(resolve, 'DSH_VOICE_DEEPSEEK_TTS_KEY', harnessRef), 'dedicated-secret')
  assert.deepEqual(calls, ['DSH_VOICE_DEEPSEEK_TTS_KEY'])
  assert.equal(fallbackRefReads, 0)
  values.delete('DSH_VOICE_DEEPSEEK_TTS_KEY')
  calls.length = 0
  assert.equal(await resolveDeepseekTtsKey(resolve, 'DSH_VOICE_DEEPSEEK_TTS_KEY', harnessRef), 'harness-secret')
  assert.deepEqual(calls, ['DSH_VOICE_DEEPSEEK_TTS_KEY', 'TEAM_DEEPSEEK_KEY'])
  assert.equal(fallbackRefReads, 1)
  values.delete('TEAM_DEEPSEEK_KEY')
  assert.equal(await resolveDeepseekTtsKey(resolve, 'DSH_VOICE_DEEPSEEK_TTS_KEY', harnessRef), null)
})

test('DeepSeek TTS status reports availability without returning key values', () => {
  assert.deepEqual(deepseekTtsCredentialStatus(true, false), { configured: true, overrideConfigured: true })
  assert.deepEqual(deepseekTtsCredentialStatus(false, true), { configured: true, overrideConfigured: false })
  assert.deepEqual(deepseekTtsCredentialStatus(false, false), { configured: false, overrideConfigured: false })
})

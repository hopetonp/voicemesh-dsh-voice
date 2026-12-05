import assert from 'node:assert/strict'
import test from 'node:test'
import { DEEPSEEK_TTS_SAMPLE_RATE, DEEPSEEK_TTS_URL, synthesizeDeepseekTts } from '../src/deepseek-tts.ts'
import { discoverVoices } from '../src/voice-catalog.ts'

test('DeepSeek TTS catalog lists Stella and Tide from official documentation', async () => {
  const catalog = await discoverVoices({ provider: 'deepseek', mode: 'tts', key: '', model: '' }, new AbortController().signal, 1024)
  assert.deepEqual(catalog.voices.map(voice => voice.id), ['stella', 'tide'])
  assert.equal(catalog.source, 'documentation')
  assert.equal(catalog.sourceUrl, 'https://api-docs.deepseek.com/guides/tts/')
})

test('DeepSeek TTS sends only the selected voice request and returns bounded PCM', async () => {
  let request: { url: string; init: RequestInit } | undefined
  const audio = new Uint8Array([1, 0, 2, 0])
  const result = await synthesizeDeepseekTts('hello', 'tide', 'test-only-secret', new AbortController().signal, 16,
    async (url, init) => {
      request = { url: String(url), init }
      return new Response(audio, { headers: { 'Content-Type': 'audio/pcm' } })
    })
  assert.equal(request?.url, DEEPSEEK_TTS_URL)
  assert.equal((request?.init.headers as Record<string, string>).Authorization, 'Bearer test-only-secret')
  assert.deepEqual(JSON.parse(String(request?.init.body)), { text: 'hello', voice_id: 'tide', format: 'pcm' })
  assert.deepEqual(Uint8Array.from(result), audio)
  assert.equal(DEEPSEEK_TTS_SAMPLE_RATE, 24000)
})

test('DeepSeek TTS rejects unsupported voices, non-PCM responses, and oversized audio', async () => {
  const signal = new AbortController().signal
  await assert.rejects(synthesizeDeepseekTts('a'.repeat(10_001), 'stella', 'test-key', signal, 8,
    async () => { throw new Error('fetch must not run') }), /input exceeds its limit/)
  await assert.rejects(synthesizeDeepseekTts('hello', 'other', 'test-key', signal, 8, fetch), /Unsupported/)
  await assert.rejects(synthesizeDeepseekTts('hello', 'stella', 'test-key', signal, 8,
    async () => new Response('bad', { headers: { 'Content-Type': 'application/json' } })), /request failed/)
  await assert.rejects(synthesizeDeepseekTts('hello', 'stella', 'test-key', signal, 2,
    async () => new Response(new Uint8Array([1, 2, 3, 4]), { headers: { 'Content-Type': 'audio/pcm' } })), /exceeds its limit/)
})

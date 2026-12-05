/** DeepSeek's non-streaming TTS endpoint returns headerless PCM16 audio. */
export const DEEPSEEK_TTS_URL = 'https://api.deepseek.com/v1/tools/tts'
export const DEEPSEEK_TTS_SAMPLE_RATE = 24000
export const DEEPSEEK_TTS_VOICES = ['stella', 'tide'] as const

/** Request a bounded DeepSeek TTS sample without exposing provider errors or credentials.
 * @param text - text submitted for synthesis.
 * @param voice - published DeepSeek voice identifier.
 * @param key - host-resolved API key.
 * @param signal - request cancellation.
 * @param maxBytes - maximum accepted PCM response size.
 * @param fetchImpl - injectable HTTP transport for tests.
 * @returns mono signed 16-bit PCM bytes at 24 kHz.
 */
export async function synthesizeDeepseekTts(
  text: string, voice: string, key: string, signal: AbortSignal, maxBytes: number,
  fetchImpl: typeof fetch = fetch,
): Promise<Uint8Array> {
  if (text.trim() === '' || [...text].length > 10_000 || Buffer.byteLength(JSON.stringify({ text, voice_id: voice, format: 'pcm' })) > 64 * 1024) {
    throw new Error('DeepSeek TTS input exceeds its limit')
  }
  if (!(DEEPSEEK_TTS_VOICES as readonly string[]).includes(voice)) throw new Error('Unsupported DeepSeek TTS voice')
  if (key.trim() === '') throw new Error('DeepSeek TTS key is not configured')
  const response = await fetchImpl(DEEPSEEK_TTS_URL, {
    method: 'POST', redirect: 'error', signal,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'audio/pcm' },
    body: JSON.stringify({ text, voice_id: voice, format: 'pcm' }),
  })
  if (!response.ok || response.body === null || response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() !== 'audio/pcm') {
    throw new Error('DeepSeek TTS request failed')
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const result = await reader.read()
      if (result.done) break
      size += result.value.byteLength
      if (size > maxBytes) throw new Error('DeepSeek TTS response exceeds its limit')
      chunks.push(result.value)
    }
  } finally {
    await reader.cancel()
    reader.releaseLock()
  }
  if (size === 0 || size % 2 !== 0) throw new Error('DeepSeek TTS returned invalid PCM audio')
  return Buffer.concat(chunks)
}

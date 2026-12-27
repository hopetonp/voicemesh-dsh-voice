/** Spoken coding results for Duplex, whose live socket accepts audio and tool results but no text turns. */
import { connectPipelineProvider, listGeminiSpeechModels, synthesizePipeline, type StsMessage } from '@voicemesh/composer/server'
import type { StsTaskState } from './sts-task-state.ts'

function spokenExcerpt(text: string): string {
  const paragraph = text.trim().split(/\n\s*\n|\n(?=#{1,6}\s)/, 1)[0]?.trim() ?? ''
  if (paragraph.length <= 300) return paragraph
  const sentence = paragraph.slice(0, 300).match(/^.*[.!?](?=\s|$)/s)?.[0]
  return `${sentence || paragraph.slice(0, 300).trimEnd()} The full result is in the written conversation.`
}

/** Use the coding agent's leading spoken summary, preserving its verified outcome. */
export function duplexTaskSpeech(state: Pick<StsTaskState, 'status' | 'text'>): string {
  if (state.status === 'failed') return 'The coding task failed. Check the written conversation for details.'
  if (state.status === 'stopped') return 'The coding task stopped. Earlier output does not establish completion.'
  const first = spokenExcerpt(state.text)
  return first || 'The coding task completed without a written result.'
}

/** Read saved output through the selected Gemini voice without rerunning coding work. */
export function duplexReadBackSpeech(output: { text: string; truncated: boolean; status?: string }): string {
  const text = spokenExcerpt(output.text)
  if (!text) return 'There is no saved output for that result.'
  const shortened = output.truncated || text !== output.text.trim()
  return `${output.status === 'failed' ? 'The task failed. ' : output.status === 'stopped' ? 'The task stopped. ' : ''}${text}${shortened && !text.endsWith('written conversation.') ? ' This is a shortened version of the saved output.' : ''}`
}

/** Synthesize PCM with the selected Duplex voice through Google's speech model. */
export async function synthesizeDuplexSpeech(text: string, key: string, voice: string, maxBytes: number,
  signal: AbortSignal): Promise<{ pcm: Buffer; sampleRate: number }> {
  const [model] = await listGeminiSpeechModels(key, 'tts', signal)
  if (!model) throw new Error('No Google speech synthesis model is available')
  const chunks: Buffer[] = []
  let bytes = 0
  let sampleRate = 0
  await synthesizePipeline({ engine: 'gemini', model, voice, text, key: () => key, connect: connectPipelineProvider },
    (pcm, rate) => {
      bytes += pcm.length
      if (bytes > maxBytes) throw new Error('Duplex speech exceeds the configured audio limit')
      sampleRate = rate
      chunks.push(Buffer.from(pcm))
    }, signal)
  if (bytes === 0 || bytes % 2 !== 0 || sampleRate !== 24000) throw new Error('Duplex speech returned no playable audio')
  return { pcm: Buffer.concat(chunks), sampleRate }
}

/** Present host-owned Gemini synthesis as one normal browser voice response. */
export function duplexSpeechEvents(id: string, text: string, pcm: Buffer): readonly StsMessage[] {
  const events: StsMessage[] = [
    { type: 'response.created', response: { id } },
    { type: 'response.output_audio_transcript.delta', response_id: id, delta: text },
  ]
  for (let offset = 0; offset < pcm.length; offset += 16384) {
    events.push({ type: 'response.output_audio.delta', response_id: id, item_id: id, content_index: 0,
      delta: pcm.subarray(offset, offset + 16384).toString('base64') })
  }
  events.push({ type: 'response.output_audio_transcript.done', response_id: id, transcript: text })
  events.push({ type: 'response.done', response: { id, status: 'completed', output: [] } })
  return events
}

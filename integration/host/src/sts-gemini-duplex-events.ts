/** Adapt Composer's Duplex turn events to the response ids and caption deltas used by this host. */
import type { StsMessage } from '@voicemesh/composer/server'

/** Add the interaction boundary that Composer's per-stream decoder otherwise discards. */
export function duplexStatusEvents(event: Readonly<Record<string, unknown>>, decoded: readonly StsMessage[]): readonly StsMessage[] {
  return event.event_type === 'interaction.status_update' && event.status === 'idle'
    ? [...decoded, { type: 'voice.duplex-idle' }]
    : decoded
}

/** Keep transcript ids and audio stream ids together for the browser voice controller. */
export class GeminiDuplexEvents {
  private sequence = 0
  private audioId: string | undefined
  private lastAudioId: string | undefined
  private readonly transcriptText = new Map<string, string>()
  private readonly transcriptAudio = new Map<string, string>()
  private readonly pending = new Map<string, { text: string; final: boolean }>()

  /** Convert one decoded Duplex event into host-facing events. */
  accept(event: StsMessage): readonly StsMessage[] {
    if (event.type === 'voice.duplex-idle') {
      const id = this.audioId
      this.audioId = undefined
      return id === undefined ? [] : [{ type: 'response.done', response: { id, status: 'completed', output: [] } }]
    }
    // Duplex speech can overlap output even after the provider closes its audio stream.
    // Browser speech-start would cut audio that is still playing.
    if (event.type === 'input_audio_buffer.speech_started') return [{ type: 'voice.input-started' }]
    if (event.type === 'conversation.item.input_audio_transcription.completed') {
      return [{ type: 'input_audio_buffer.speech_stopped' }, event]
    }
    if (event.type === 'response.created') {
      const response = event.response
      if (typeof response !== 'object' || response === null || !('id' in response) || typeof response.id !== 'string') return [event]
      // Google may rotate output stream IDs within one spoken response. The browser
      // owns one playback response until the provider ends it explicitly.
      const fresh = this.audioId === undefined
      const id = this.audioId ?? `duplex-response:${++this.sequence}`
      this.audioId = id
      this.lastAudioId = id
      const buffered = [...this.pending]
      this.pending.clear()
      for (const [id, { final }] of buffered) if (!final) this.transcriptAudio.set(id, this.audioId)
      return [...(fresh ? [{ ...event, response: { ...response, id } }] : []), ...buffered.flatMap(([, { text, final }]) => [
        { type: 'response.output_audio_transcript.delta', response_id: id, delta: text },
        ...(final ? [{ type: 'response.output_audio_transcript.done', response_id: id, transcript: text }] : []),
      ])]
    }
    if (event.type === 'response.output_audio_transcript.delta' && typeof event.response_id === 'string'
      && typeof event.transcript === 'string') {
      const previous = this.transcriptText.get(event.response_id) ?? ''
      this.transcriptText.set(event.response_id, event.transcript)
      const id = this.transcriptAudio.get(event.response_id) ?? this.audioId
      if (id === undefined) { this.pending.set(event.response_id, { text: event.transcript, final: false }); return [] }
      this.transcriptAudio.set(event.response_id, id)
      // A corrected transcript replaces the browser and host copies; appending it
      // as a delta would duplicate the old words and overrun playback captions.
      if (!event.transcript.startsWith(previous)) {
        return [{ type: 'response.output_audio_transcript.done', response_id: id, transcript: event.transcript }]
      }
      const delta = event.transcript.slice(previous.length)
      return delta ? [{ type: event.type, response_id: id, delta }] : []
    }
    if (event.type === 'response.output_audio_transcript.done' && typeof event.response_id === 'string'
      && typeof event.transcript === 'string') {
      this.transcriptText.delete(event.response_id)
      const id = this.transcriptAudio.get(event.response_id) ?? this.audioId ?? this.lastAudioId
      this.transcriptAudio.delete(event.response_id)
      if (id === undefined) { this.pending.set(event.response_id, { text: event.transcript, final: true }); return [] }
      this.pending.delete(event.response_id)
      return [{ type: event.type, response_id: id, transcript: event.transcript }]
    }
    if (event.type === 'response.output_audio.delta' && this.audioId !== undefined) {
      return [{ ...event, response_id: this.audioId, item_id: this.audioId }]
    }
    if (event.type === 'response.done') {
      const response = event.response
      if (typeof response !== 'object' || response === null || !('output' in response) || !Array.isArray(response.output)) return [event]
      const call = response.output.find(item => typeof item === 'object' && item !== null && 'type' in item && item.type === 'function_call')
      const callId = typeof call === 'object' && call !== null && 'call_id' in call && typeof call.call_id === 'string' ? call.call_id : undefined
      // A single Duplex turn may contain several audio streams, each with a
      // Composer response.done. Only interaction idle ends the spoken turn.
      return callId === undefined ? [] : [{ ...event, response: { ...response, id: `duplex-call:${callId}` } }]
    }
    return [event]
  }
}

/** Route provider events through the Duplex adapter and preserve host-owned speech events. */
export function routeDuplexEvent(adapter: GeminiDuplexEvents | undefined, event: StsMessage, hostOwned: boolean): readonly StsMessage[] {
  return hostOwned ? [event] : adapter?.accept(event) ?? [event]
}

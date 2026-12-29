/** Adapt Composer's Duplex turn events to the response ids and caption deltas used by this host. */
import type { StsMessage } from '@voicemesh/composer/server'

/** Add the interaction boundary that Composer's per-stream decoder otherwise discards. */
export function duplexStatusEvents(event: Readonly<Record<string, unknown>>, decoded: readonly StsMessage[]): readonly StsMessage[] {
  if (event.event_type === 'output.audio.stop') return [...decoded, { type: 'voice.duplex-audio-stop' }]
  return event.event_type === 'interaction.status_update' && event.status === 'idle'
    ? [...decoded, { type: 'voice.duplex-idle' }]
    : decoded
}

const DUPLEX_SPEECH_PEAK = 256
const DUPLEX_SILENCE_SAMPLES = 19_200 // 800 ms of the provider's 24 kHz PCM.

function audioSamples(event: StsMessage): { samples: number; speech: boolean } {
  if (typeof event.delta !== 'string') throw new Error('Duplex audio has no PCM data')
  const pcm = Buffer.from(event.delta, 'base64')
  if (pcm.length % 2 !== 0) throw new Error('Duplex audio is not complete PCM16')
  for (let offset = 0; offset < pcm.length; offset += 2) {
    if (Math.abs(pcm.readInt16LE(offset)) >= DUPLEX_SPEECH_PEAK) return { samples: pcm.length / 2, speech: true }
  }
  return { samples: pcm.length / 2, speech: false }
}

/** Keep transcript ids and audio stream ids together for the browser voice controller. */
export class GeminiDuplexEvents {
  private sequence = 0
  private audioId: string | undefined
  private silentSamples = 0
  private hostSpeechClaim: { emitting: boolean; invalidated: boolean } | undefined
  private hostOwnsSpeech = false
  private lastUserTranscriptId: string | undefined
  private readonly transcriptText = new Map<string, string>()
  private readonly transcriptAudio = new Map<string, string>()
  private readonly pending = new Map<string, { text: string; final: boolean }>()

  /** Reserve the next spoken result for the host and discard the provider's late tool continuation. */
  claimHostSpeech(): { active(): boolean; begin(): boolean; finish(success: boolean): void } {
    const claim = { emitting: false, invalidated: false }
    this.hostSpeechClaim = claim
    this.hostOwnsSpeech = true
    this.audioId = undefined
    this.silentSamples = 0
    this.pending.clear()
    this.transcriptText.clear()
    this.transcriptAudio.clear()
    return {
      active: () => this.hostSpeechClaim === claim && !claim.invalidated,
      begin: () => {
        if (this.hostSpeechClaim !== claim || claim.invalidated) return false
        claim.emitting = true
        return true
      },
      finish: (success) => {
        if (this.hostSpeechClaim !== claim) return
        this.hostSpeechClaim = undefined
        if (!success || claim.invalidated) this.hostOwnsSpeech = false
      },
    }
  }

  private nextUserTurn(): void {
    const claim = this.hostSpeechClaim
    if (claim !== undefined) {
      claim.invalidated = true
      if (claim.emitting) return
      this.hostSpeechClaim = undefined
    }
    this.hostOwnsSpeech = false
  }

  /** Convert one decoded Duplex event into host-facing events. */
  accept(event: StsMessage): readonly StsMessage[] {
    if (event.type === 'voice.duplex-audio-stop') {
      const id = this.audioId
      this.audioId = undefined
      this.silentSamples = 0
      return id === undefined ? [] : [{ type: 'response.done', response: { id, status: 'completed', output: [] } }]
    }
    // Duplex also sends idle between audio chunks; PCM and an explicit audio stop own playback completion.
    if (event.type === 'voice.duplex-idle') return []
    // Duplex speech can overlap output even after the provider closes its audio stream.
    // Browser speech-start would cut audio that is still playing.
    if (event.type === 'input_audio_buffer.speech_started') {
      this.nextUserTurn()
      return [{ type: 'voice.input-started' }]
    }
    if (event.type === 'conversation.item.input_audio_transcription.completed') {
      if (typeof event.item_id === 'string') {
        if (this.hostOwnsSpeech && this.lastUserTranscriptId !== undefined
          && event.item_id !== this.lastUserTranscriptId) this.nextUserTurn()
        this.lastUserTranscriptId = event.item_id
      }
      return [{ type: 'input_audio_buffer.speech_stopped' }, event]
    }
    if (event.type === 'response.created') {
      // The provider opens one carrier stream for the entire call, including silence.
      return []
    }
    if (event.type === 'response.output_audio_transcript.delta' && typeof event.response_id === 'string'
      && typeof event.transcript === 'string') {
      if (this.hostOwnsSpeech) return []
      const previous = this.transcriptText.get(event.response_id) ?? ''
      this.transcriptText.set(event.response_id, event.transcript)
      const delta = event.transcript.startsWith(previous) ? event.transcript.slice(previous.length) : event.transcript
      const id = this.transcriptAudio.get(event.response_id) ?? this.audioId
      if (id === undefined) { this.pending.set(event.response_id, { text: event.transcript, final: false }); return [] }
      this.transcriptAudio.set(event.response_id, id)
      return delta ? [{ type: event.type, response_id: id, delta }] : []
    }
    if (event.type === 'response.output_audio_transcript.done' && typeof event.response_id === 'string'
      && typeof event.transcript === 'string') {
      if (this.hostOwnsSpeech) return []
      this.transcriptText.delete(event.response_id)
      const id = this.transcriptAudio.get(event.response_id) ?? this.audioId
      this.transcriptAudio.delete(event.response_id)
      if (id === undefined) { this.pending.set(event.response_id, { text: event.transcript, final: true }); return [] }
      this.pending.delete(event.response_id)
      return [{ type: event.type, response_id: id, transcript: event.transcript }]
    }
    if (event.type === 'response.output_audio.delta') {
      if (this.hostOwnsSpeech) return []
      const { samples, speech } = audioSamples(event)
      if (this.audioId === undefined) {
        if (!speech) return []
        const id = `duplex-response:${++this.sequence}`
        this.audioId = id
        this.silentSamples = 0
        const buffered = [...this.pending]
        this.pending.clear()
        for (const [transcriptId, { final }] of buffered) if (!final) this.transcriptAudio.set(transcriptId, id)
        return [
          { type: 'response.created', response: { id } },
          ...buffered.flatMap(([, { text, final }]) => [
            { type: 'response.output_audio_transcript.delta', response_id: id, delta: text },
            ...(final ? [{ type: 'response.output_audio_transcript.done', response_id: id, transcript: text }] : []),
          ]),
          { ...event, response_id: id, item_id: id },
        ]
      }
      const id = this.audioId
      this.silentSamples = speech ? 0 : this.silentSamples + samples
      if (this.silentSamples >= DUPLEX_SILENCE_SAMPLES) {
        this.audioId = undefined
        this.silentSamples = 0
        return [{ type: 'response.done', response: { id, status: 'completed', output: [] } }]
      }
      return [{ ...event, response_id: id, item_id: id }]
    }
    if (event.type === 'response.done') {
      const response = event.response
      if (typeof response !== 'object' || response === null || !('output' in response) || !Array.isArray(response.output)) return [event]
      const call = response.output.find(item => typeof item === 'object' && item !== null && 'type' in item && item.type === 'function_call')
      const callId = typeof call === 'object' && call !== null && 'call_id' in call && typeof call.call_id === 'string' ? call.call_id : undefined
      if (this.hostOwnsSpeech) return callId === undefined ? [] : [{ type: 'voice.duplex-suppressed-call', call_id: callId }]
      // A single spoken turn may span several audio streams. A function call
      // also ends that turn so the browser can report playback completion.
      if (callId === undefined) return []
      const spoken = this.audioId
      this.audioId = undefined
      this.silentSamples = 0
      return [
        ...(spoken === undefined ? [] : [{ type: 'response.done', response: { id: spoken, status: 'completed', output: [] } }]),
        { ...event, response: { ...response, id: `duplex-call:${callId}` } },
      ]
    }
    return [event]
  }
}

/** Route provider events through the Duplex adapter and preserve host-owned speech events. */
export function routeDuplexEvent(adapter: GeminiDuplexEvents | undefined, event: StsMessage, hostOwned: boolean): readonly StsMessage[] {
  return hostOwned ? [event] : adapter?.accept(event) ?? [event]
}

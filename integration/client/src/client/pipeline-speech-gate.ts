/** Require the pipeline's listening connection before streaming speech after standby. */
import type { VoiceLoopHost } from './loop.ts'
import type { VoicePhase } from './state.ts'

type StreamSpeech = NonNullable<VoiceLoopHost['ttsStream']>

/**
 * Resume a parked pipeline before its conversational speech reaches playback.
 * @param phase - Current voice phase.
 * @param resume - Reconnect the bound session and its microphone.
 * @param speech - Streaming TTS playback.
 * @returns Playback that waits for reconnection when the call is parked.
 */
export function reconnectBeforePipelineSpeech(
  phase: () => VoicePhase,
  resume: (sessionId: string) => Promise<void>,
  speech: StreamSpeech,
): StreamSpeech {
  return async (texts, onStart, signal, sessionId) => {
    if (phase() === 'standby') {
      if (sessionId === undefined) throw new Error('Cannot resume pipeline speech without a session')
      await resume(sessionId)
      signal.throwIfAborted()
    }
    await speech(texts, onStart, signal, sessionId)
  }
}

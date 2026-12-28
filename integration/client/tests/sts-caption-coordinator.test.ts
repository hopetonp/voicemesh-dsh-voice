import assert from 'node:assert/strict'
import test from 'node:test'
import { currentCallCaption } from '../src/client/call-caption.ts'
import { createStsCaptionCoordinator } from '../src/client/sts-caption-coordinator.ts'
import { showVoiceTranscriptInHistory } from '../src/client/voice-transcript.ts'
import type { VoicePhaseState, VoiceRuntimeStore } from '../src/client/state.ts'

function fixture(overlappingSpeech = false, deferNotifications = false) {
  const state: VoicePhaseState = {
    phase: 'listening', error: null, level: 0, activeSeconds: 0, transcript: '', transcriptChangedAt: 0,
    lastReply: '', replyChangedAt: 0, speechText: '', speechRevealed: '', vadStatus: null, notice: null,
  }
  const listeners = new Set<() => void>()
  const flush = (): void => { for (const listener of listeners) listener() }
  const publish = (): void => { if (!deferNotifications) flush() }
  const voice = {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    setPhase: (phase: VoicePhaseState['phase']) => { state.phase = phase; publish() },
    setTranscript: (text: string) => { state.transcript = text; state.transcriptChangedAt++; publish() },
    setLastReply: (text: string) => { state.lastReply = text; state.replyChangedAt++; publish() },
    setCallCaption: (id: string, role: 'user' | 'assistant') => { state.callCaption = { id, role, finalized: false }; publish() },
    finalizeCallCaption: (id: string, role: 'user' | 'assistant') => {
      if (state.callCaption?.id === id && state.callCaption.role === role) {
        state.callCaption = { id, role, finalized: true }; publish()
      }
    },
  } as VoiceRuntimeStore
  return { state, voice, flush, captions: createStsCaptionCoordinator(voice, overlappingSpeech) }
}

test('xAI and Gemini user speech replaces the previous assistant and stays in the panel until answer audio', () => {
  const f = fixture()
  f.voice.setLastReply('Previous answer')
  f.voice.setCallCaption('old-response', 'assistant')
  f.captions.observe({ type: 'input_audio_buffer.speech_started', item_id: 'user-1' })
  assert.equal(currentCallCaption(f.state), null)
  assert.equal(f.state.callCaption?.role, 'user')
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.updated', item_id: 'user-1', transcript: 'My question' })
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'My question' })
  f.voice.setTranscript('My question')
  assert.deepEqual(currentCallCaption(f.state), { speaker: 'user', text: 'My question', revealed: 'My question' })
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'user-1' }, f.state, true), false)
  f.captions.observe({ type: 'response.created', response: { id: 'answer-1' } })
  assert.equal(f.state.callCaption?.id, 'user-1')
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'answer-1' })
  assert.equal(f.state.lastReply, '')
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'user-1' }, f.state, true), false)
  f.voice.setLastReply('Fresh answer')
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'user-1' }, f.state, true), true)
  assert.deepEqual(currentCallCaption(f.state), { speaker: 'assistant', text: 'Fresh answer', revealed: 'Fresh answer' })
  f.captions.observe({ type: 'response.done', response: { id: 'answer-1' } })
  f.voice.setPhase('listening')
  f.captions.observe({ type: 'voice.playback-caption', responseId: 'answer-1', final: true, interrupted: false })
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'answer-1' }, f.state, true), true)
  assert.equal(currentCallCaption(f.state), null)
  f.captions.dispose()
})

test('a new transcription without speech-start replaces the previous assistant', () => {
  const f = fixture()
  f.captions.observe({ type: 'input_audio_buffer.speech_started', item_id: 'user-1' })
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'First question' })
  f.voice.setTranscript('First question')
  f.captions.observe({ type: 'response.created', response: { id: 'answer-1' } })
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'answer-1' })
  f.voice.setPhase('speaking')
  f.voice.setLastReply('Previous answer')
  f.captions.observe({ type: 'response.done', response: { id: 'answer-1' } })
  f.voice.setPhase('listening')

  f.captions.observe({ type: 'conversation.item.input_audio_transcription.updated', item_id: 'user-2', transcript: 'Next question' })
  f.voice.setTranscript('Next question')
  assert.deepEqual(currentCallCaption(f.state), { speaker: 'user', text: 'Next question', revealed: 'Next question' })
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'user-2' }, f.state, true), false)
  f.captions.dispose()
})

test('a late final for the previous user item does not replace an active reply', () => {
  const f = fixture()
  f.captions.observe({ type: 'input_audio_buffer.speech_started', item_id: 'user-1' })
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.updated', item_id: 'user-1', transcript: 'Hello' })
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' })
  f.captions.observe({ type: 'response.created', response: { id: 'answer-1' } })
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'answer-1' })
  f.voice.setPhase('speaking')
  f.voice.setLastReply('Answer')
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' })
  assert.equal(currentCallCaption(f.state)?.speaker, 'assistant')
  f.captions.dispose()
})

test('Gemini interruption removes the previous assistant before speech-start arrives', () => {
  const f = fixture()
  f.captions.observe({ type: 'response.created', response: { id: 'answer-1' } })
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'answer-1' })
  f.voice.setPhase('speaking')
  f.voice.setLastReply('Previous answer')
  f.captions.observe({ type: 'voice.interrupted' })
  // Composer updates the playback prefix and phase after the interruption event.
  f.voice.setLastReply('Previous answer')
  f.voice.setPhase('listening')
  assert.equal(currentCallCaption(f.state), null)
  f.captions.observe({ type: 'input_audio_buffer.speech_started' })
  assert.equal(currentCallCaption(f.state), null)
  f.captions.dispose()
})

test('a generated response stays in the panel until its queued audio has played', () => {
  const f = fixture()
  f.captions.observe({ type: 'input_audio_buffer.speech_started', item_id: 'user-1' })
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' })
  f.voice.setTranscript('Hello')
  f.captions.observe({ type: 'response.created', response: { id: 'answer-1' } })
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'answer-1' })
  f.voice.setLastReply('Answer')
  // The provider can finish generating before the first scheduled sample plays.
  f.captions.observe({ type: 'response.done', response: { id: 'answer-1' } })
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'answer-1' }, f.state, true), false)
  f.voice.setPhase('speaking')
  assert.equal(currentCallCaption(f.state)?.text, 'Answer')
  f.voice.setPhase('listening')
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'answer-1' }, f.state, true), false)
  f.captions.observe({ type: 'voice.playback-caption', responseId: 'answer-1', final: true, interrupted: false })
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'answer-1' }, f.state, true), true)
  f.captions.dispose()
})

test('a short reply completed before the UI frame does not reappear after playback', () => {
  const f = fixture(false, true)
  f.captions.observe({ type: 'input_audio_buffer.speech_started', item_id: 'user-1' })
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' })
  f.voice.setTranscript('Hello')
  f.captions.observe({ type: 'response.created', response: { id: 'answer-1' } })
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'answer-1' })
  f.captions.observe({ type: 'response.done', response: { id: 'answer-1' } })
  f.voice.setLastReply('Hi')
  f.captions.observe({ type: 'voice.playback-caption', responseId: 'answer-1', final: true, interrupted: false })
  f.voice.setPhase('listening')
  f.flush()
  assert.equal(currentCallCaption(f.state), null)
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'answer-1' }, f.state, true), true)
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'user-1' }, f.state, true), true)
  f.captions.dispose()
})

test('a new response retires the previous panel caption before its late playback final', () => {
  const f = fixture(true)
  f.captions.observe({ type: 'response.created', response: { id: 'answer-1' } })
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'answer-1' })
  f.voice.setLastReply('First answer')
  assert.equal(currentCallCaption(f.state)?.text, 'First answer')
  f.captions.observe({ type: 'response.created', response: { id: 'answer-2' } })
  assert.equal(currentCallCaption(f.state), null)
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'answer-1' }, f.state, true), true)
  f.captions.observe({ type: 'voice.playback-caption', responseId: 'answer-1', final: true, interrupted: true })
  assert.equal(currentCallCaption(f.state), null)
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'answer-2' })
  f.voice.setLastReply('Second answer')
  assert.equal(currentCallCaption(f.state)?.text, 'Second answer')
  f.captions.dispose()
})

test('a prior conversation with the same response id remains in history', () => {
  const f = fixture(true)
  f.captions.observe({ type: 'ready', conversationId: 'new-call' })
  f.captions.observe({ type: 'response.created', response: { id: 'duplex-response:1' } })
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'duplex-response:1' })
  f.voice.setPhase('speaking')
  f.voice.setLastReply('New answer')
  assert.equal(f.state.callCaption?.id, 'new-call:duplex-response:1')
  assert.equal(showVoiceTranscriptInHistory({ conversationId: 'old-call', phase: 'final', streamId: 'duplex-response:1' }, f.state, true), true)
  assert.equal(showVoiceTranscriptInHistory({ conversationId: 'new-call', phase: 'final', streamId: 'duplex-response:1' }, f.state, true), false)
  f.captions.observe({ type: 'voice.playback-caption', responseId: 'duplex-response:1', final: true, interrupted: false })
  assert.equal(showVoiceTranscriptInHistory({ conversationId: 'new-call', phase: 'final', streamId: 'duplex-response:1' }, f.state, true), true)
  f.captions.dispose()
})

test('Gemini Duplex starts a user panel turn without cutting overlapping audio', () => {
  const f = fixture(true)
  f.voice.setPhase('speaking')
  f.voice.setLastReply('Previous answer')
  f.voice.setCallCaption('old-response', 'assistant')
  f.captions.observe({ type: 'voice.input-started' })
  assert.equal(f.state.callCaption?.role, 'user')
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'duplex-user', transcript: 'Hello' })
  f.voice.setTranscript('Hello')
  assert.deepEqual(currentCallCaption(f.state), { speaker: 'user', text: 'Hello', revealed: 'Hello' })
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'duplex-user' }, f.state, true), false)
  f.captions.dispose()
})

test('Duplex keeps the user in the panel when reply audio precedes the final input transcript', () => {
  const f = fixture(true)
  f.captions.observe({ type: 'voice.input-started' })
  f.captions.observe({ type: 'response.created', response: { id: 'duplex-response:1' } })
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'duplex-response:1' })
  f.voice.setLastReply('Reply already playing')
  assert.equal(f.state.callCaption?.role, 'user')
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'input-1', transcript: 'My question' })
  assert.equal(f.state.callCaption?.id, 'duplex-response:1')
  assert.equal(currentCallCaption(f.state)?.text, 'Reply already playing')
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'duplex-response:1' }, f.state, true), false)
  f.captions.dispose()
})

test('Duplex returns to an ongoing assistant response after overlapping user speech', () => {
  const f = fixture(true)
  f.captions.observe({ type: 'response.created', response: { id: 'duplex-response:1' } })
  f.captions.observe({ type: 'response.output_audio.delta', response_id: 'duplex-response:1' })
  f.voice.setLastReply('Continuing reply')
  f.captions.observe({ type: 'voice.input-started' })
  assert.equal(f.state.callCaption?.role, 'user')
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'input-1', transcript: 'My interruption' })
  assert.equal(f.state.callCaption?.id, 'duplex-response:1')
  f.captions.dispose()
})

test('cumulative provider input items retain the history display stream', () => {
  const f = fixture()
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item-1', transcript: 'A question' })
  f.captions.observe({ type: 'voice.input-started' })
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item-2', transcript: 'A question continued' })
  assert.equal(f.state.callCaption?.id, 'item-1')
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'item-1' }, f.state, true), false)
  f.captions.observe({ type: 'response.created', response: { id: 'answer-1' } })
  f.captions.observe({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item-3', transcript: 'A question continued again' })
  assert.equal(f.state.callCaption?.id, 'item-3')
  f.captions.dispose()
})

test('a tool-only response moves the user transcript into history', () => {
  const f = fixture()
  f.captions.observe({ type: 'input_audio_buffer.speech_started', item_id: 'user-1' })
  f.captions.observe({ type: 'response.created', response: { id: 'tool-1' } })
  f.captions.observe({ type: 'response.done', response: { id: 'tool-1' } })
  assert.equal(f.state.callCaption?.finalized, true)
  assert.equal(showVoiceTranscriptInHistory({ phase: 'final', streamId: 'user-1' }, f.state, true), true)
  f.captions.dispose()
})

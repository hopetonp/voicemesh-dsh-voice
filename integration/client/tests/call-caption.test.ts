import assert from 'node:assert/strict'
import { test } from 'node:test'
import { currentCallCaption, nextCallCaption } from '../src/client/call-caption.ts'
import type { VoicePhaseState } from '../src/client/state.ts'

const at = 10_000
const base: VoicePhaseState = {
  phase: 'idle', error: null, level: 0, activeSeconds: 0, transcript: '', transcriptChangedAt: 0,
  lastReply: '', replyChangedAt: 0, speechText: '', speechRevealed: '', vadStatus: null, notice: null,
}
const voice = (changes: Partial<VoicePhaseState>): VoicePhaseState => ({ ...base, ...changes })

test('shows the current speaker without waiting for a quiet period', () => {
  const caption = currentCallCaption(voice({ phase: 'listening', transcript: 'Can you help?', transcriptChangedAt: at - 200,
    lastReply: 'Yes', replyChangedAt: at - 300 }))
  assert.deepEqual(caption, { speaker: 'user', text: 'Can you help?', revealed: 'Can you help?' })
  assert.equal(currentCallCaption(voice({ phase: 'listening', transcript: 'Can you help?', transcriptChangedAt: at - 200,
    lastReply: 'Yes', replyChangedAt: at - 100 })), null)
  assert.equal(currentCallCaption(voice({ phase: 'preparing', lastReply: 'Yes' })), null)
  assert.equal(currentCallCaption(voice({ phase: 'speaking', lastReply: 'Yes' })), null)
})

test('shows generated assistant text with playback progress', () => {
  const caption = currentCallCaption(voice({ phase: 'speaking', speechText: 'Here is the answer', speechRevealed: 'Here is' }))
  assert.deepEqual(caption, { speaker: 'assistant', text: 'Here is the answer', revealed: 'Here is' })
})

test('a new user turn replaces generated assistant words during overlapping speech', () => {
  const caption = currentCallCaption(voice({ phase: 'speaking', transcript: 'My follow-up',
    speechText: 'The previous response', speechRevealed: 'The previous',
    callCaption: { id: 'input-2', role: 'user', finalized: false } }))
  assert.deepEqual(caption, { speaker: 'user', text: 'My follow-up', revealed: 'My follow-up' })
})

test('shows a live caption until its matching transcript is finalized', () => {
  const snapshot = voice({ phase: 'listening', lastReply: 'Answer',
    callCaption: { id: 'reply-1', role: 'assistant', finalized: false } })
  assert.deepEqual(currentCallCaption(snapshot), { speaker: 'assistant', text: 'Answer', revealed: 'Answer' })
  assert.equal(currentCallCaption(voice({ ...snapshot, callCaption: { ...snapshot.callCaption!, finalized: true } })), null)
})

test('hides old captions while parked', () => {
  assert.equal(currentCallCaption(voice({ phase: 'standby', transcript: 'Question', transcriptChangedAt: at })), null)
})

test('a finalized live caption leaves the panel immediately', () => {
  const snapshot = voice({ phase: 'listening', lastReply: 'Done', replyChangedAt: at,
    callCaption: { id: 'reply-1', role: 'assistant', finalized: true } })
  assert.equal(currentCallCaption(snapshot), null)
})

test('late captions cannot replay the previous assistant between listening and new user speech', () => {
  const finished = { ...nextCallCaption(undefined, 'answer-1', 'assistant'), finalized: true }
  const listening = voice({ phase: 'listening', lastReply: 'Previous answer', callCaption: finished })
  assert.equal(currentCallCaption(listening), null)
  const late = nextCallCaption(finished, 'answer-1', 'assistant')
  assert.equal(currentCallCaption({ ...listening, callCaption: late }), null)
  const question = nextCallCaption(late, 'question-2', 'user')
  assert.equal(currentCallCaption({ ...listening, callCaption: question }), null)
  assert.deepEqual(currentCallCaption({ ...listening, callCaption: question, transcript: 'My new question' }), {
    speaker: 'user', text: 'My new question', revealed: 'My new question',
  })
})

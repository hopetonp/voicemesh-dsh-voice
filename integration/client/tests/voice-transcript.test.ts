import assert from 'node:assert/strict'
import test from 'node:test'
import { createVoiceTranscriptDefinition, showVoiceTranscriptInHistory } from '../src/client/voice-transcript.ts'

test('a task-linked speech row yields to the ordinary coding message', () => {
  const definition = createVoiceTranscriptDefinition()
  const event = { type: 'plugin:voicemesh/transcript', seq: 1, time: 1,
    data: { conversationId: 'call', role: 'user', text: 'find package.json', streamId: 'spoken-1', phase: 'final' } }
  const match = { event }
  assert.equal(definition.buildViewNode?.({ key: 'spoken-1', id: 'spoken-1', matches: [match] } as never)?.data.text,
    'find package.json')
  const linked = { ...event, seq: 2, data: { ...event.data, taskRequestId: 'voice:request-1' } }
  assert.equal(definition.buildViewNode?.({ key: 'spoken-1', id: 'spoken-1', matches: [match, { event: linked }] } as never), null)
})

test('expanded panel owns live text; minimized panel yields it to history', () => {
  const live = { phase: 'update' as const, streamId: 'reply-1' }
  const final = { phase: 'final' as const, streamId: 'reply-1' }
  const expanded = { callPanelMinimized: false, callCaption: { id: 'reply-1', role: 'assistant' as const, finalized: false } }
  assert.equal(showVoiceTranscriptInHistory(live, expanded, true), false)
  assert.equal(showVoiceTranscriptInHistory(final, expanded, true), false)
  assert.equal(showVoiceTranscriptInHistory(live, { ...expanded, callPanelMinimized: true }, true), true)
  assert.equal(showVoiceTranscriptInHistory(final,
    { ...expanded, callCaption: { ...expanded.callCaption, finalized: true } }, true), true)
})

test('Pipeline caption hides only its own exchange while the panel is expanded', () => {
  const current = { conversationId: 'exchange-2', phase: 'final' as const, streamId: 'assistant' }
  const earlier = { ...current, conversationId: 'exchange-1' }
  const voice = { callPanelMinimized: false,
    callCaption: { id: 'exchange-2:assistant', role: 'assistant' as const, finalized: false } }
  assert.equal(showVoiceTranscriptInHistory(current, voice, true), false)
  assert.equal(showVoiceTranscriptInHistory(earlier, voice, true), true)
  assert.equal(showVoiceTranscriptInHistory(current, { ...voice, callPanelMinimized: true }, true), true)
  assert.equal(showVoiceTranscriptInHistory(current,
    { ...voice, callCaption: { ...voice.callCaption, finalized: true } }, true), true)
})

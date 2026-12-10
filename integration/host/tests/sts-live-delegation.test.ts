import assert from 'node:assert/strict'
import test from 'node:test'
import type { LiveTranscriptSink } from '@voicemesh/composer'
import { finalizeLiveTranscriptTurns } from '../src/live-transcript-finalizer.ts'
import { LiveDelegation } from '../src/sts-live-delegation.ts'

function capturedTranscripts() {
  const rows: { role: string; text: string; id: string; phase: string }[] = []
  const finalized: string[] = []
  const recording: LiveTranscriptSink = {
    async recordTranscript(role, text, _signal, id, phase) { rows.push({ role, text, id, phase }) },
  }
  const turns = finalizeLiveTranscriptTurns(recording, (role, id) => { finalized.push(`${role}:${id}`) }, () => {})
  return { rows, finalized, turns }
}

test('interleaved Live fragments keep one user turn before one assistant turn', async () => {
  const { rows, finalized, turns } = capturedTranscripts()
  const signal = new AbortController().signal
  assert.deepEqual(turns.recordCaption('user', 'How are you doing', 'user-1', signal),
    { type: 'voice.live-caption', role: 'user', text: 'How are you doing', id: 'user-1' })
  turns.recordCaption('assistant', "I'm here", 'assistant-1', signal)
  assert.deepEqual(turns.recordCaption('user', ' today', 'user-2', signal),
    { type: 'voice.live-caption', role: 'user', text: 'How are you doing today', id: 'user-1' })
  assert.deepEqual(turns.recordCaption('assistant', ' and ready to help', 'assistant-2', signal),
    { type: 'voice.live-caption', role: 'assistant', text: "I'm here and ready to help", id: 'assistant-1' })
  await turns.finishAssistant(signal)

  assert.deepEqual(rows.map(row => [row.role, row.id, row.phase, row.text]), [
    ['user', 'user-1', 'start', 'How are you doing'],
    ['user', 'user-1', 'final', 'How are you doing'],
    ['assistant', 'assistant-1', 'start', "I'm here"],
    ['user', 'user-1', 'final', 'How are you doing today'],
    ['assistant', 'assistant-1', 'update', "I'm here and ready to help"],
    ['assistant', 'assistant-1', 'final', "I'm here and ready to help"],
  ])
  assert.deepEqual(finalized, ['user:user-1', 'user:user-1', 'assistant:assistant-1'])
})

test('new user speech after playback becomes idle starts another turn', async () => {
  const { rows, turns } = capturedTranscripts()
  const signal = new AbortController().signal
  turns.recordCaption('user', 'First question', 'user-1', signal)
  turns.recordCaption('assistant', 'First answer', 'assistant-1', signal)
  turns.noteAssistantPlaybackIdle()
  const next = turns.recordCaption('user', 'Second question', 'user-2', signal)
  await turns.flush()
  assert.equal(next.id, 'user-2')
  assert.equal(rows.at(-1)?.id, 'user-2')
  assert.equal(rows.filter(row => row.role === 'assistant' && row.phase === 'final').length, 1)
})

test('audio idle pulses do not finalize an agent caption while it continues speaking', async () => {
  const { rows, finalized, turns } = capturedTranscripts()
  const signal = new AbortController().signal
  turns.recordCaption('assistant', "I'll check", 'assistant-1', signal)
  turns.noteAssistantPlaybackIdle()
  turns.beginAssistantPlayback()
  turns.recordCaption('assistant', 'again.', 'assistant-2', signal)
  turns.noteAssistantPlaybackIdle()
  turns.beginAssistantPlayback()
  turns.recordCaption('assistant', "Yep, it's there.", 'assistant-3', signal)
  await turns.flush()
  assert.equal(rows.at(-1)?.text, "I'll check again. Yep, it's there.")
  assert.equal(rows.filter(row => row.phase === 'final').length, 0)
  assert.deepEqual(finalized, [])
  turns.noteAssistantPlaybackIdle()
  turns.recordCaption('user', 'Thank you', 'user-1', signal)
  await turns.flush()
  assert.deepEqual(finalized, ['assistant:assistant-1'])
})

test('late assistant words amend the finished reply', async () => {
  const { rows, turns } = capturedTranscripts()
  const signal = new AbortController().signal
  turns.recordCaption('assistant', 'The answer is', 'assistant-1', signal)
  await turns.finishAssistant(signal)
  const late = turns.recordCaption('assistant', ' complete', 'assistant-2', signal)
  await turns.flush()
  assert.equal(late.id, 'assistant-1')
  assert.deepEqual(rows.at(-1), { role: 'assistant', id: 'assistant-1', phase: 'final', text: 'The answer is complete' })
})

test('separate provider speech segments retain a word gap', async () => {
  const { rows, turns } = capturedTranscripts()
  const signal = new AbortController().signal
  turns.recordCaption('assistant', "I'll check again.", 'assistant-1', signal)
  await turns.finishAssistant(signal)
  const next = turns.recordCaption('assistant', "Yep, it's there.", 'assistant-2', signal)
  await turns.flush()
  assert.equal(next.text, "I'll check again. Yep, it's there.")
  assert.equal(rows.at(-1)?.text, "I'll check again. Yep, it's there.")
})

test('durable writes finish before the caption completion event', async () => {
  const events: string[] = []
  const signal = new AbortController().signal
  const turns = finalizeLiveTranscriptTurns({
    async recordTranscript(_role, _text, _signal, _id, phase) { events.push(phase) },
  }, () => { events.push('handoff') }, () => {})
  turns.recordCaption('assistant', 'Done', 'reply-1', signal)
  await turns.finishAssistant(signal)
  assert.deepEqual(events, ['start', 'final', 'handoff'])
})

test('the host adapter projects an interleaved Live exchange as two speech rows', async () => {
  const rows: { role: string; id: string; phase: string; text: string }[] = []
  const signal = new AbortController().signal
  const tasks = { dispatch: async () => ({ requestId: 'unused' }), steer: async () => ({}), states: () => [] }
  const recording = { async recordTranscript(role: string, text: string, _signal: AbortSignal, id: string, phase: string) {
    rows.push({ role, id, phase, text })
  } }
  const delegation = new LiveDelegation(tasks as never, recording as never, async () => true,
    signal, 4096, () => {}, { waitMs: 100, quietMs: 20 })
  const fragment = (event_id: string, role: 'user' | 'assistant', delta: string, start_ms: number) =>
    ({ type: 'voice.live-transcript', event_id, role, delta, start_ms, end_ms: start_ms + 50 })
  try {
    const firstUser = await delegation.transcript(fragment('u1', 'user', 'How are you doing', 0))
    const firstAssistant = await delegation.transcript(fragment('a1', 'assistant', "I'm here", 100))
    const lateUser = await delegation.transcript(fragment('u2', 'user', ' today', 200))
    const restAssistant = await delegation.transcript(fragment('a2', 'assistant', ' and ready', 300))
    await delegation.finishAssistantTranscript(signal)
    assert.deepEqual([firstUser?.id, firstAssistant?.id, lateUser?.id, restAssistant?.id],
      ['user:u1', 'assistant:a1', 'user:u1', 'assistant:a1'])
    assert.deepEqual(rows.filter(row => row.phase === 'final').map(row => [row.role, row.id, row.text]), [
      ['user', 'user:u1', 'How are you doing'],
      ['user', 'user:u1', 'How are you doing today'],
      ['assistant', 'assistant:a1', "I'm here and ready"],
    ])
  } finally { await delegation.close() }
})

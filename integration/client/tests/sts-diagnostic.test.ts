import assert from 'node:assert/strict'
import test from 'node:test'
import { observeVoiceDiagnostic, type DiagnosticEntries, type DiagnosticVoice } from '../src/client/sts-diagnostic.ts'
function store<T>(initial: T) {
  let state = initial
  const listeners = new Set<() => void>()
  return { getSnapshot: () => state, subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }, set: (next: T) => { state = next; for (const fn of listeners) fn() }, listeners }
}
const code = '819374'
const spoken = 'eight one nine three seven four'
function fixture() {
  const events = store<DiagnosticEntries>({ entries: [] })
  const voice = store<DiagnosticVoice>({ phase: 'listening', transcript: '', lastReply: '', replyChangedAt: 0 })
  const abort = new AbortController()
  const verify = observeVoiceDiagnostic(events, voice, code)
  let result: boolean | 'no-tool' | 'no-audio' | undefined
  const promise = verify(abort.signal).then(value => { result = value; return value })
  const row = (seq: number, type: string, data: unknown) => ({ type: 'event', event: { seq, type, data } })
  const initial = [row(0, 'turn/start', { turn: 1 }), row(1, 'user/message', { content: `print ${code}` }), row(2, 'tool/call', { turn: 1, callId: 'call', arguments: `print ${code}` })]
  return { events, voice, abort, promise, row, initial, result: () => result }
}
test('requires real matching tool result and subsequent speaking caption', async () => {
  const f=fixture(); f.voice.set({ phase: 'listening', transcript: code, lastReply: '', replyChangedAt: 0 })
  f.events.set({ entries: [...f.initial, f.row(3, 'tool/result', { turn: 1, message: { toolCallId: 'call', content: code } })] })
  await Promise.resolve(); assert.equal(f.result(), undefined)
  f.voice.set({ phase: 'speaking', transcript: code, lastReply: code, replyChangedAt: Date.now() + 1 })
  await Promise.resolve(); assert.equal(f.result(), undefined)
  f.voice.set({ phase: 'listening', transcript: code, lastReply: code, replyChangedAt: Date.now() + 1 })
  assert.equal(await f.promise, true); assert.equal(f.events.listeners.size, 0); assert.equal(f.voice.listeners.size, 0)
})
test('rejects a mismatched or failed tool result and cleans up on cancellation', async () => {
  for (const message of [{ toolCallId: 'other', content: code }, { toolCallId: 'call', content: code, isError: true }]) {
    const f=fixture(); f.voice.set({ phase: 'speaking', transcript: code, lastReply: code, replyChangedAt: Date.now() + 1 })
    f.events.set({ entries: [...f.initial, f.row(3, 'tool/result', { turn: 1, message })] })
    await Promise.resolve(); assert.equal(f.result(), undefined); f.abort.abort(); assert.equal(await f.promise, 'no-tool')
    assert.equal(f.events.listeners.size, 0); assert.equal(f.voice.listeners.size, 0)
  }
})
test('does not accept an old event or a reply without playback', async () => {
  const f=fixture(); f.voice.set({ phase: 'listening', transcript: code, lastReply: code, replyChangedAt: Date.now() + 1 })
  f.events.set({ entries: [...f.initial, f.row(3, 'tool/result', { turn: 1, message: { toolCallId: 'call', content: code } })] })
  await Promise.resolve(); assert.equal(f.result(), undefined); f.abort.abort(); assert.equal(await f.promise, 'no-audio')
})

test('accepts spoken digit words and a caption finalized after playback', async () => {
  const f=fixture(); f.voice.set({ phase: 'listening', transcript: spoken, lastReply: '', replyChangedAt: 0 })
  f.events.set({ entries: [f.row(0, 'turn/start', { turn: 1 }), f.row(1, 'user/message', { content: `print ${spoken}` }), f.row(2, 'tool/call', { turn: 1, callId: 'call', arguments: `print ${spoken}` }), f.row(3, 'tool/result', { turn: 1, message: { toolCallId: 'call', content: spoken } })] })
  f.voice.set({ phase: 'speaking', transcript: spoken, lastReply: '', replyChangedAt: 0 })
  f.voice.set({ phase: 'listening', transcript: spoken, lastReply: spoken, replyChangedAt: Date.now() + 1 })
  assert.equal(await f.promise, true)
})

test('call ending reports the missing tool promptly', async () => {
  const f=fixture(); f.voice.set({ phase: 'listening', transcript: code, lastReply: '', replyChangedAt: 0 })
  f.voice.set({ phase: 'standby', transcript: code, lastReply: '', replyChangedAt: 0 })
  assert.equal(await f.promise, 'no-tool')
})

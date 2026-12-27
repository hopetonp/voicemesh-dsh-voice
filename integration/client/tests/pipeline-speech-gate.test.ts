import assert from 'node:assert/strict'
import test from 'node:test'
import { reconnectBeforePipelineSpeech } from '../src/client/pipeline-speech-gate.ts'

test('a coding result waits for standby reconnection before speech starts', async () => {
  let phase: 'standby' | 'listening' = 'standby'
  let connected!: () => void
  const ready = new Promise<void>(resolve => { connected = resolve })
  const events: string[] = []
  const speech = reconnectBeforePipelineSpeech(
    () => phase,
    async sessionId => { events.push(`resume:${sessionId}`); await ready; phase = 'listening' },
    async (_texts, onStart) => { events.push('speech'); onStart() },
  )
  const result = speech((async function* () { yield 'coding result' })(), () => events.push('audible'), new AbortController().signal, 'session-1')
  await Promise.resolve()
  assert.deepEqual(events, ['resume:session-1'])
  connected()
  await result
  assert.deepEqual(events, ['resume:session-1', 'speech', 'audible'])
})

test('a cancelled result does not speak after reconnection finishes', async () => {
  let connected!: () => void
  const ready = new Promise<void>(resolve => { connected = resolve })
  let spoke = false
  const controller = new AbortController()
  const speech = reconnectBeforePipelineSpeech(
    () => 'standby',
    async () => { await ready },
    async () => { spoke = true },
  )
  const result = speech((async function* () { yield 'stale result' })(), () => {}, controller.signal, 'session-1')
  controller.abort()
  connected()
  await assert.rejects(result, { name: 'AbortError' })
  assert.equal(spoke, false)
})

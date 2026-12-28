import assert from 'node:assert/strict'
import test from 'node:test'
import { GeminiDuplexEvents } from '../src/sts-gemini-duplex-events.ts'
import { StsResponseActivity } from '../src/sts-response-activity.ts'

test('Duplex coding completion can be announced when a function result produces no speech', () => {
  const adapter = new GeminiDuplexEvents()
  const activity = new StsResponseActivity()
  activity.begin() // The user's utterance is awaiting a provider response.
  const call = adapter.accept({ type: 'response.done', response: { status: 'completed', output: [
    { type: 'function_call', call_id: 'call-1', name: 'dispatch_coding_task', arguments: '{"instruction":"Check package.json"}' },
  ] } })
  assert.equal(call.length, 1)
  activity.finish() // The function call ends the provider response.
  assert.equal(activity.automaticResultSent(true), true)
  assert.equal(activity.active, false)

  // If the provider does speak after receiving the result, its actual output owns the gate.
  const spoken = adapter.accept({ type: 'response.created', response: { id: 'audio-2' } })
  assert.equal(spoken[0]?.type, 'response.created')
  activity.begin()
  assert.equal(activity.active, true)
  const idle = adapter.accept({ type: 'voice.duplex-idle' })
  assert.equal(idle[0]?.type, 'response.done')
  activity.finish()
  assert.equal(activity.active, false)
})

test('other realtime providers still await the response to their automatic tool result', () => {
  const activity = new StsResponseActivity()
  assert.equal(activity.automaticResultSent(false), false)
  assert.equal(activity.active, true)
  activity.finish()
  assert.equal(activity.active, false)
})

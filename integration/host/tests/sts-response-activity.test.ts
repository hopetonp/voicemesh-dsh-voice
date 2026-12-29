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
  const pcm = Buffer.alloc(4_800)
  for (let offset = 0; offset < pcm.length; offset += 2) pcm.writeInt16LE(1_024, offset)
  const spoken = adapter.accept({ type: 'response.output_audio.delta', response_id: 'out_0', item_id: 'out_0',
    content_index: 0, delta: pcm.toString('base64') })
  assert.equal(spoken[0]?.type, 'response.created')
  activity.begin()
  assert.equal(activity.active, true)
  assert.deepEqual(adapter.accept({ type: 'voice.duplex-idle' }), [])
  assert.equal(activity.active, true)
  const quiet = adapter.accept({ type: 'response.output_audio.delta', response_id: 'out_0', item_id: 'out_0',
    content_index: 0, delta: Buffer.alloc(38_400).toString('base64') })
  assert.equal(quiet[0]?.type, 'response.done')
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

test('late Duplex user transcript does not reopen a completed provider response', () => {
  const adapter = new GeminiDuplexEvents()
  const activity = new StsResponseActivity()
  activity.begin()
  const call = adapter.accept({ type: 'response.done', response: { status: 'completed', output: [
    { type: 'function_call', call_id: 'call-2', name: 'dispatch_coding_task', arguments: '{"instruction":"Check package.json"}' },
  ] } })
  assert.equal(call.length, 1)
  activity.finish()
  assert.equal(activity.automaticResultSent(true), true)
  const lateTranscript = adapter.accept({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Check package.json' })
  assert.equal(lateTranscript[0]?.type, 'input_audio_buffer.speech_stopped')
  assert.equal(activity.speechStopped(true), true)
  assert.equal(activity.active, false)
})

test('other realtime providers keep awaiting a response after user speech stops', () => {
  const activity = new StsResponseActivity()
  assert.equal(activity.speechStopped(false), false)
  assert.equal(activity.active, true)
})

test('late Duplex transcript does not interrupt provider speech already in progress', () => {
  const activity = new StsResponseActivity()
  activity.begin()
  assert.equal(activity.speechStopped(true), true)
  assert.equal(activity.active, true)
})

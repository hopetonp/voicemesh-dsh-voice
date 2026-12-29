import assert from 'node:assert/strict'
import test from 'node:test'
import { GeminiDuplexEvents, duplexStatusEvents, routeDuplexEvent } from '../src/sts-gemini-duplex-events.ts'

const voiced = Buffer.alloc(4_800)
for (let offset = 0; offset < voiced.length; offset += 2) voiced.writeInt16LE(1_024, offset)
const carrier = (pcm: Buffer) => ({ type: 'response.output_audio.delta', response_id: 'out_0',
  item_id: 'out_0', content_index: 0, delta: pcm.toString('base64') })
const silence = (samples: number) => carrier(Buffer.alloc(samples * 2))
const done = (id: string) => ({ type: 'response.done', response: { id, status: 'completed', output: [] } })

test('Duplex opens playback on audible PCM, not its continuous silent carrier', () => {
  const events = new GeminiDuplexEvents()
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'out_0' } }), [])
  assert.deepEqual(events.accept(silence(24_000)), [])
  const roomTone = Buffer.alloc(4_800)
  for (let offset = 0; offset < roomTone.length; offset += 2) roomTone.writeInt16LE(100, offset)
  assert.deepEqual(events.accept(carrier(roomTone)), [])
  assert.deepEqual(events.accept({ type: 'response.output_audio_transcript.delta', response_id: 'text-1', transcript: 'Good' }), [])
  assert.deepEqual(events.accept({ type: 'response.output_audio_transcript.done', response_id: 'text-1', transcript: 'Good morning' }), [])
  assert.deepEqual(events.accept(carrier(voiced)), [
    { type: 'response.created', response: { id: 'duplex-response:1' } },
    { type: 'response.output_audio_transcript.delta', response_id: 'duplex-response:1', delta: 'Good morning' },
    { type: 'response.output_audio_transcript.done', response_id: 'duplex-response:1', transcript: 'Good morning' },
    { ...carrier(voiced), response_id: 'duplex-response:1', item_id: 'duplex-response:1' },
  ])
  assert.deepEqual(events.accept(silence(19_200)), [done('duplex-response:1')])
  assert.deepEqual(events.accept(silence(24_000)), [])
})

test('a short PCM pause does not split speech, but sustained silence does', () => {
  const events = new GeminiDuplexEvents()
  events.accept(carrier(voiced))
  assert.deepEqual(events.accept(silence(10_000)), [
    { ...silence(10_000), response_id: 'duplex-response:1', item_id: 'duplex-response:1' },
  ])
  assert.deepEqual(events.accept(carrier(voiced)), [
    { ...carrier(voiced), response_id: 'duplex-response:1', item_id: 'duplex-response:1' },
  ])
  assert.deepEqual(events.accept(silence(19_200)), [done('duplex-response:1')])
  assert.deepEqual(events.accept(carrier(voiced)), [
    { type: 'response.created', response: { id: 'duplex-response:2' } },
    { ...carrier(voiced), response_id: 'duplex-response:2', item_id: 'duplex-response:2' },
  ])
})

test('Duplex tool call ends preceding speech and a later acknowledgment is a separate response', () => {
  const events = new GeminiDuplexEvents()
  events.accept(carrier(voiced))
  const call = { type: 'function_call', call_id: 'call-1', name: 'dispatch_coding_task', arguments: '{}' }
  assert.deepEqual(events.accept({ type: 'response.done', response: { status: 'completed', output: [call] } }), [
    done('duplex-response:1'),
    { type: 'response.done', response: { id: 'duplex-call:call-1', status: 'completed', output: [call] } },
  ])
  assert.deepEqual(events.accept(silence(24_000)), [])
  assert.deepEqual(events.accept(carrier(voiced)), [
    { type: 'response.created', response: { id: 'duplex-response:2' } },
    { ...carrier(voiced), response_id: 'duplex-response:2', item_id: 'duplex-response:2' },
  ])
  assert.deepEqual(events.accept(silence(19_200)), [done('duplex-response:2')])
})

test('Duplex tool call without speech still reaches the host', () => {
  const events = new GeminiDuplexEvents()
  const call = { type: 'function_call', call_id: 'call-1', name: 'dispatch_coding_task', arguments: '{}' }
  assert.deepEqual(events.accept({ type: 'response.done', response: { status: 'completed', output: [call] } }), [
    { type: 'response.done', response: { id: 'duplex-call:call-1', status: 'completed', output: [call] } },
  ])
})

test('provider idle between audio chunks does not finish audible playback', () => {
  const events = new GeminiDuplexEvents()
  events.accept(carrier(voiced))
  assert.deepEqual(events.accept({ type: 'voice.duplex-idle' }), [])
  assert.deepEqual(events.accept(carrier(voiced)), [
    { ...carrier(voiced), response_id: 'duplex-response:1', item_id: 'duplex-response:1' },
  ])
  assert.deepEqual(events.accept({ type: 'response.done', response: { status: 'completed', output: [] } }), [])
  assert.deepEqual(events.accept(silence(19_200)), [done('duplex-response:1')])
})

test('explicit audio stop completes playback without trailing PCM', () => {
  const events = new GeminiDuplexEvents()
  events.accept(carrier(voiced))
  assert.deepEqual(duplexStatusEvents({ event_type: 'output.audio.stop' }, [
    { type: 'response.done', response: { status: 'completed', output: [] } },
  ]), [
    { type: 'response.done', response: { status: 'completed', output: [] } },
    { type: 'voice.duplex-audio-stop' },
  ])
  assert.deepEqual(events.accept({ type: 'voice.duplex-audio-stop' }), [done('duplex-response:1')])
  assert.deepEqual(events.accept({ type: 'voice.duplex-audio-stop' }), [])
})

test('rotating provider stream IDs do not change an audible response identity', () => {
  const events = new GeminiDuplexEvents()
  events.accept(carrier(voiced))
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'out_1' } }), [])
  assert.deepEqual(events.accept({ ...carrier(voiced), response_id: 'out_1', item_id: 'out_1' }), [
    { ...carrier(voiced), response_id: 'duplex-response:1', item_id: 'duplex-response:1' },
  ])
})

test('user transcription does not cut an overlapping Duplex reply', () => {
  const events = new GeminiDuplexEvents()
  events.accept(carrier(voiced))
  assert.deepEqual(events.accept({ type: 'input_audio_buffer.speech_started' }), [{ type: 'voice.input-started' }])
  assert.deepEqual(events.accept({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' }), [
    { type: 'input_audio_buffer.speech_stopped' },
    { type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' },
  ])
  assert.deepEqual(events.accept(silence(19_200)), [done('duplex-response:1')])
})

test('invalid PCM fails at the provider event boundary', () => {
  const events = new GeminiDuplexEvents()
  assert.throws(() => events.accept(carrier(Buffer.of(1))), /complete PCM16/)
})

test('the host result replaces a late provider continuation until the next user turn', () => {
  const events = new GeminiDuplexEvents()
  events.claimHostSpeech()
  assert.deepEqual(events.accept({ type: 'response.output_audio_transcript.delta', response_id: 'stale',
    transcript: 'Still working on it' }), [])
  assert.deepEqual(events.accept(carrier(voiced)), [])
  const hostResult = { type: 'response.created', response: { id: 'duplex-speech:task-1' } }
  assert.deepEqual(routeDuplexEvent(events, hostResult, true), [hostResult])
  assert.deepEqual(events.accept(silence(24_000)), [])
  assert.deepEqual(events.accept({ type: 'input_audio_buffer.speech_started' }), [{ type: 'voice.input-started' }])
  assert.deepEqual(events.accept(carrier(voiced)), [
    { type: 'response.created', response: { id: 'duplex-response:1' } },
    { ...carrier(voiced), response_id: 'duplex-response:1', item_id: 'duplex-response:1' },
  ])
})

test('failed host synthesis releases its provider speech claim without undoing a newer user turn', () => {
  const events = new GeminiDuplexEvents()
  const claim = events.claimHostSpeech()
  assert.deepEqual(events.accept(carrier(voiced)), [])
  claim.finish(false)
  assert.equal(events.accept(carrier(voiced))[0]?.type, 'response.created')

  const next = new GeminiDuplexEvents()
  const staleClaim = next.claimHostSpeech()
  next.accept({ type: 'input_audio_buffer.speech_started' })
  next.claimHostSpeech()
  staleClaim.finish(false)
  assert.deepEqual(next.accept(carrier(voiced)), [])
})

test('a short new user turn invalidates host TTS while it is being synthesized', () => {
  const events = new GeminiDuplexEvents()
  const claim = events.claimHostSpeech()
  events.accept({ type: 'input_audio_buffer.speech_started' })
  events.accept({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'next-user', transcript: 'Wait' })
  assert.equal(claim.active(), false)
  assert.equal(claim.begin(), false)
  claim.finish(false)
  assert.equal(events.accept(carrier(voiced))[0]?.type, 'response.created')
})

test('provider output remains muted through a user barge-in during host audio emission', () => {
  const events = new GeminiDuplexEvents()
  const claim = events.claimHostSpeech()
  assert.equal(claim.begin(), true)
  events.accept({ type: 'input_audio_buffer.speech_started' })
  assert.equal(claim.active(), false)
  assert.deepEqual(events.accept(carrier(voiced)), [])
  claim.finish(true)
  assert.equal(events.accept(carrier(voiced))[0]?.type, 'response.created')
})

test('a suppressed provider tool call receives an error instead of dispatching another task', () => {
  const events = new GeminiDuplexEvents()
  events.claimHostSpeech()
  assert.deepEqual(events.accept({ type: 'response.done', response: { status: 'completed', output: [
    { type: 'function_call', call_id: 'stale-call', name: 'dispatch_coding_task', arguments: '{}' },
  ] } }), [{ type: 'voice.duplex-suppressed-call', call_id: 'stale-call' }])
})

test('host speech claim forgets an interrupted provider audio segment', () => {
  const events = new GeminiDuplexEvents()
  events.accept(carrier(voiced))
  events.claimHostSpeech()
  assert.deepEqual(events.accept({ type: 'voice.duplex-audio-stop' }), [])
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { GeminiDuplexEvents, duplexStatusEvents } from '../src/sts-gemini-duplex-events.ts'

test('Duplex speech keeps its transcript on the active audio response and releases the user turn', () => {
  const events = new GeminiDuplexEvents()
  assert.deepEqual(events.accept({ type: 'input_audio_buffer.speech_started' }), [{ type: 'voice.input-started' }])
  assert.deepEqual(events.accept({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' }), [
    { type: 'input_audio_buffer.speech_stopped' },
    { type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' },
  ])
  assert.deepEqual(events.accept({ type: 'response.output_audio_transcript.delta', response_id: 'text-1', transcript: 'Good' }), [])
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'audio-1' } }), [
    { type: 'response.created', response: { id: 'duplex-response:1' } },
    { type: 'response.output_audio_transcript.delta', response_id: 'duplex-response:1', delta: 'Good' },
  ])
  assert.deepEqual(events.accept({ type: 'response.output_audio_transcript.delta', response_id: 'text-1', transcript: 'Good morning' }), [
    { type: 'response.output_audio_transcript.delta', response_id: 'duplex-response:1', delta: ' morning' },
  ])
  assert.deepEqual(events.accept({ type: 'response.done', response: { status: 'completed', output: [] } }), [])
  assert.deepEqual(events.accept({ type: 'voice.duplex-idle' }), [
    { type: 'response.done', response: { id: 'duplex-response:1', status: 'completed', output: [] } },
  ])
  assert.deepEqual(events.accept({ type: 'response.output_audio_transcript.done', response_id: 'text-1', transcript: 'Good morning' }), [
    { type: 'response.output_audio_transcript.done', response_id: 'duplex-response:1', transcript: 'Good morning' },
  ])
})

test('Duplex tool calls have a response identity for the host task handler', () => {
  const events = new GeminiDuplexEvents()
  assert.deepEqual(events.accept({ type: 'response.done', response: { status: 'completed', output: [
    { type: 'function_call', call_id: 'call-1', name: 'dispatch_coding_task', arguments: '{}' },
  ] } }), [{ type: 'response.done', response: { id: 'duplex-call:call-1', status: 'completed', output: [
    { type: 'function_call', call_id: 'call-1', name: 'dispatch_coding_task', arguments: '{}' },
  ] } }])
})

test('Duplex tool call completes preceding speech so coding results can follow playback', () => {
  const events = new GeminiDuplexEvents()
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'audio-1' } }), [
    { type: 'response.created', response: { id: 'duplex-response:1' } },
  ])
  assert.deepEqual(events.accept({ type: 'response.done', response: { status: 'completed', output: [
    { type: 'function_call', call_id: 'call-1', name: 'dispatch_coding_task', arguments: '{}' },
  ] } }), [
    { type: 'response.done', response: { id: 'duplex-response:1', status: 'completed', output: [] } },
    { type: 'response.done', response: { id: 'duplex-call:call-1', status: 'completed', output: [
      { type: 'function_call', call_id: 'call-1', name: 'dispatch_coding_task', arguments: '{}' },
    ] } },
  ])
  assert.deepEqual(events.accept({ type: 'voice.duplex-idle' }), [])
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'audio-2' } }), [
    { type: 'response.created', response: { id: 'duplex-response:2' } },
  ])
})

test('overlapping user transcription does not cut an already playing Duplex reply', () => {
  const events = new GeminiDuplexEvents()
  events.accept({ type: 'response.created', response: { id: 'audio-1' } })
  assert.deepEqual(events.accept({ type: 'input_audio_buffer.speech_started' }), [{ type: 'voice.input-started' }])
  assert.deepEqual(events.accept({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' }), [
    { type: 'input_audio_buffer.speech_stopped' },
    { type: 'conversation.item.input_audio_transcription.completed', item_id: 'user-1', transcript: 'Hello' },
  ])
  assert.deepEqual(events.accept({ type: 'response.done', response: { status: 'completed', output: [] } }), [])
  assert.deepEqual(events.accept({ type: 'voice.duplex-idle' }), [
    { type: 'response.done', response: { id: 'duplex-response:1', status: 'completed', output: [] } },
  ])
  assert.deepEqual(events.accept({ type: 'input_audio_buffer.speech_started' }), [{ type: 'voice.input-started' }])
})

test('reused provider stream ids receive distinct host response ids', () => {
  const events = new GeminiDuplexEvents()
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'duplex-audio' } }), [
    { type: 'response.created', response: { id: 'duplex-response:1' } },
  ])
  assert.deepEqual(events.accept({ type: 'response.output_audio.delta', response_id: 'duplex-audio', item_id: 'duplex-audio', content_index: 0, delta: 'AA==' }), [
    { type: 'response.output_audio.delta', response_id: 'duplex-response:1', item_id: 'duplex-response:1', content_index: 0, delta: 'AA==' },
  ])
  events.accept({ type: 'response.done', response: { status: 'completed', output: [] } })
  events.accept({ type: 'voice.duplex-idle' })
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'duplex-audio' } }), [
    { type: 'response.created', response: { id: 'duplex-response:2' } },
  ])
})

test('rotating provider audio streams remain one playback response until idle', () => {
  const events = new GeminiDuplexEvents()
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'stream-a' } }), [
    { type: 'response.created', response: { id: 'duplex-response:1' } },
  ])
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'stream-b' } }), [])
  assert.deepEqual(events.accept({ type: 'response.output_audio.delta', response_id: 'stream-b', item_id: 'stream-b', content_index: 0, delta: 'AA==' }), [
    { type: 'response.output_audio.delta', response_id: 'duplex-response:1', item_id: 'duplex-response:1', content_index: 0, delta: 'AA==' },
  ])
  assert.deepEqual(events.accept({ type: 'response.done', response: { status: 'completed', output: [] } }), [])
  assert.deepEqual(events.accept({ type: 'voice.duplex-idle' }), [
    { type: 'response.done', response: { id: 'duplex-response:1', status: 'completed', output: [] } },
  ])
  assert.deepEqual(events.accept({ type: 'voice.duplex-idle' }), [])
  assert.deepEqual(events.accept({ type: 'response.created', response: { id: 'stream-a' } }), [
    { type: 'response.created', response: { id: 'duplex-response:2' } },
  ])
})

test('Duplex idle is delivered even when the per-stream decoder already closed audio', () => {
  assert.deepEqual(duplexStatusEvents({ event_type: 'output.audio.stop' }, [
    { type: 'response.done', response: { status: 'completed', output: [] } },
  ]), [{ type: 'response.done', response: { status: 'completed', output: [] } }])
  assert.deepEqual(duplexStatusEvents({ event_type: 'interaction.status_update', status: 'idle' }, []), [
    { type: 'voice.duplex-idle' },
  ])
})

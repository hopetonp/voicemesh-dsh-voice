import assert from 'node:assert/strict'
import test from 'node:test'
import { GeminiDuplexEvents, routeDuplexEvent } from '../src/sts-gemini-duplex-events.ts'
import { duplexReadBackSpeech, duplexSpeechEvents, duplexTaskSpeech } from '../src/sts-gemini-duplex-speech.ts'

test('Duplex speaks the coding result summary after the task ends', () => {
  assert.equal(duplexTaskSpeech({ status: 'completed', text: 'The change is installed and tested.\n\n## Details\nThree files changed.' }),
    'The change is installed and tested.')
  assert.equal(duplexTaskSpeech({ status: 'failed', text: 'Partial work' }),
    'The coding task failed. Check the written conversation for details.')
})

test('Duplex panel read-back uses saved output and reports truncation', () => {
  assert.equal(duplexReadBackSpeech({ text: 'Answer from storage.', truncated: true, status: 'completed' }),
    'Answer from storage. This is a shortened version of the saved output.')
  assert.equal(duplexReadBackSpeech({ text: '', truncated: false }), 'There is no saved output for that result.')
})

test('Duplex synthesis reaches the existing voice panel as one ordered response', () => {
  const events = duplexSpeechEvents('speech-1', 'Work completed.', Buffer.from([1, 2, 3, 4]))
  assert.deepEqual(events, [
    { type: 'response.created', response: { id: 'speech-1' } },
    { type: 'response.output_audio_transcript.delta', response_id: 'speech-1', delta: 'Work completed.' },
    { type: 'response.output_audio.delta', response_id: 'speech-1', item_id: 'speech-1', content_index: 0, delta: 'AQIDBA==' },
    { type: 'response.output_audio_transcript.done', response_id: 'speech-1', transcript: 'Work completed.' },
    { type: 'response.done', response: { id: 'speech-1', status: 'completed', output: [] } },
  ])
})

test('host speech reaches the consumer without provider id remapping', () => {
  const adapter = new GeminiDuplexEvents()
  const received = duplexSpeechEvents('duplex-speech:1', 'Work completed.', Buffer.from([1, 2]))
    .flatMap(event => routeDuplexEvent(adapter, event, true))
  const response = received.find(event => event.type === 'response.created')
  const delta = received.find(event => event.type === 'response.output_audio_transcript.delta')
  const audio = received.find(event => event.type === 'response.output_audio.delta')
  assert.deepEqual(response, { type: 'response.created', response: { id: 'duplex-speech:1' } })
  assert.equal(delta?.response_id, 'duplex-speech:1')
  assert.equal(delta?.delta, 'Work completed.')
  assert.equal(audio?.response_id, 'duplex-speech:1')
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PipelineConversation, type PipelineConversationDeps } from '../src/client/pipeline-conversation.ts'

function stream(content: string, call?: string): Response {
  const delta = call ? { content, tool_calls: [{ index: 0, id: 'call-1', function: { name: call, arguments: '{}' } }] } : { content }
  return new Response(`data: ${JSON.stringify({ choices: [{ delta, finish_reason: 'stop' }] })}\n\n`, { headers: { 'content-type': 'text/event-stream' } })
}

for (const content of ['__SILENT__', ' SILENT ', 'SILENCE', '**SILENT**', '`__SILENCE__`', '', '  ']) {
  test(`discards speculative ${JSON.stringify(content)} and requests the final answer`, async () => {
    let requests = 0
    const deps: PipelineConversationDeps = {
      request: async () => stream(++requests === 1 ? content : 'Final answer.'),
      tool: async () => ({}), contextTurns: () => 2, toolRounds: () => 1,
      responseDetail: () => 'concise', progressMode: () => 'outcome', plainLanguageSummaries: () => false,
      endConversationEnabled: () => false, voiceIdentity: () => 'Assistant',
    }
    const conversation = new PipelineConversation(deps)
    conversation.prepare('hello', async () => {})
    const spoken: string[] = []
    assert.equal(await conversation.run('hello', 'user', text => spoken.push(text), new AbortController().signal), 'Final answer.')
    assert.deepEqual(spoken, ['Final answer.'])
    assert.equal(requests, 2)
  })
}

test('reuses a valid speculative answer', async () => {
  let requests = 0
  const deps: PipelineConversationDeps = {
    request: async () => { requests++; return stream('Ready.') }, tool: async () => ({}),
    contextTurns: () => 2, toolRounds: () => 1, responseDetail: () => 'concise', progressMode: () => 'outcome',
    plainLanguageSummaries: () => false, endConversationEnabled: () => false, voiceIdentity: () => 'Assistant',
  }
  const conversation = new PipelineConversation(deps)
  conversation.prepare('hello', async () => {})
  assert.equal(await conversation.run('hello', 'user', () => {}, new AbortController().signal), 'Ready.')
  assert.equal(requests, 1)
})

test('discards a speculative tool call', async () => {
  let requests = 0
  const calls: string[] = []
  const deps: PipelineConversationDeps = {
    request: async () => ++requests === 1 ? stream('', 'get_last_output') : stream('Done.'),
    tool: async name => { calls.push(name); return {} }, contextTurns: () => 2, toolRounds: () => 1,
    responseDetail: () => 'concise', progressMode: () => 'outcome', plainLanguageSummaries: () => false,
    endConversationEnabled: () => false, voiceIdentity: () => 'Assistant',
  }
  const conversation = new PipelineConversation(deps)
  conversation.prepare('hello', async () => {})
  assert.equal(await conversation.run('hello', 'user', () => {}, new AbortController().signal), 'Done.')
  assert.deepEqual(calls, [])
  assert.equal(requests, 2)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { BusyTaskChoice } from '../src/busy-task-choice.ts'

function fixture() {
  const calls: string[] = []
  let busy = true
  const tasks = {
    async dispatch(_id: string, input: { instruction: string }) { calls.push(`normal:${input.instruction}`); return { requestId: 'normal' } },
    async dispatchQueued(_id: string, input: { instruction: string }) { calls.push(`queue:${input.instruction}`); return { requestId: 'queue' } },
    async dispatchParallel(_id: string, input: { instruction: string }) { calls.push(`parallel:${input.instruction}`); return { requestId: 'parallel' } },
    async steer(_id: string, input: { instruction: string }) { calls.push(`steer:${input.instruction}`); return [] },
    states: () => [],
  }
  const choice = new BusyTaskChoice(tasks as never, () => busy)
  return { choice, calls, idle: () => { busy = false } }
}

test('a busy agent waits for an explicit queue choice and preserves the original request', async () => {
  const { choice, calls } = fixture()
  const request = [{ role: 'user', text: 'Update the README' }]
  assert.equal(choice.request(request), 'Update the README')
  assert.equal(await choice.classify(request[0]!.text), 'clarify')
  assert.deepEqual(calls, [])
  const instruction = choice.request([{ role: 'user', text: 'Queue it for later' }])
  assert.equal(await choice.classify('Queue it for later'), 'coding')
  assert.equal(instruction, 'Update the README')
  await choice.dispatch('one', { instruction }, new AbortController().signal)
  assert.deepEqual(calls, ['queue:Update the README'])
})

test('parallel choice starts a separate task even when Composer sees active voice work', async () => {
  const { choice, calls } = fixture()
  assert.equal(await choice.classify('Review the tests'), 'clarify')
  const instruction = choice.request([{ role: 'user', text: 'Run it in parallel' }])
  assert.equal(await choice.classify('Run it in parallel'), 'coding')
  await choice.steer('two', { instruction }, new AbortController().signal)
  assert.deepEqual(calls, ['parallel:Review the tests'])
})

test('cancelling a choice starts no work; an idle agent uses ordinary admission', async () => {
  const { choice, calls, idle } = fixture()
  assert.equal(await choice.classify('Inspect the file'), 'clarify')
  assert.equal(await choice.classify('Never mind'), 'ignore')
  idle()
  assert.equal(await choice.classify('Inspect the file'), 'coding')
  await choice.dispatch('three', { instruction: 'Inspect the file' }, new AbortController().signal)
  assert.deepEqual(calls, ['normal:Inspect the file'])
})

test('a Chinese request asks and accepts a choice in Chinese', async () => {
  const { choice, calls } = fixture()
  assert.equal(await choice.classify('检查这个文件'), 'clarify')
  assert.match(choice.question, /排队/)
  const instruction = choice.request([{ role: 'user', text: '并行执行' }])
  assert.equal(await choice.classify('并行执行'), 'coding')
  await choice.dispatch('four', { instruction }, new AbortController().signal)
  assert.deepEqual(calls, ['parallel:检查这个文件'])
})

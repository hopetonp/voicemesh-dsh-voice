import assert from 'node:assert/strict'
import test from 'node:test'
import { StsTasks } from '../src/sts-tasks.ts'

process.env.VOICEMESH_VOICE_EVENTS_DB = ':memory:'

test('parallel child survives voice cancellation and reports its disposed result', async () => {
  const result = Promise.withResolvers<{ stopReason: 'completed'; output: { type: 'text'; text: string }[] }>()
  let childSignal: AbortSignal | undefined
  let disposals = 0
  let starts = 0
  const session = { id: 'parallel-test', ownEvents: () => [] }
  const parent = { session }
  const tasks = new StsTasks(session as never, 'conversation' as never, {} as never, {} as never, {
    parent: parent as never,
    subagents: { async startActivation(request) {
      assert.equal(request.provider, 'spawn')
      assert.equal(request.delivery, 'caller')
      assert.equal(request.parent, parent)
      starts++
      childSignal = request.signal
      return { result: result.promise, async dispose() { disposals++ } } as never
    } },
  })
  const settled = Promise.withResolvers<void>()
  tasks.setParallelSettledListener(() => settled.resolve())
  const voice = new AbortController()
  const initial = await tasks.dispatchParallel('call', { instruction: 'Change the code' }, voice.signal)
  assert.equal(initial.status, 'running')
  voice.abort()
  assert.equal(childSignal?.aborted, false)
  result.resolve({ stopReason: 'completed', output: [{ type: 'text', text: 'Done' }] })
  await settled.promise
  assert.equal(disposals, 1)
  assert.deepEqual(tasks.states().map(({ status, text }) => ({ status, text })), [{ status: 'completed', text: 'Done' }])
  assert.equal((await tasks.dispatchParallel('call', { instruction: 'Change the code' }, new AbortController().signal)).status, 'completed')
  assert.equal(starts, 1)
})

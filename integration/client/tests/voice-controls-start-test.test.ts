import assert from 'node:assert/strict'
import test from 'node:test'
import { createVoiceControls } from '../src/client/voice-controls.ts'
const id = 'test-session' as never
function fixture() {
  const calls: string[] = []
  let resolve!: () => void
  let reject!: (error: Error) => void
  const ready = new Promise<void>((a, b) => { resolve = a; reject = b })
  const adapter = { start: async () => { calls.push('start'); await ready }, stop: () => { calls.push('stop') }, standby() {}, async readBackOutput() {} }
  return { calls, resolve, reject, controls: createVoiceControls(() => adapter) }
}
test('test waits for normal readiness and stops its call', async () => {
  const f = fixture(); let settled = false
  const p = f.controls.testStart(id).then(value => { settled = true; return value })
  await Promise.resolve(); assert.equal(settled, false); assert.deepEqual(f.calls, ['start'])
  f.resolve(); assert.equal(await p, true); assert.deepEqual(f.calls, ['start', 'stop'])
})
test('failed normal startup is rejected and cleaned up', async () => {
  const f = fixture(); const p = f.controls.testStart(id); f.reject(new Error('startup rejected'))
  await assert.rejects(p, /startup rejected/); assert.deepEqual(f.calls, ['start', 'stop'])
})
test('pre-existing call is left alone', async () => {
  const f = fixture(); const active = f.controls.start(id); f.resolve(); await active
  assert.equal(await f.controls.testStart(id), 'busy'); assert.deepEqual(f.calls, ['start'])
})
test('replacement call is not stopped by test cleanup', async () => {
  const f = fixture(); const testCall = f.controls.testStart(id); const replacement = f.controls.start(id)
  f.resolve(); assert.equal(await testCall, false); await replacement; assert.deepEqual(f.calls, ['start', 'start'])
})

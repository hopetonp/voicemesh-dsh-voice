import assert from 'node:assert/strict'
import test from 'node:test'
import { closeLiveAfterAbort } from '../src/sts-close.ts'

test('normal stop contains a pending transcript abort and continues cleanup', async () => {
  const owner = new AbortController()
  const pending = new Promise<void>((_resolve, reject) => owner.signal.addEventListener('abort', () => reject(owner.signal.reason), { once: true }))
  owner.abort()
  await closeLiveAfterAbort(() => pending, owner.signal)
  assert.equal(owner.signal.aborted, true)
})

test('unexpected cleanup failure is reported without escaping', async () => {
  const owner = new AbortController()
  const original = console.warn
  const messages: unknown[] = []
  console.warn = value => { messages.push(value) }
  try { await closeLiveAfterAbort(async () => { throw new Error('private payload') }, owner.signal) }
  finally { console.warn = original }
  assert.deepEqual(messages, ['Voice transcript cleanup failed'])
})

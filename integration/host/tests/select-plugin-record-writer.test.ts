import assert from 'node:assert/strict'
import test from 'node:test'
import { selectPluginRecordWriter } from '../src/select-plugin-record-writer.ts'

test('prefers the running Session store and supports the legacy writer', async () => {
  const current = () => 1, legacy = () => 2
  assert.equal(await selectPluginRecordWriter(async () => current, legacy), current)
  assert.equal(await selectPluginRecordWriter(async () => undefined, legacy), legacy)
  await assert.rejects(selectPluginRecordWriter(async () => undefined, undefined), /compatible plugin record writer/)
})

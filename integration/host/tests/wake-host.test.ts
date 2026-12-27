import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createWakeChannelHandler, drainWakeMessages, receiveWakeMessage } from '../src/wake-channel.ts'
import { assembleWakeReadiness, resolveWakeReadinessRequest } from '../src/wake-readiness.ts'
import type { LocalModel } from '../src/local-voice.ts'

function spotter() {
  const fed: Uint8Array[] = []
  let detected: ((detection: { keyword: string; startTime: number }) => void) | undefined
  let failed: ((error: Error) => void) | undefined
  return {
    fed,
    fire(keyword: string) { detected?.({ keyword, startTime: 0 }) },
    fail(message: string) { failed?.(new Error(message)) },
    handle: {
      feed(pcm16: Uint8Array) { fed.push(pcm16) },
      onDetection(handler: typeof detected) { detected = handler; return () => { detected = undefined } },
      onFailure(handler: typeof failed) { failed = handler; return () => { failed = undefined } },
      async close() {},
    },
  }
}

test('wake detections leave immediately with the active park token', async () => {
  const native = spotter()
  const channel = createWakeChannelHandler(native.handle)
  const sent: string[] = []
  const unsubscribe = channel.onPending(() => sent.push(...drainWakeMessages(channel)))
  receiveWakeMessage(channel, new Uint8Array([1]), undefined)
  assert.equal(native.fed.length, 0)
  receiveWakeMessage(channel, undefined, JSON.stringify({ type: 'park', token: 'cycle-1' }))
  receiveWakeMessage(channel, new Uint8Array([2]), undefined)
  assert.equal(native.fed.length, 1)
  native.fire('assistant')
  assert.deepEqual(sent.map(JSON.parse), [{ type: 'detection', token: 'cycle-1', keyword: 'assistant' }])
  native.fail('worker failed')
  assert.deepEqual(sent.map(JSON.parse)[1], { type: 'failure', message: 'worker failed' })
  native.fire('too late')
  assert.equal(sent.length, 2)
  unsubscribe()
  await channel.close()
})

test('wake readiness checks installed capabilities and probes the pack', async () => {
  const root = await mkdtemp(join(tmpdir(), 'voice-wake-test-'))
  const runtime = join(root, 'runtime'), models = join(root, 'models')
  try {
    await mkdir(runtime); await mkdir(models)
    await writeFile(join(runtime, 'worker.mjs'), '')
    await writeFile(join(runtime, '.capabilities.json'), JSON.stringify({ version: '0.1.0', ops: ['kws'], writtenAt: 'now' }))
    const model: LocalModel = {
      id: 'wake-en', path: join(models, 'wake-en'), kind: 'kws', name: 'Wake', languages: ['en-US'],
      sourceUrl: 'https://example.com', voices: [],
      kws: { encoder: 'encoder.onnx', decoder: 'decoder.onnx', joiner: 'joiner.onnx', tokens: 'tokens.txt' },
    }
    const resolved = resolveWakeReadinessRequest({ modelId: 'wake-en' }, models)
    assert.equal(resolved.modelPath, model.path)
    let probes = 0
    const report = await assembleWakeReadiness({ runtimePath: runtime, modelId: model.id }, {
      discovery: async () => ({ models: [model] }),
      probe: async () => { probes++; return true },
    })
    assert.equal(report.readiness.ready, true)
    assert.equal(probes, 1)
    const absent = await assembleWakeReadiness({ runtimePath: runtime, modelId: 'missing' }, {
      discovery: async () => ({ models: [model] }),
      probe: async () => { probes++; return true },
    })
    assert.equal(absent.readiness.reason, 'model-missing')
    assert.equal(probes, 1)
  } finally { await rm(root, { recursive: true, force: true }) }
})

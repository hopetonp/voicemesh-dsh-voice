import assert from 'node:assert/strict'
import { test } from 'node:test'
import { streamPipelineTts } from '../src/client/pipeline-tts.ts'

test('Pipeline streaming TTS connects to the injected host in Desktop', async () => {
  const originals = new Map(['WebSocket', 'window', '__DSH_TRANSPORT__'].map(name =>
    [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const))
  const destinations: string[] = []
  const sentTexts: string[] = []

  class TestSocket {
    binaryType = ''
    onopen?: () => void
    onmessage?: (event: { data: string }) => void
    onerror?: () => void
    onclose?: () => void

    constructor(url: string | URL) {
      destinations.push(String(url))
      queueMicrotask(() => this.onopen?.())
    }

    send(data: string): void {
      const frame = JSON.parse(data) as { type: string; text?: string }
      if (frame.type === 'start') queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ type: 'ready', sampleRate: 24000 }) }))
      if (frame.type === 'text') sentTexts.push(frame.text ?? '')
      if (frame.type === 'done') queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ type: 'done' }) }))
    }

    close(): void {}
  }

  Object.defineProperty(globalThis, 'WebSocket', { configurable: true, value: TestSocket })
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { href: 'dsh-app://app/' } } })
  Object.defineProperty(globalThis, '__DSH_TRANSPORT__', { configurable: true, value: { streamBaseUrl: 'http://127.0.0.1:49152/' } })

  try {
    await streamPipelineTts('/api/voice/tts', { engine: 'fish', voice: 'v', timeoutMs: 1000 }, ['hello'], () => {}, new AbortController().signal)
    assert.deepEqual(destinations, ['ws://127.0.0.1:49152/api/voice/tts/stream'])
    assert.deepEqual(sentTexts, ['hello'])
  } finally {
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else Reflect.deleteProperty(globalThis, name)
    }
  }
})

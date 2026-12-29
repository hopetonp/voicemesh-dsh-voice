import assert from 'node:assert/strict'
import test from 'node:test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { GeminiDuplexEvents, duplexStatusEvents } from '../../host/src/sts-gemini-duplex-events.ts'
import { currentCallCaption } from '../src/client/call-caption.ts'
import { createStsCaptionCoordinator } from '../src/client/sts-caption-coordinator.ts'
import { showVoiceTranscriptInHistory } from '../src/client/voice-transcript.ts'
import type { VoicePhaseState, VoiceRuntimeStore } from '../src/client/state.ts'

const composer = process.env.VOICEMESH_COMPOSER_DIR
if (composer === undefined) throw new Error('Set VOICEMESH_COMPOSER_DIR to the built Composer checkout')
const { createStsController, createVoiceLifecycle } = await import(pathToFileURL(join(composer, 'lib/browser.js')).href)
const { geminiDuplexStsProvider } = await import(pathToFileURL(join(composer, 'lib/server.js')).href)
const spokenPcm = Buffer.alloc(48_000)
for (let index = 0; index < spokenPcm.length; index += 2) spokenPcm.writeInt16LE(1024, index)

class FakeNode {
  connect(): void {}
  disconnect(): void {}
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = []
  readonly sampleRate: number
  readonly audioWorklet = { addModule: async (_url: string) => {} }
  readonly destination = new FakeNode()
  state = 'running'
  currentTime = 0

  constructor(options: { sampleRate: number }) {
    this.sampleRate = options.sampleRate
    FakeAudioContext.instances.push(this)
  }
  resume(): Promise<void> { return Promise.resolve() }
  close(): Promise<void> { this.state = 'closed'; return Promise.resolve() }
  getOutputTimestamp(): { contextTime: number } { return { contextTime: this.currentTime } }
  createMediaStreamSource(): FakeNode { return new FakeNode() }
  createGain(): FakeNode & { gain: { value: number } } { return Object.assign(new FakeNode(), { gain: { value: 1 } }) }
  createBuffer(): { copyToChannel(data: Float32Array, channel: number): void } {
    return { copyToChannel(_data, _channel) {} }
  }
  createBufferSource(): FakeNode & { context: FakeAudioContext; buffer?: object; onended?: () => void;
    start(time: number): void; stop(): void } {
    return Object.assign(new FakeNode(), { context: this, start(_time: number) {}, stop() {} })
  }
}

class FakeAudioWorkletNode extends FakeNode {
  readonly port = { onmessage: null, close() {} }
  constructor(_context: FakeAudioContext, _name: string, _options: object) { super() }
}

class FakeSocket {
  static readonly OPEN = 1
  static readonly CLOSED = 3
  readyState = FakeSocket.OPEN
  bufferedAmount = 0
  onopen?: () => void
  onmessage?: (event: { data: string }) => void
  onclose?: (event: { code: number; reason: string }) => void
  onerror?: () => void
  onSend?: (event: Record<string, unknown>) => void
  readonly sent: Record<string, unknown>[] = []
  private readonly listeners = new Map<string, Set<(event: { data: string }) => void>>()
  addEventListener(type: string, callback: (event: { data: string }) => void): void {
    const callbacks = this.listeners.get(type) ?? new Set()
    callbacks.add(callback)
    this.listeners.set(type, callbacks)
  }
  send(data: string): void {
    const event = JSON.parse(data) as Record<string, unknown>
    this.sent.push(event)
    this.onSend?.(event)
    if (event.type === 'voice.stop') this.close()
  }
  emit(event: Record<string, unknown>): void {
    const message = { data: JSON.stringify(event) }
    for (const callback of this.listeners.get('message') ?? []) callback(message)
    this.onmessage?.(message)
  }
  close(): void {
    this.readyState = FakeSocket.CLOSED
    const event = { data: '', code: 1000, reason: '' }
    for (const callback of this.listeners.get('close') ?? []) callback(event)
    this.onclose?.(event)
  }
}

function voiceFixture(): VoiceRuntimeStore {
  const state: VoicePhaseState = {
    phase: 'idle', error: null, level: 0, activeSeconds: 0, transcript: '', transcriptChangedAt: 0,
    lastReply: '', replyChangedAt: 0, speechText: '', speechRevealed: '', vadStatus: null, notice: null,
  }
  const listeners = new Set<() => void>()
  const update = (change: () => void): void => { change(); for (const listener of listeners) listener() }
  return {
    getSnapshot: () => state,
    subscribe: listener => { listeners.add(listener); return () => { listeners.delete(listener) } },
    setPhase: phase => update(() => { state.phase = phase }),
    setError: error => update(() => { state.error = error }),
    setLevel: level => update(() => { state.level = level }),
    setActiveSeconds: activeSeconds => update(() => { state.activeSeconds = activeSeconds }),
    setTranscript: transcript => update(() => { state.transcript = transcript; state.transcriptChangedAt++ }),
    setLastReply: lastReply => update(() => { state.lastReply = lastReply; state.replyChangedAt++ }),
    setSpeechText: speechText => update(() => { state.speechText = speechText }),
    setSpeechRevealed: speechRevealed => update(() => { state.speechRevealed = speechRevealed }),
    setCallCaption: (id, role) => update(() => { state.callCaption = { id, role, finalized: false } }),
    finalizeCallCaption: (id, role) => update(() => {
      if (state.callCaption?.id === id && state.callCaption.role === role) state.callCaption = { id, role, finalized: true }
    }),
    setCallPanelMinimized: callPanelMinimized => update(() => { state.callPanelMinimized = callPanelMinimized }),
    setVadStatus: vadStatus => update(() => { state.vadStatus = vadStatus }),
    setNotice: notice => update(() => { state.notice = notice }),
  }
}

for (const [splitAudio, toolCall] of [[false, false], [true, false], [false, true]] as const) test(
  `Duplex ${toolCall ? 'tool call' : splitAudio ? 'split' : 'single'} reply follows audible playback and then enters history`, async () => {
  const originals = {
    AudioContext: globalThis.AudioContext,
    AudioWorkletNode: globalThis.AudioWorkletNode,
    WebSocket: globalThis.WebSocket,
    navigator: globalThis.navigator,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
  }
  const frames = new Map<number, FrameRequestCallback>()
  let nextFrame = 0
  Object.defineProperties(globalThis, {
    AudioContext: { configurable: true, value: FakeAudioContext },
    AudioWorkletNode: { configurable: true, value: FakeAudioWorkletNode },
    WebSocket: { configurable: true, value: FakeSocket },
    navigator: { configurable: true, value: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } } },
    requestAnimationFrame: { configurable: true, value: (callback: FrameRequestCallback) => {
      frames.set(++nextFrame, callback); return nextFrame
    } },
    cancelAnimationFrame: { configurable: true, value: (id: number) => { frames.delete(id) } },
  })
  const socket = new FakeSocket()
  const voice = voiceFixture()
  const captions = createStsCaptionCoordinator(voice, true)
  socket.onSend = event => { if (event.type === 'voice.playback-caption') captions.observe(event) }
  const lifecycle = createVoiceLifecycle(voice, () => ({ voiceStandbySec: 0, statusSounds: false }), {
    play() {}, stop() {},
  })
  const settings = {
    muted: false, speakerMuted: false, stsSchedulingLeadSeconds: 0.02, stsMaxQueuedSeconds: 4,
    stsMaxResponseSeconds: 20, stsFadeInSeconds: 0, stsCaptionCharactersPerSecond: 20,
    stsMaxQueuedBytes: 2_000_000, stsCloseTimeoutMs: 100, stsConnectTimeoutMs: 100,
    stsCaptureFrames: 1024,
  }
  const controller = createStsController(() => settings, voice, 'connection failed', () => () => {},
    'transcription failed', lifecycle, {
      commandFailureText: 'command failed',
      resolve: () => ({ provider: 'gemini-live-duplex', transport: 'websocket', inputSampleRate: 16000,
        outputSampleRate: 24000, nativePlayback: false }),
      socket: () => { socket.addEventListener('message', message => captions.observe(JSON.parse(message.data) as Record<string, unknown>)); return socket as WebSocket },
      start: () => ({ type: 'start' }), refresh: () => ({ type: 'refresh' }), canEnd: () => false,
    })
  const provider = geminiDuplexStsProvider.create({ key: 'test', model: 'gemini-live-duplex-1',
    voice: 'Algenib', instructions: '', tools: [] } as Parameters<typeof geminiDuplexStsProvider.create>[0])
  const adapter = new GeminiDuplexEvents()
  const delivered: Record<string, unknown>[] = []
  const raw = (event: Record<string, unknown>): void => {
    for (const decoded of duplexStatusEvents(event, provider.decode(event))) for (const adapted of adapter.accept(decoded)) {
      delivered.push(adapted)
      socket.emit(adapted)
    }
  }
  const nextAnimation = (): void => {
    const pending = [...frames.values()]
    frames.clear()
    for (const callback of pending) callback(0)
  }
  try {
    const started = controller.start('test-session')
    await Promise.resolve()
    socket.onopen?.()
    socket.emit({ type: 'ready', conversationId: 'duplex-call-2' })
    await started
    assert.equal(voice.getSnapshot().phase, 'listening')

    raw({ event_type: 'output.transcript.start', transcript_id: 'input-1', source: 'user' })
    raw({ event_type: 'output.transcript.delta', transcript_id: 'input-1', text: 'Hello', transcription_type: 'final' })
    raw({ event_type: 'output.transcript.stop', transcript_id: 'input-1' })
    raw({ event_type: 'output.transcript.start', transcript_id: 'reply-1', source: 'model' })
    raw({ event_type: 'output.transcript.delta', transcript_id: 'reply-1', text: 'Hello back', transcription_type: 'final' })
    raw({ event_type: 'output.audio.append', stream_id: 'audio-1', data: spokenPcm.toString('base64') })
    const output = FakeAudioContext.instances.find(context => context.sampleRate === 24000)
    assert.ok(output)
    output.currentTime = 0.8
    nextAnimation()
    assert.equal(voice.getSnapshot().phase, 'speaking')
    assert.equal(currentCallCaption(voice.getSnapshot())?.speaker, 'assistant')
    assert.equal(showVoiceTranscriptInHistory({ phase: 'final', conversationId: 'duplex-call-2', streamId: 'duplex-response:1' }, voice.getSnapshot(), true), false)
    assert.equal(showVoiceTranscriptInHistory({ phase: 'final', conversationId: 'duplex-call-1', streamId: 'duplex-response:1' }, voice.getSnapshot(), true), true)

    raw({ event_type: 'output.audio.append', stream_id: 'audio-1', data: Buffer.alloc(19_200).toString('base64') })
    output.currentTime = 1.5
    nextAnimation()
    assert.equal(voice.getSnapshot().phase, 'listening')
    assert.equal(currentCallCaption(voice.getSnapshot())?.speaker, 'assistant')
    assert.equal(showVoiceTranscriptInHistory({ phase: 'final', conversationId: 'duplex-call-2', streamId: 'duplex-response:1' }, voice.getSnapshot(), true), false)
    if (!splitAudio) raw({ event_type: 'output.audio.stop' })
    output.currentTime = 2.1
    nextAnimation()
    assert.equal(voice.getSnapshot().phase, 'listening')
    if (splitAudio) {
      raw({ event_type: 'output.audio.append', stream_id: 'audio-2', data: spokenPcm.toString('base64') })
      output.currentTime = 2.5
      nextAnimation()
      assert.equal(voice.getSnapshot().phase, 'speaking')
      raw({ event_type: 'output.audio.stop' })
      output.currentTime = 3.6
      nextAnimation()
      assert.equal(voice.getSnapshot().phase, 'listening')
    }
    raw({ event_type: 'output.transcript.stop', transcript_id: 'reply-1' })
    if (toolCall) raw({ event_type: 'function_call', call_id: 'call-1', name: 'dispatch_coding_task',
      arguments: { instruction: 'Check package.json' } })
    else raw({ event_type: 'interaction.status_update', status: 'idle' })
    output.currentTime = 4
    nextAnimation()
    assert.equal(delivered.filter(event => event.type === 'response.created').length, 1)
    assert.equal(voice.getSnapshot().phase, 'listening')
    assert.equal(voice.getSnapshot().callCaption?.finalized, true)
    assert.equal(currentCallCaption(voice.getSnapshot()), null)
    assert.equal(showVoiceTranscriptInHistory({ phase: 'final', conversationId: 'duplex-call-2', streamId: 'duplex-response:1' }, voice.getSnapshot(), true), true)
    assert.ok(socket.sent.some(event => event.type === 'voice.playback-caption' && event.final === true
      && event.interrupted === false))
    assert.ok(socket.sent.some(event => event.type === 'voice.playback-idle' && event.responseId === 'duplex-response:1'))
    assert.equal(socket.sent.some(event => event.type === 'voice.playback-caption' && event.interrupted === true), false)
    if (toolCall) {
      adapter.claimHostSpeech()
      const deliveredBeforeFiller = delivered.length
      raw({ event_type: 'output.transcript.start', transcript_id: 'stale-reply', source: 'model' })
      raw({ event_type: 'output.transcript.delta', transcript_id: 'stale-reply', text: 'Still looking', transcription_type: 'final' })
      raw({ event_type: 'output.audio.append', stream_id: 'stale-audio', data: spokenPcm.toString('base64') })
      raw({ event_type: 'output.transcript.stop', transcript_id: 'stale-reply' })
      assert.equal(delivered.length, deliveredBeforeFiller)
      const resultId = 'duplex-speech:task-1'
      socket.emit({ type: 'response.created', response: { id: resultId } })
      socket.emit({ type: 'response.output_audio_transcript.delta', response_id: resultId, delta: 'The file exists.' })
      socket.emit({ type: 'response.output_audio.delta', response_id: resultId, item_id: resultId,
        content_index: 0, delta: spokenPcm.toString('base64') })
      socket.emit({ type: 'response.output_audio_transcript.done', response_id: resultId, transcript: 'The file exists.' })
      socket.emit({ type: 'response.done', response: { id: resultId, status: 'completed', output: [] } })
      output.currentTime = 4.4
      nextAnimation()
      assert.equal(currentCallCaption(voice.getSnapshot())?.speaker, 'assistant')
      assert.equal(showVoiceTranscriptInHistory({ phase: 'final', conversationId: 'duplex-call-2',
        streamId: resultId }, voice.getSnapshot(), true), false)
      output.currentTime = 5.2
      nextAnimation()
      assert.ok(socket.sent.some(event => event.type === 'voice.playback-idle' && event.responseId === resultId))
      assert.equal(currentCallCaption(voice.getSnapshot()), null)
      assert.equal(showVoiceTranscriptInHistory({ phase: 'final', conversationId: 'duplex-call-2',
        streamId: resultId }, voice.getSnapshot(), true), true)

      raw({ event_type: 'output.transcript.start', transcript_id: 'input-2', source: 'user' })
      raw({ event_type: 'output.transcript.delta', transcript_id: 'input-2', text: 'Any result?', transcription_type: 'final' })
      assert.equal(currentCallCaption(voice.getSnapshot())?.speaker, 'user')
      assert.equal(showVoiceTranscriptInHistory({ phase: 'final', conversationId: 'duplex-call-2',
        streamId: 'duplex-response:1' }, voice.getSnapshot(), true), true)
    }

    raw({ event_type: 'output.audio.append', stream_id: 'audio-3', data: Buffer.alloc(48_000).toString('base64') })
    output.currentTime = toolCall ? 5.5 : 4.5
    nextAnimation()
    assert.equal(voice.getSnapshot().phase, 'listening')
    raw({ event_type: 'output.audio.stop' })
    raw({ event_type: 'interaction.status_update', status: 'idle' })
  } finally {
    await controller.stop()
    captions.dispose()
    lifecycle.dispose()
    for (const [key, value] of Object.entries(originals)) {
      Object.defineProperty(globalThis, key, { configurable: true, value })
    }
    FakeAudioContext.instances = []
  }
})

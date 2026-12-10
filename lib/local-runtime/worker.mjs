/** Optional native inference worker. Only the host-selected installed model is loaded. */
import { parentPort, workerData } from 'node:worker_threads'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { kind, model, threads, keywords } = workerData
let recognizer
let engine
let kws
let kwsStream
let completed = ''
let disposing = false
let generating = false
// NeMo Parakeet is an offline recognizer, so text before the turn ends only exists by decoding the
// audio so far. Measuring the installed int8 pack puts a decode at roughly 25 ms per second of
// audio, so partial decodes run on a cadence that grows with the buffer. Decoding blocks this
// thread, and the host waits for each reply before sending the next chunk, so a decoder that is
// already behind live audio skips its partial rather than falling further behind: the intake keeps
// up, the transcript stays near real time, and the turn always ends with one authoritative decode.
const offline = kind === 'stt' && model.engine === 'parakeet'
/** Shortest wait between two partial decodes of one turn. */
const PARTIAL_MIN_INTERVAL_MS = 700
/** Growth of that wait per second of buffered audio: decode cost must stay a fraction of the wait. */
const PARTIAL_INTERVAL_PER_SECOND_MS = 300
/** Minimum buffered audio before the first partial decode is worth its cost. */
const PARTIAL_MIN_SECONDS = 0.4
/** Transcript latency this worker tolerates, in seconds, before it skips another partial decode. */
const PARTIAL_LAG_BUDGET_SECONDS = 1.2
let buffered = []
let bufferedLength = 0
let turnStartedAt = 0
let lastDecodeAt = 0
let partial = ''
const join = (...texts) => texts.filter(Boolean).join(' ').trim()
const pcmToFloat = bytes => {
  const length = bytes.length - bytes.length % 2
  const view = new DataView(bytes.buffer, bytes.byteOffset, length)
  const samples = new Float32Array(length >> 1)
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 32768
  return samples
}
/** Decode one waveform on a fresh stream; the offline recognizer re-reads everything it is given. */
const decodeSamples = samples => {
  const stream = recognizer.createStream()
  stream.acceptWaveform({ samples, sampleRate: 16000 })
  recognizer.decode(stream)
  return recognizer.getResult(stream).text
}
/** Decode every sample buffered for this turn. */
const decodeBuffered = () => {
  if (bufferedLength === 0) return ''
  const audio = new Float32Array(bufferedLength)
  let offset = 0
  for (const piece of buffered) { audio.set(piece, offset); offset += piece.length }
  return decodeSamples(audio)
}
try {
  if (kind === 'stt') {
    if (offline) {
      const { OfflineRecognizer } = require('sherpa-onnx-node')
      recognizer = new OfflineRecognizer({
        featConfig: { sampleRate: 16000, featureDim: 80 },
        modelConfig: {
          transducer: { encoder: model.parakeet.encoder, decoder: model.parakeet.decoder, joiner: model.parakeet.joiner },
          tokens: model.parakeet.tokens, numThreads: threads, provider: 'cpu',
        },
      })
    } else {
      const vosk = require('vosk-koffi')
      vosk.setLogLevel(-1)
      engine = new vosk.Model(model.path)
      recognizer = new vosk.Recognizer({ model: engine, sampleRate: 16000 })
    }
    parentPort.postMessage({ type: 'ready' })
  } else if (kind === 'kws') {
    // Open-vocabulary keyword spotting. The pack supplies the graphs and vocabulary;
    // the phrase arrives as a generated keywords file, because the Node binding takes
    // keywords from a file rather than per stream.
    const { KeywordSpotter } = require('sherpa-onnx-node')
    const assets = model.kws
    if (!assets) throw new Error('Keyword pack carries no spotter assets')
    if (!keywords?.file) throw new Error('Keyword spotting requires a keywords file')
    kws = new KeywordSpotter({
      featConfig: { sampleRate: 16000, featureDim: 80 },
      modelConfig: {
        transducer: { encoder: assets.encoder, decoder: assets.decoder, joiner: assets.joiner },
        tokens: assets.tokens, numThreads: threads, provider: 'cpu',
      },
      keywordsFile: keywords.file,
      ...(keywords.score === undefined ? {} : { keywordsScore: keywords.score }),
      ...(keywords.threshold === undefined ? {} : { keywordsThreshold: keywords.threshold }),
      maxActivePaths: 4,
      numTrailingBlanks: 1,
    })
    kwsStream = kws.createStream()
    parentPort.postMessage({ type: 'ready' })
  } else {
    const { OfflineTts } = require('sherpa-onnx-node')
    engine = new OfflineTts({ model: { kokoro: model.kokoro, numThreads: threads, provider: 'cpu' }, maxNumSentences: 1 })
    parentPort.postMessage({ type: 'ready', sampleRate: engine.sampleRate, speakers: engine.numSpeakers })
  }
} catch (error) {
  parentPort.postMessage({ type: 'error', error: error.message })
  parentPort.close()
}
const close = () => {
  recognizer?.free?.()
  if (kind === 'stt') engine?.free?.()
  recognizer = undefined
  engine = undefined
  // The spotter owns native memory; dropping the references releases it with the thread.
  kwsStream = undefined
  kws = undefined
  parentPort.close()
}
parentPort.on('message', async (request) => {
  try {
    if (request.type === 'dispose') {
      disposing = true
      if (!generating) close()
      return
    }
    if (disposing) return
    if (kind === 'stt') {
      if (offline) {
        if (request.type === 'audio') {
          const samples = pcmToFloat(request.audio)
          if (bufferedLength === 0) turnStartedAt = Date.now()
          if (samples.length) { buffered.push(samples); bufferedLength += samples.length }
          const seconds = bufferedLength / 16000
          const now = Date.now()
          const interval = Math.max(PARTIAL_MIN_INTERVAL_MS, seconds * PARTIAL_INTERVAL_PER_SECOND_MS)
          // Wall time the turn has run minus audio received: how far the transcript has fallen behind
          // the speaker. It grows by every decode, so once it reaches the budget another partial would
          // only add to it. A whole-buffer upload lands far ahead of the clock and equally skips the
          // partials it cannot use, leaving one decode at the end.
          const latency = Math.abs((now - turnStartedAt) / 1000 - seconds)
          if (seconds >= PARTIAL_MIN_SECONDS && now - lastDecodeAt >= interval && latency <= PARTIAL_LAG_BUDGET_SECONDS) {
            lastDecodeAt = now
            partial = decodeBuffered()
          }
          parentPort.postMessage({ id: request.id, type: 'result', text: partial })
        } else if (request.type === 'final') {
          completed = decodeBuffered()
          buffered = []
          bufferedLength = 0
          turnStartedAt = 0
          lastDecodeAt = 0
          partial = ''
          const text = completed
          completed = ''
          parentPort.postMessage({ id: request.id, type: 'result', text })
        }
      } else if (request.type === 'audio') {
        const endpoint = recognizer.acceptWaveform(Buffer.from(request.audio))
        if (endpoint) completed = join(completed, recognizer.result().text)
        const text = join(completed, endpoint ? '' : recognizer.partialResult().partial)
        parentPort.postMessage({ id: request.id, type: 'result', text })
      } else if (request.type === 'final') {
        const text = join(completed, recognizer.finalResult().text)
        recognizer.reset()
        completed = ''
        parentPort.postMessage({ id: request.id, type: 'result', text })
      }
    } else if (kind === 'kws') {
      if (request.type === 'audio') {
        const samples = pcmToFloat(request.audio)
        kwsStream.acceptWaveform({ samples, sampleRate: 16000 })
        while (kws.isReady(kwsStream)) kws.decode(kwsStream)
        const result = kws.getResult(kwsStream)
        if (typeof result.keyword === 'string' && result.keyword !== '') {
          // A detection is a stream event, like a synthesis chunk: it does not settle
          // this call, so several can arrive for one audio request. `reset` is required
          // after every detection, or the same keyword fires again on the next chunk.
          parentPort.postMessage({ id: request.id, type: 'detection', keyword: result.keyword, startTime: result.start_time ?? 0 })
          kws.reset(kwsStream)
        }
        parentPort.postMessage({ id: request.id, type: 'result', text: '' })
      }
    } else if (request.type === 'speak') {
      if (generating) throw new Error('Local synthesis is already active')
      generating = true
      const send = samples => {
        if (disposing || !samples.length) return
        parentPort.postMessage({ id: request.id, type: 'chunk', samples, sampleRate: engine.sampleRate })
      }
      try {
        // `enableExternalBuffer: false` makes the addon copy its generated samples into an ordinary
        // ArrayBuffer. Electron builds V8 with the sandbox on, which refuses an external backing
        // store, so the addon's default external result fails settlement there ("TTS settlement
        // failed") after the audio has already been produced.
        await engine.generateAsync({ text: request.text, sid: request.speaker, speed: 1, enableExternalBuffer: false, onProgress: ({ samples }) => {
          if (disposing) return 0
          send(samples)
          return 1
        } })
        if (!disposing) {
          parentPort.postMessage({ id: request.id, type: 'audio' })
        }
      } finally {
        generating = false
        if (disposing) close()
      }
    }
  } catch (error) { if (!disposing) parentPort.postMessage({ id: request.id, type: 'error', error: error.message }) }
})

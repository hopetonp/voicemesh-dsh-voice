/**
 * The host's wake backend.
 *
 * It joins the two halves built so far: the readiness assembly (`wake-readiness.ts`)
 * and the module's public contract (`@voicemesh/composer/wake`). It reaches the native
 * worker through a factory seam, so the adapter is testable without native code and a
 * future non-local backend can reuse the same shape.
 *
 * One deliberate refinement: the module's `WakeBackend.create` is synchronous, but
 * constructing a native spotter is not — the worker must load a model first. The core
 * returned here therefore opens in the background and queues audio until it can be
 * fed, which keeps the declared contract while losing no audio at the seam.
 */
import { basename } from 'node:path'
import type {
  WakeBackend,
  WakeDetection,
  WakeReadiness,
  WakeSpotterCore,
  WakeSpotterOptions,
} from '@voicemesh/composer/wake'
import { assembleWakeReadiness, type WakeReadinessDeps } from './wake-readiness.ts'
import type { LocalModel } from './local-voice.ts'

/** The keywords a pack is asked to listen for. */
export interface WakeKeywords {
  /** Absolute path to the generated keywords file. */
  readonly file: string
  /** Boosting score applied to every keyword. */
  readonly score?: number
  /** Trigger threshold applied to every keyword. */
  readonly threshold?: number
}

/** An open native spotter, as the worker exposes it. */
export interface OpenSpotter {
  feed(pcm16: Uint8Array): void
  onDetection(handler: (detection: { keyword: string; startTime: number }) => void): () => void
  onFailure(handler: (error: Error) => void): () => void
  close(): Promise<void>
}

/** Opens and probes spotter packs. Injected so the adapter needs no native code to test. */
export interface SpotterFactory {
  /** Construct the spotter once, then release it. True when it initialised. */
  probe(modelId: string, keywords: WakeKeywords): Promise<boolean>
  /** Open a spotter for streaming. */
  open(modelId: string, keywords: WakeKeywords): Promise<OpenSpotter>
}

/** What the adapter needs from the host besides the factory. */
export type LocalWakeReadinessDeps = Pick<WakeReadinessDeps, 'discovery'> & {
  /** The running app home's runtime directory. */
  readonly runtimePath: string
}

/** The model id is the pack directory name, which is how discovery keys a model. */
function modelIdOf(options: WakeSpotterOptions): string {
  return basename(options.modelPath)
}

/** The keywords a request carries. */
function keywordsOf(options: WakeSpotterOptions): WakeKeywords {
  return {
    file: options.keywordsFile,
    ...(options.score === undefined ? {} : { score: options.score }),
    ...(options.threshold === undefined ? {} : { threshold: options.threshold }),
  }
}

/**
 * A core that opens asynchronously and queues audio until the spotter exists.
 *
 * Audio is flushed in order once the open resolves, so the seam loses no frames.
 * A failure during open is reported through the error channel rather than thrown,
 * matching the module's contract.
 */
function queuedCore(factory: SpotterFactory, modelId: string, keywords: WakeKeywords): WakeSpotterCore {
  const detectors = new Set<(detection: WakeDetection) => void>()
  const reporters = new Set<(error: Error) => void>()
  const queued: Uint8Array[] = []
  let spotter: OpenSpotter | undefined
  let closed = false

  const report = (error: Error): void => {
    for (const reporter of [...reporters]) {
      try { reporter(error) } catch { /* a reporter's own failure is not the spotter's */ }
    }
  }
  const deliver = (detection: { keyword: string; startTime: number }): void => {
    for (const detector of [...detectors]) {
      try { detector({ keyword: detection.keyword, startTime: detection.startTime }) } catch { /* see above */ }
    }
  }

  const opening = factory.open(modelId, keywords).then(opened => {
    if (closed) { void opened.close(); return }
    spotter = opened
    opened.onDetection(deliver)
    opened.onFailure(report)
    for (const chunk of queued.splice(0)) opened.feed(chunk)
  }).catch((error: unknown) => {
    report(error instanceof Error ? error : new Error(String(error)))
  })

  return {
    feed(pcm16: Uint8Array): void {
      if (closed) return
      if (pcm16.byteLength === 0) return
      if (spotter === undefined) { queued.push(pcm16); return }
      spotter.feed(pcm16)
    },
    onDetect(handler: (detection: WakeDetection) => void): () => void {
      detectors.add(handler)
      return () => { detectors.delete(handler) }
    },
    onError(handler: (error: Error) => void): () => void {
      reporters.add(handler)
      return () => { reporters.delete(handler) }
    },
    async dispose(): Promise<void> {
      closed = true
      queued.length = 0
      await opening
      await spotter?.close()
    },
  }
}

/**
 * Build the host wake backend.
 *
 * @param factory - opens and probes packs.
 * @param deps - runtime path and discovery, used by the readiness assembly.
 * @returns a backend the module's `createWakeSpotter` can drive.
 */
export function createLocalWakeBackend(factory: SpotterFactory, deps: LocalWakeReadinessDeps): WakeBackend {
  return {
    async readiness(options: WakeSpotterOptions): Promise<WakeReadiness> {
      const keywords = keywordsOf(options)
      const report = await assembleWakeReadiness(
        { runtimePath: deps.runtimePath, modelId: modelIdOf(options) },
        { discovery: deps.discovery, probe: (model: LocalModel) => factory.probe(model.id, keywords) },
      )
      return report.readiness
    },
    create(options: WakeSpotterOptions): WakeSpotterCore {
      return queuedCore(factory, modelIdOf(options), keywordsOf(options))
    },
  }
}

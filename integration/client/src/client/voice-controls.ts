/** Mode-independent commands for the voice plugin's active adapter. */
import type { SessionId } from '@deepseek-ai/dsh-session/types'

/** Provider operations selected by the shared voice controls. */
interface VoiceAdapter {
  start(sessionId: SessionId): Promise<void>
  stop(): void | Promise<void>
  /** Park the active mode now; its next activation resumes the same session. */
  standby(): void
  readBackOutput(sessionId: SessionId): Promise<void>
}

/**
 * Route both modes through the same activation, pause, and resource-release sequence.
 * @param select - adapter selected by the current voice settings.
 * @returns shared user commands; stop cancels an activation waiting for prior teardown.
 */
export function createVoiceControls(select: () => VoiceAdapter) {
  let owner: VoiceAdapter | undefined
  let generation = 0
  let releasing: Promise<void> | undefined
  const stop = (): Promise<void> => {
    generation++
    const previous = owner
    owner = undefined
    if (previous !== undefined) releasing = Promise.resolve(previous.stop())
    return releasing ?? Promise.resolve()
  }
  const run = async (sessionId: SessionId, readBack: boolean): Promise<void> => {
    const adapter = select()
    if (owner !== undefined && owner !== adapter) stop()
    const ownGeneration = ++generation
    if (releasing !== undefined) await releasing
    if (ownGeneration !== generation) return
    owner = adapter
    try {
      if (readBack) await adapter.readBackOutput(sessionId)
      else await adapter.start(sessionId)
    } catch (error) {
      if (ownGeneration === generation) throw error
    }
  }
  return {
    start: (sessionId: SessionId): Promise<void> => run(sessionId, false),
    /** Test normal startup without replacing or stopping another voice call. */
    testStart: async (sessionId: SessionId, verify?: (signal: AbortSignal) => Promise<boolean | 'no-tool' | 'no-audio'>): Promise<boolean | 'busy' | 'no-tool' | 'no-audio'> => {
      if (owner !== undefined) return 'busy'
      const pending = run(sessionId, false)
      const testGeneration = generation
      const abort = new AbortController()
      const timeout = setTimeout(() => { abort.abort() }, 120_000)
      const cancelled = new Promise<false>(resolve => { abort.signal.addEventListener('abort', () => { resolve(false) }, { once: true }) })
      try {
        const ready = await Promise.race([pending.then(() => true), cancelled])
        if (!ready || generation !== testGeneration) return false
        const verified = verify === undefined ? true : await verify(abort.signal)
        return generation === testGeneration ? verified : false
      } finally {
        clearTimeout(timeout)
        abort.abort()
        if (generation === testGeneration) await stop()
      }
    },
    readBackOutput: (sessionId: SessionId): Promise<void> => run(sessionId, true),
    /** Park the active mode; a mode that never started has nothing to park. */
    standby: (): void => { owner?.standby() },
    stop,
  }
}

/**
 * The native spotter factory.
 *
 * It is the only place that turns the backend seam into real work: `probe` opens a
 * spotter and releases it, which is the one check that proves a pack is coherent with
 * the installed library rather than merely present, and `open` hands back a live
 * streaming spotter.
 *
 * Kept in its own file so `wake-local.ts` stays free of native dependencies and
 * remains unit-testable with a fake factory.
 */
import type { LocalVoice } from './local-voice.ts'
import type { SpotterFactory } from './wake-local.ts'

/**
 * Build the factory over an installed runtime.
 * @param local - the local voice service that owns the native workers.
 * @returns a factory the wake backend can drive.
 */
export function createNativeSpotterFactory(local: LocalVoice): SpotterFactory {
  return {
    async probe(modelId, keywords): Promise<boolean> {
      try {
        const spotter = await local.spotter(modelId, keywords)
        await spotter.close()
        return true
      } catch {
        // A pack that cannot be constructed is not ready; the reason is reported by the
        // readiness assembly, which knows which check failed.
        return false
      }
    },
    open(modelId, keywords) {
      return local.spotter(modelId, keywords)
    },
  }
}

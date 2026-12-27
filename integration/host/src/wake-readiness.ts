/**
 * Wake readiness assembly.
 *
 * The wake module owns the *order* and the *meaning* of the readiness checks;
 * this file owns the gathering, because only the host can see the runtime, the
 * model directory and the native worker.
 *
 * The order is the point. Model assets are validated before the initialization
 * probe, so an incomplete download reports as `model-invalid` rather than as a
 * confusing initialization failure. The probe is last because it is the only
 * check that proves the model is coherent with the installed library: a
 * capability marker can lie, a successful construction cannot.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { evaluateReadiness, type WakeReadiness, type WakeReadinessFacts } from '@voicemesh/composer/wake'
import { readRuntimeCapabilities } from './wake-capabilities.ts'
import type { LocalModel } from './local-voice.ts'

/** The runtime operation keyword spotting needs. */
export const WAKE_OP = 'kws'

/** The wake-readiness request, as the endpoint accepts it. */
const wakeReadinessRequest = z.object({
  modelId: z.string().min(1),
  keywordsFile: z.string().min(1).optional(),
}).strict()

/**
 * Validate a wake-readiness request and resolve the paths it names.
 *
 * Separated from the RPC registration so the part that decides *what* is checked is
 * testable without a socket. Readiness proves a pack initializes, which needs *a*
 * keywords file rather than the user's phrase, so the pack's shipped sample is the
 * fallback — that keeps readiness independent of a phrase being configured, and
 * independent of tokenisation, which the host does not perform.
 *
 * @param payload - the raw request.
 * @param modelsPath - the shared models directory.
 * @returns the pack directory and the keywords file to probe with.
 * @throws when the payload is not a valid request.
 */
export function resolveWakeReadinessRequest(payload: unknown, modelsPath: string): { modelPath: string; keywordsFile: string } {
  const input = wakeReadinessRequest.parse(payload)
  const modelPath = join(modelsPath, input.modelId)
  return { modelPath, keywordsFile: input.keywordsFile ?? join(modelPath, 'keywords.txt') }
}

/** Asset keys a spotter pack must carry; `bpe` is required only for BPE packs. */
const REQUIRED_ASSETS = ['encoder', 'decoder', 'joiner', 'tokens'] as const

/** What the caller asks readiness about. */
export interface WakeReadinessRequest {
  /** The running app home's runtime directory. */
  readonly runtimePath: string
  /** The installed spotter pack to check. */
  readonly modelId: string
}

/** The host capabilities readiness needs, injected so it is testable without native code. */
export interface WakeReadinessDeps {
  /** Installed models, as discovery reports them. */
  discovery(): Promise<{ models: readonly LocalModel[] }>
  /** Construct the spotter once; true when it initialised. Called only when every earlier check passed. */
  probe(model: LocalModel): Promise<boolean>
}

/** Readiness plus the model a caller would use, so the two cannot disagree. */
export interface WakeReadinessReport {
  readonly readiness: WakeReadiness
  /** The pack the check was scoped to, or null when discovery did not offer it. */
  readonly model: LocalModel | null
  /** The facts as gathered, for diagnostics. */
  readonly facts: WakeReadinessFacts
}

/** Whether every required asset key is present and non-empty. */
function hasAssets(model: LocalModel): boolean {
  const assets = model.kws
  if (assets === undefined) return false
  return REQUIRED_ASSETS.every(key => {
    const value = assets[key]
    return typeof value === 'string' && value !== ''
  })
}

/**
 * Gather the facts and evaluate readiness, in the required order.
 *
 * @param request - runtime path and the pack to check.
 * @param deps - discovery and the initialization probe.
 * @returns the readiness, the scope it applied to, and the facts behind it.
 */
export async function assembleWakeReadiness(
  request: WakeReadinessRequest,
  deps: WakeReadinessDeps,
): Promise<WakeReadinessReport> {
  const capabilities = await readRuntimeCapabilities(request.runtimePath)
  const runtimePresent = existsSync(join(request.runtimePath, 'worker.mjs'))
  const models = (await deps.discovery()).models
  const model = models.find(candidate => candidate.id === request.modelId && candidate.kind === 'kws') ?? null

  const modelPresent = model !== null
  const modelValid = model !== null && model.kind === 'kws'
  const assetsPresent = model !== null && hasAssets(model)
  const earlierChecksPassed = runtimePresent
    && capabilities?.ops.includes(WAKE_OP) === true
    && modelPresent && modelValid && assetsPresent

  // Probing a model whose assets are incomplete would report a confusing
  // initialization failure instead of the real problem.
  const probe: WakeReadinessFacts['probe'] = earlierChecksPassed
    ? (model !== null && await deps.probe(model) ? 'ok' : 'failed')
    : 'not-run'

  const facts: WakeReadinessFacts = {
    runtimePath: request.runtimePath,
    runtimePresent,
    runtimeOps: capabilities?.ops ?? null,
    runtimeCapability: capabilities?.version ?? null,
    requiredOp: WAKE_OP,
    modelId: request.modelId,
    modelPath: model?.path ?? '',
    modelPresent,
    modelValid,
    assetsPresent,
    probe,
    // The spotter runs in the host on every supported platform; a platform that
    // cannot host the runtime is reported through runtime-missing instead.
    platformSupported: true,
  }
  return { readiness: evaluateReadiness(facts), model, facts }
}

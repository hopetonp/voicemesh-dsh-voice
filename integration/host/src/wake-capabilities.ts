/**
 * Runtime capability records.
 *
 * Readiness must check what a runtime *can do*, not that a file exists: a
 * `worker.mjs` can be present and runnable while lacking the operation a feature
 * needs, which is exactly how a runtime can be stale without looking broken.
 *
 * The record is written at install time by `scripts/install_models.py` from the
 * manifest of the artifact that was actually installed, so it describes the
 * installed runtime rather than what the installer hoped for.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'

/** What an installed runtime advertises about itself. */
export interface RuntimeCapabilities {
  /** Version of the installed runtime artifact. */
  version: string
  /** Operations the worker supports, for example `stt`, `tts`, `kws`. */
  ops: readonly string[]
  /** When the record was written, for diagnostics. */
  writtenAt: string
}

const capabilitySchema = z.object({
  version: z.string(),
  ops: z.array(z.string()),
  writtenAt: z.string(),
})

/** The record file name inside the runtime directory. */
export const CAPABILITIES_FILE = '.capabilities.json'

/**
 * Read the capability record an install wrote into the runtime directory.
 *
 * A missing, unreadable or malformed record yields `null`: no capability is
 * advertised. Readiness reports that as `runtime-outdated` rather than
 * `runtime-missing`, because the runtime is present and merely cannot be trusted
 * to do more than exist.
 *
 * @param runtimePath - the running app home's runtime directory.
 * @returns the record, or null when none can be trusted.
 */
export async function readRuntimeCapabilities(runtimePath: string): Promise<RuntimeCapabilities | null> {
  let raw: string
  try { raw = await readFile(join(runtimePath, CAPABILITIES_FILE), 'utf8') }
  catch { return null }
  let value: unknown
  try { value = JSON.parse(raw) }
  catch { return null }
  const parsed = capabilitySchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

/**
 * Whether a capability record advertises an operation.
 * @param capabilities - the record, or null when none was readable.
 * @param op - the operation the caller needs.
 * @returns true only when the record explicitly advertises it.
 */
export function supportsOp(capabilities: RuntimeCapabilities | null, op: string): boolean {
  return capabilities !== null && capabilities.ops.includes(op)
}

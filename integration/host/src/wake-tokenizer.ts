/**
 * Locating the phrase tokeniser.
 *
 * The tokeniser lives in its own virtual environment under the runtime directory, created by
 * the installer when a keyword pack is installed. This resolves it and reports whether it is
 * usable, so readiness can name the problem rather than a spawn failing later with an opaque
 * message.
 *
 * Why a venv and not the runtime's interpreter: `text2token` needs packages that the model
 * wheel does not declare, and installing them into whatever Python the host happens to run
 * under would reach outside the app home.
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Directory name of the tokeniser environment inside the runtime directory. */
export const TOKENIZER_VENV = '.tokenizer-venv'

/** Why the tokeniser cannot run, or null when it can. */
export type WakeTokenizerProblem = 'tokenizer-missing' | 'tokenizer-incomplete'

/** Where the tokeniser is and whether it is usable. */
export interface WakeTokenizerStatus {
  /** Absolute path to the interpreter the tokeniser script must be run with. */
  readonly pythonPath: string
  /** Absolute path to the tokeniser script inside the runtime. */
  readonly scriptPath: string
  /** Whether both exist and the environment recorded a completed install. */
  readonly ready: boolean
  /** The problem to report when not ready. */
  readonly problem: WakeTokenizerProblem | null
}

/**
 * Resolve the tokeniser for a runtime directory.
 *
 * A missing environment and an environment that exists but never finished installing are
 * different problems: the first means "install the tokeniser", the second means "reinstall
 * it", and telling them apart is the difference between a usable message and a dead end.
 *
 * @param runtimePath - the running app home's runtime directory.
 * @returns the paths and the readiness verdict.
 */
export function resolveWakeTokenizer(runtimePath: string): WakeTokenizerStatus {
  const venv = join(runtimePath, TOKENIZER_VENV)
  const pythonPath = join(venv, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
  const scriptPath = join(runtimePath, 'scripts', 'tokenize_keywords.py')
  if (!existsSync(pythonPath) || !existsSync(scriptPath)) {
    return { pythonPath, scriptPath, ready: false, problem: 'tokenizer-missing' }
  }
  const marker = join(venv, '.installed')
  if (!existsSync(marker) || readFileSync(marker, 'utf8').trim() === '') {
    return { pythonPath, scriptPath, ready: false, problem: 'tokenizer-incomplete' }
  }
  return { pythonPath, scriptPath, ready: true, problem: null }
}

/** A phrase-encoding request. */
export interface WakeKeywordRequest {
  /** Extracted keyword-spotting pack the phrases are encoded against. */
  readonly packPath: string
  /** Phrases as the user typed them; case is handled from the pack's vocabulary. */
  readonly phrases: readonly string[]
  readonly boost?: number
  readonly threshold?: number
}

/** The outcome of encoding phrases. */
export type WakeKeywordOutcome =
  | { readonly ok: true; readonly written: string; readonly uppercased: boolean }
  | { readonly ok: false; readonly problem: WakeTokenizerProblem | 'no-phrases' | 'tokenizer-failed'; readonly detail: string }

/**
 * Encode phrases into the pack's `keywords.txt`.
 *
 * Runs the tokeniser script with the environment's own interpreter, because that is where its
 * packages live. Failures are returned, never thrown: an unusable phrase is a normal outcome
 * the settings surface has to show, not an exception.
 *
 * @param config - runtime directory and execution limit.
 * @param request - the pack and the phrases.
 * @returns where the file was written, and whether the phrases were upper-cased.
 */
export function generateWakeKeywords(
  config: { readonly runtimePath: string; readonly timeoutMs: number },
  request: WakeKeywordRequest,
): Promise<WakeKeywordOutcome> {
  const status = resolveWakeTokenizer(config.runtimePath)
  if (!status.ready) return Promise.resolve({ ok: false, problem: status.problem ?? 'tokenizer-missing', detail: 'the phrase tokeniser is not installed' })
  if (request.phrases.length === 0) return Promise.resolve({ ok: false, problem: 'no-phrases', detail: 'give at least one phrase' })

  const args = [status.scriptPath, request.packPath, '--output', join(request.packPath, 'keywords.txt')]
  for (const phrase of request.phrases) args.push('--phrase', phrase)
  if (request.boost !== undefined) args.push('--boost', String(request.boost))
  if (request.threshold !== undefined) args.push('--threshold', String(request.threshold))

  return new Promise<WakeKeywordOutcome>(resolve => {
    const child = spawn(status.pythonPath, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let pending = ''
    let stderr = ''
    let outcome: WakeKeywordOutcome | undefined
    const timer = setTimeout(() => { child.kill(); resolve({ ok: false, problem: 'tokenizer-failed', detail: 'tokenising timed out' }) }, config.timeoutMs)
    child.stdout?.on('data', (chunk: Buffer) => {
      pending += chunk.toString()
      const lines = pending.split('\n')
      pending = lines.pop() ?? ''
      for (const line of lines) {
        let value: unknown
        try { value = JSON.parse(line) } catch { continue }
        if (typeof value !== 'object' || value === null) continue
        const record = value as Record<string, unknown>
        if (typeof record.error === 'string') {
          outcome = { ok: false, problem: record.error === 'tokenizer-missing' ? 'tokenizer-missing' : 'tokenizer-failed',
            detail: typeof record.detail === 'string' ? record.detail : record.error }
        } else if (record.phase === 'complete' && typeof record.written === 'string') {
          outcome = { ok: true, written: record.written, uppercased: record.uppercased === true }
        }
      }
    })
    child.stderr?.on('data', (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-2000) })
    child.once('error', (error: Error) => { clearTimeout(timer); resolve({ ok: false, problem: 'tokenizer-failed', detail: error.message }) })
    child.once('close', (code: number | null) => {
      clearTimeout(timer)
      if (outcome !== undefined) { resolve(outcome); return }
      resolve({ ok: false, problem: 'tokenizer-failed', detail: stderr.trim() || `tokeniser exited with ${code}` })
    })
  })
}

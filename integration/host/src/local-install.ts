import { spawn, type ChildProcess } from 'node:child_process'
import { cp, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { z } from 'zod'

const requestSchema = z.object({ kind: z.enum(['stt', 'tts', 'kws']), language: z.enum(['en', 'zh']),
  precision: z.enum(['fp32', 'int8']), sttEngine: z.enum(['vosk', 'parakeet']).optional() }).strict()
type Request = z.infer<typeof requestSchema>
type Status = { running: boolean; phase: string; downloaded: number; total: number; error: string | null }

function asset(request: Request): string {
  if (request.kind === 'kws') return `https://github.com/k2-fsa/sherpa-onnx/releases/download/kws-models/sherpa-onnx-kws-zipformer-${request.language === 'en' ? 'gigaspeech' : 'wenetspeech'}-3.3M-2024-01-01.tar.bz2`
  if (request.kind === 'tts') return `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-${request.precision === 'int8' ? 'int8-' : ''}multi-lang-v1_0.tar.bz2`
  if (request.sttEngine === 'parakeet') return 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2'
  return `https://alphacephei.com/vosk/models/${request.language === 'en' ? 'vosk-model-small-en-us-0.15' : 'vosk-model-small-cn-0.22'}.zip`
}

/** Own one background model installation. */
export class LocalInstaller {
  private state: Status = { running: false, phase: '', downloaded: 0, total: 0, error: null }
  private child: ChildProcess | undefined
  private disposed = false
  constructor(private readonly runtime: string, private readonly models: string, private readonly source: string) {}
  status(): Status { return { ...this.state } }
  async size(payload: unknown, signal: AbortSignal): Promise<number | null> {
    const request = requestSchema.parse(payload)
    const response = await fetch(asset(request), { method: 'HEAD', signal })
    if (!response.ok) throw new Error(`Model download size unavailable (${response.status})`)
    const size = Number(response.headers.get('content-length'))
    return Number.isSafeInteger(size) && size > 0 ? size : null
  }
  install(payload: unknown): Status {
    const request = requestSchema.parse(payload)
    if (this.disposed) throw new Error('Local installer is disposed')
    if (request.kind === 'stt' && request.sttEngine === 'parakeet' && request.language !== 'en') throw new Error('Parakeet does not support the selected language')
    if (this.state.running) throw new Error('A local model installation is already running')
    this.state = { running: true, phase: 'runtime', downloaded: 0, total: 0, error: null }
    void this.run(request)
    return this.status()
  }
  private async run(request: Request): Promise<void> {
    try {
      await mkdir(this.runtime, { recursive: true })
      if (this.source !== this.runtime) await cp(this.source, this.runtime, { recursive: true, filter: source => !source.startsWith(join(this.source, 'node_modules')) })
      if (this.disposed) throw new Error('Local installation cancelled')
      const args = [join(this.runtime, 'scripts', 'install_models.py'), this.models, '--runtime', this.runtime,
        '--kind', request.kind, '--languages', request.language, '--precision', request.precision,
        '--stt-engine', request.sttEngine ?? 'vosk']
      const child = spawn(process.platform === 'win32' ? 'python' : 'python3', args, { stdio: ['ignore', 'pipe', 'pipe'] })
      this.child = child
      let stderr = ''
      child.stderr?.on('data', (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-4096) })
      if (child.stdout) createInterface({ input: child.stdout }).on('line', line => {
        try {
          const progress: unknown = JSON.parse(line)
          const parsed = z.object({ phase: z.string(), downloaded: z.number(), total: z.number() }).safeParse(progress)
          if (parsed.success) this.state = { ...this.state, ...parsed.data }
        } catch { /* Ignore non-progress output. */ }
      })
      await new Promise<void>((resolve, reject) => {
        child.once('error', reject)
        child.once('close', code => code === 0 ? resolve() : reject(new Error(stderr.trim() || `Installer exited with code ${String(code)}`)))
      })
      this.state = { ...this.state, running: false, phase: 'complete' }
    } catch (error) { this.state = { ...this.state, running: false, error: error instanceof Error ? error.message : String(error) } }
    finally { this.child = undefined }
  }
  dispose(): void { this.disposed = true; this.child?.kill() }
}

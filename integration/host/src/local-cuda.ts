import { copyFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { delimiter, join } from 'node:path'

const DLLS = [
  'cargs.dll',
  'onnxruntime.dll',
  'onnxruntime_providers_cuda.dll',
  'onnxruntime_providers_shared.dll',
  'sherpa-onnx-c-api.dll',
  'sherpa-onnx-cxx-api.dll',
] as const
const digest = (path: string): string => createHash('sha256').update(readFileSync(path)).digest('hex')

/** Select CPU or the installed Windows CUDA overlay before starting a native worker. */
export function prepareLocalProvider(runtimePath: string, preference = process.env.VOICEMESH_LOCAL_PROVIDER ?? 'auto',
  platform = process.platform, architecture = process.arch, environment: NodeJS.ProcessEnv = process.env): 'cpu' | 'cuda' {
  if (preference !== 'auto' && preference !== 'cpu' && preference !== 'cuda') {
    throw new Error('VOICEMESH_LOCAL_PROVIDER must be auto, cpu, or cuda')
  }
  if (preference === 'cpu') return 'cpu'
  if (platform !== 'win32' || architecture !== 'x64') {
    if (preference === 'cuda') throw new Error('Local CUDA is supported on Windows x64 only')
    return 'cpu'
  }
  const overlay = join(runtimePath, 'cuda', 'lib')
  if (!existsSync(join(overlay, 'onnxruntime_providers_cuda.dll'))) {
    if (preference === 'cuda') throw new Error('CUDA runtime is not installed. Run the bundled enable_cuda.py script, then restart Harness.')
    return 'cpu'
  }
  for (const dll of DLLS) {
    if (!existsSync(join(overlay, dll))) throw new Error(`CUDA runtime is incomplete: ${dll} is missing`)
  }
  const addon = join(runtimePath, 'node_modules', 'sherpa-onnx-win-x64')
  if (!existsSync(addon)) throw new Error('Install a local speech model before enabling CUDA')
  const marker = join(addon, '.voicemesh-cuda')
  const fingerprint = DLLS.map(dll => {
    const stat = statSync(join(overlay, dll))
    return `${dll}:${stat.size}:${stat.mtimeMs}`
  }).join('|')
  if (!existsSync(marker) || readFileSync(marker, 'utf8') !== fingerprint) {
    try {
      for (const dll of DLLS) {
        const source = join(overlay, dll)
        const target = join(addon, dll)
        if (!existsSync(target) || statSync(source).size !== statSync(target).size || digest(source) !== digest(target)) copyFileSync(source, target)
      }
    } catch (error) {
      throw new Error('Could not apply CUDA runtime DLLs. Stop and restart Harness after installing CUDA.', { cause: error })
    }
    writeFileSync(marker, fingerprint)
  }
  const paths = (environment.PATH ?? '').split(delimiter)
  if (!paths.some(path => path.toLowerCase() === overlay.toLowerCase())) {
    environment.PATH = [overlay, environment.PATH].filter(Boolean).join(delimiter)
  }
  return 'cuda'
}

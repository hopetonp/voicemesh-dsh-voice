import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { prepareLocalProvider } from '../src/local-cuda.ts'

const dlls = [
  'cargs.dll', 'onnxruntime.dll', 'onnxruntime_providers_cuda.dll',
  'onnxruntime_providers_shared.dll', 'sherpa-onnx-c-api.dll', 'sherpa-onnx-cxx-api.dll',
]

test('Windows local speech uses a complete CUDA overlay and prepares DLL search before workers start', async () => {
  const root = await mkdtemp(join(tmpdir(), 'voicemesh-cuda-'))
  try {
    const environment = { PATH: 'C:\\Windows\\System32' }
    assert.equal(prepareLocalProvider(root, 'auto', 'win32', 'x64', environment), 'cpu')
    const overlay = join(root, 'cuda', 'lib')
    const addon = join(root, 'node_modules', 'sherpa-onnx-win-x64')
    await mkdir(overlay, { recursive: true })
    await mkdir(addon, { recursive: true })
    for (const dll of dlls) {
      await writeFile(join(overlay, dll), `cuda:${dll}`)
      await writeFile(join(addon, dll), `base:${dll}`)
    }
    assert.equal(prepareLocalProvider(root, 'auto', 'win32', 'x64', environment), 'cuda')
    assert.equal(environment.PATH, `${overlay}${delimiter}C:\\Windows\\System32`)
    for (const dll of dlls) assert.equal(await readFile(join(addon, dll), 'utf8'), `cuda:${dll}`)
    await rm(join(addon, '.voicemesh-cuda'))
    await writeFile(join(addon, 'onnxruntime.dll'), 'base:onnxruntime.dll')
    assert.equal(prepareLocalProvider(root, 'auto', 'win32', 'x64', environment), 'cuda')
    assert.equal(await readFile(join(addon, 'onnxruntime.dll'), 'utf8'), 'cuda:onnxruntime.dll')
    assert.equal(environment.PATH, `${overlay}${delimiter}C:\\Windows\\System32`)
    assert.equal(prepareLocalProvider(root, 'cpu', 'win32', 'x64', environment), 'cpu')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('incomplete CUDA overlay fails instead of silently using CPU', async () => {
  const root = await mkdtemp(join(tmpdir(), 'voicemesh-cuda-'))
  try {
    const overlay = join(root, 'cuda', 'lib')
    await mkdir(overlay, { recursive: true })
    await writeFile(join(overlay, 'onnxruntime_providers_cuda.dll'), 'partial')
    assert.throws(() => prepareLocalProvider(root, 'auto', 'win32', 'x64', { PATH: '' }), /incomplete/)
    assert.throws(() => prepareLocalProvider(root, 'cuda', 'win32', 'x64', { PATH: '' }), /incomplete/)
  } finally { await rm(root, { recursive: true, force: true }) }
})

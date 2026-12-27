import { strict as assert } from 'node:assert'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LocalInstaller } from '../src/local-install.ts'
import { LocalVoice } from '../src/local-voice.ts'
const root = await mkdtemp(join(tmpdir(), 'voice-test-'))
try {
  const source = join(root, 'source'), runtime = join(root, 'runtime'), models = join(root, 'models'), bin = join(root, 'bin')
  await mkdir(join(source, 'scripts'), {recursive:true}); await mkdir(bin); await mkdir(join(models, 'pack'), {recursive:true})
  await writeFile(join(source, 'scripts/install_models.py'), 'test')
  await writeFile(join(bin, 'python3'), '#!/bin/sh\nprintf "{\\"phase\\":\\"complete\\",\\"downloaded\\":2,\\"total\\":2}\\n"\n', {mode:0o755})
  await writeFile(join(models,'pack','voice-model.json'), JSON.stringify({kind:'stt',engine:'parakeet',name:'Parakeet',languages:['en-US'],sourceUrl:'https://example.com',parakeet:{tokens:'tokens.txt',encoder:'encoder.onnx'}}))
  const voice = new LocalVoice({runtimePath:runtime,modelsPath:models,threads:1,idleMs:100,timeoutMs:1000})
  const [model] = await voice.models(); assert.equal(model.engine,'parakeet'); assert.equal(model.parakeet.tokens,join(models,'pack','tokens.txt'))
  process.env.PATH = bin + ':' + process.env.PATH
  globalThis.fetch = async (url, options) => { assert.match(url, /parakeet/); assert.equal(options.method,'HEAD'); return new Response(null,{status:200,headers:{'content-length':'123'}}) }
  const install = new LocalInstaller(runtime, models, source), request = {kind:'stt',language:'en',precision:'int8',sttEngine:'parakeet'}
  assert.equal(await install.size(request,new AbortController().signal), 123)
  assert.equal(install.install(request).running,true)
  await new Promise((resolve,reject) => { const timer=setInterval(()=>{const status=install.status();if(!status.running){clearInterval(timer);status.error?reject(new Error(status.error)):resolve()}},10);setTimeout(()=>{clearInterval(timer);reject(new Error('timeout'))},2000).unref() })
  assert.equal(install.status().phase,'complete'); assert.equal(install.status().downloaded,2)
  console.log('Parakeet manifest, paths, mocked HEAD and installation passed')
} finally { await rm(root,{recursive:true,force:true}) }

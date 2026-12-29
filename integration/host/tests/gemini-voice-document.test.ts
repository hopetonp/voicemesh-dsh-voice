import assert from 'node:assert/strict'
import test from 'node:test'
import { geminiDocumentVoices } from '../src/gemini-voice-document.ts'
import { quickVoiceList } from '../../client/src/client/quick-voice-list.ts'

test('current Gemini documentation populates Live voices and both Gemini catalogs remain usable in quick picker', () => {
  const document = `### Prebuilt voices {#prebuilt-voices}\n<table>\n<th>\n**Zephyr** -- *Bright*\n</th>\n<th>\n**Kore** -- *Firm*\n</th>\n</table>\n### Other\n**Wrong** -- *Not a voice*`
  const parsed = geminiDocumentVoices(document)
  assert.deepEqual(parsed, [{ id: 'Zephyr', description: 'Bright' }, { id: 'Kore', description: 'Firm' }])
  const voices = parsed.map(voice => ({ ...voice, name: voice.id, languages: [], gender: '', region: '' }))
  for (const provider of ['gemini', 'gemini-live-duplex']) {
    assert.equal(quickVoiceList(voices, [], `${provider}:sts:`, 'en', false).length, 2)
    assert.equal(quickVoiceList(voices, [], `${provider}:sts:`, 'en', true).length, 2)
  }
})

test('legacy HTML remains supported and unrelated text is not parsed', () => {
  assert.deepEqual(geminiDocumentVoices('<h2 id="voices">Voices</h2><table><td><b>Kore</b> -- <em>Firm</em></td></table>'), [{ id: 'Kore', description: 'Firm' }])
  assert.deepEqual(geminiDocumentVoices('**Kore** -- *Firm*'), [])
})

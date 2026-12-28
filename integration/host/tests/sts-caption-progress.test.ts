import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceStsCaption, reviseStsCaption, type StsCaptionProgress } from '../src/sts-caption-progress.ts'

test('a shortened final provider transcript completes playback instead of stopping the voice host', () => {
  const caption: StsCaptionProgress = { transcript: 'a'.repeat(582), length: 0, final: false }
  assert.equal(advanceStsCaption(caption, 582, false)?.length, 582)
  reviseStsCaption(caption, 'b'.repeat(476))
  assert.equal(advanceStsCaption(caption, 582, true)?.length, 476)
  assert.equal(caption.length, 476)
  assert.equal(caption.final, true)
})

test('caption reports still reject lengths that the provider never supplied', () => {
  const caption: StsCaptionProgress = { transcript: 'Hello', length: 3, final: false }
  assert.equal(advanceStsCaption(caption, 6, true), undefined)
  assert.equal(advanceStsCaption(caption, 2, true), undefined)
  reviseStsCaption(caption, 'Hi')
  assert.equal(advanceStsCaption(caption, 6, true), undefined)
  assert.equal(advanceStsCaption(caption, 5, true), 'Hi')
})

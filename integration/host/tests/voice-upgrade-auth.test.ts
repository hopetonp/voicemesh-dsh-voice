import assert from 'node:assert/strict'
import test from 'node:test'
import { voiceUpgradeRejection } from '../src/voice-upgrade-auth.ts'

test('current upgrades admit only the authenticated owner', () => {
  assert.equal(voiceUpgradeRejection({ principal: { kind: 'owner' } }, undefined), undefined)
  assert.equal(voiceUpgradeRejection({ principal: { kind: 'guest' } }, () => undefined), 403)
  assert.equal(voiceUpgradeRejection(undefined, undefined), 403)
})

test('legacy upgrades preserve connection authentication decisions', () => {
  assert.equal(voiceUpgradeRejection(undefined, () => undefined), undefined)
  assert.equal(voiceUpgradeRejection(undefined, () => 401), 401)
  assert.equal(voiceUpgradeRejection(undefined, () => 403), 403)
})

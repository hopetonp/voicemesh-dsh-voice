import assert from 'node:assert/strict'
import test from 'node:test'
import { createPipelineCaptionCoordinator, createPipelineTranscriptEcho } from '../src/client/pipeline-caption-coordinator.ts'
import { currentCallCaption } from '../src/client/call-caption.ts'
import { showVoiceTranscriptInHistory } from '../src/client/voice-transcript.ts'
import type { VoicePhaseState, VoiceRuntimeStore } from '../src/client/state.ts'

test('Pipeline hands each spoken turn from the panel to history', () => {
  const state: VoicePhaseState = {
    phase: 'listening', error: null, level: 0, activeSeconds: 0, transcript: '', transcriptChangedAt: 0,
    lastReply: 'Previous answer', replyChangedAt: 1, speechText: '', speechRevealed: '', vadStatus: null, notice: null,
  }
  const voice = {
    getSnapshot: () => state,
    setCallCaption: (id: string, role: 'user' | 'assistant') => { state.callCaption = { id, role, finalized: false } },
    setTranscript: (text: string) => { state.transcript = text },
    finalizeCallCaption: (id: string, role: 'user' | 'assistant') => {
      if (state.callCaption?.id === id && state.callCaption.role === role) state.callCaption = { id, role, finalized: true }
    },
  } as VoiceRuntimeStore
  const captions = createPipelineCaptionCoordinator(voice)
  const user = { conversationId: 'input-id', streamId: 'user', phase: 'final' as const }
  const assistant = { conversationId: 'reply-id', streamId: 'assistant', phase: 'final' as const }

  captions.beginInput('input-id')
  assert.equal(captions.inputId(), 'input-id')
  assert.equal(currentCallCaption(state), null)
  assert.equal(captions.showInputEcho(true), false)
  captions.finishInput('My question')
  assert.equal(currentCallCaption(state)?.text, 'My question')
  assert.equal(showVoiceTranscriptInHistory(user, state, true), false)

  state.phase = 'speaking'
  state.speechText = 'My answer'
  state.speechRevealed = 'My'
  captions.beginAssistant('playing-1')
  assert.equal(currentCallCaption(state)?.text, 'My answer')
  assert.equal(showVoiceTranscriptInHistory(user, state, true), true)
  captions.beginAssistant('reply-id')
  assert.equal(currentCallCaption(state)?.text, 'My answer')
  assert.equal(showVoiceTranscriptInHistory(user, state, true), true)
  assert.equal(showVoiceTranscriptInHistory(assistant, state, true), false)
  state.callPanelMinimized = true
  assert.equal(captions.showInputEcho(true), true)
  assert.equal(showVoiceTranscriptInHistory(assistant, state, true), true)
  state.callPanelMinimized = false

  captions.finishAssistant('reply-id')
  state.phase = 'listening'
  assert.equal(currentCallCaption(state), null)
  assert.equal(showVoiceTranscriptInHistory(assistant, state, true), true)
  captions.beginInput('second-input')
  assert.equal(currentCallCaption(state)?.speaker, 'user')
  assert.equal(showVoiceTranscriptInHistory(user, state, true), true)
  assert.equal(captions.showInputEcho(false), true)
})

test('minimizing mid-utterance displays the current user transcript and expanding hides it', () => {
  let minimized = false
  let listener = () => {}
  let visibleText: string | undefined
  let abandoned = 0
  let subscriptions = 0
  const echo = createPipelineTranscriptEcho(callback => {
    listener = callback
    subscriptions++
    return () => { subscriptions-- }
  }, () => minimized, () => ({
    update(text) { visibleText = text },
    async commit() {},
    abandon() { visibleText = undefined; abandoned++ },
  }), async () => {})
  echo.update('Words already spoken')
  assert.equal(visibleText, undefined)
  minimized = true
  listener()
  assert.equal(visibleText, 'Words already spoken')
  echo.update('Words already spoken continue')
  assert.equal(visibleText, 'Words already spoken continue')
  minimized = false
  listener()
  assert.equal(visibleText, undefined)
  assert.equal(abandoned, 1)
  echo.abandon()
  assert.equal(subscriptions, 0)
})

for (const toggled of [false, true]) test(`hidden Pipeline echo commits the prompt${toggled ? ' after minimizing and expanding' : ''}`, async () => {
  let minimized = false
  let listener = () => {}
  let liveCommits = 0
  let hiddenText = ''
  let abandoned = 0
  const echo = createPipelineTranscriptEcho(callback => {
    listener = callback
    return () => {}
  }, () => minimized, () => ({
    update() {},
    async commit() { liveCommits++ },
    abandon() { abandoned++ },
  }), async text => { hiddenText = text })
  if (toggled) {
    minimized = true
    listener()
    minimized = false
    listener()
  }
  await echo.commit('Find the file')
  assert.equal(hiddenText, 'Find the file')
  assert.equal(liveCommits, 0)
  assert.equal(abandoned, toggled ? 1 : 0)
})

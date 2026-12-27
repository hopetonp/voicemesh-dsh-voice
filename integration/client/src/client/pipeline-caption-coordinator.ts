/** Coordinate Pipeline speech with the voice panel and persisted transcript rows. */
import type { VoiceRuntimeStore } from './state.ts'
import type { TranscriptEcho } from './loop.ts'

/** Keep the optimistic history echo aligned with the panel while speech continues. */
export function createPipelineTranscriptEcho(subscribe: (listener: () => void) => () => void,
  visible: () => boolean, create: () => TranscriptEcho, commitHidden: (text: string) => Promise<void>): TranscriptEcho {
  let text = ''
  let current: TranscriptEcho | undefined
  let closed = false
  const sync = (): void => {
    if (closed) return
    if (visible()) {
      if (current === undefined) { current = create(); if (text !== '') current.update(text) }
    } else { current?.abandon(); current = undefined }
  }
  const unsubscribe = subscribe(sync)
  sync()
  return {
    update(next) { if (!closed) { text = next; current?.update(next) } },
    async commit(next) {
      if (closed) throw new Error('Voice transcript echo is closed')
      closed = true
      unsubscribe()
      if (current === undefined) await commitHidden(next)
      else await current.commit(next)
    },
    abandon() { if (!closed) { closed = true; unsubscribe(); current?.abandon(); current = undefined } },
  }
}

/** Own the active user and assistant transcript identities for one Pipeline controller. */
export function createPipelineCaptionCoordinator(voice: VoiceRuntimeStore) {
  let inputId: string | undefined
  let assistantId: string | undefined
  return {
    beginInput(id: string): void {
      inputId = id
      assistantId = undefined
      voice.setCallCaption(`${id}:user`, 'user')
    },
    inputId(): string | undefined { return inputId },
    finishInput(text: string): void {
      if (inputId !== undefined && text !== '') voice.setTranscript(text)
    },
    beginAssistant(id: string): void {
      if (assistantId === id) return
      assistantId = id
      voice.setCallCaption(`${id}:assistant`, 'assistant')
    },
    finishAssistant(id: string): void {
      if (assistantId === id) voice.finalizeCallCaption(`${id}:assistant`, 'assistant')
    },
    showInputEcho(callPanel: boolean): boolean {
      return !callPanel || voice.getSnapshot().callPanelMinimized === true
    },
    subscribe(listener: () => void): () => void { return voice.subscribe(listener) },
  }
}

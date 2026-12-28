/** Keep the call panel on the current speech turn until the next speaker takes over. */
import type { VoiceRuntimeStore } from './state.ts'

type Event = Readonly<Record<string, unknown>>

const eventId = (value: unknown): string | undefined => typeof value === 'string' && value !== '' ? value : undefined

/** Coordinate provider speech events with the panel and durable transcript rows. */
export function createStsCaptionCoordinator(voice: VoiceRuntimeStore, overlappingSpeech = false) {
  let conversationId: string | undefined
  let userUtterance = 0
  let userId: string | undefined
  let responseId: string | undefined
  let assistantId: string | undefined
  let assistantHasAudio = false
  let responseDone = false
  let awaitingUserTranscript = false
  let assistantPresented = false
  let assistantFinished = false
  const inputDisplayStreams = new Map<string, string>()
  let lastInputTranscript: { text: string; displayStreamId: string } | undefined
  const captionId = (id: string): string => conversationId === undefined ? id : `${conversationId}:${id}`

  const presentAssistant = (): void => {
    if (assistantPresented || assistantFinished || awaitingUserTranscript || assistantId === undefined) return
    if (voice.getSnapshot().lastReply.trim() === '') return
    assistantPresented = true
    voice.setCallCaption(captionId(assistantId), 'assistant')
  }
  const unsubscribe = voice.subscribe(presentAssistant)

  const startUser = (streamId?: string): void => {
    userUtterance++
    const id = streamId ?? `input-${userUtterance}`
    userId = inputDisplayStreams.get(id) ?? lastInputTranscript?.displayStreamId ?? id
    awaitingUserTranscript = true
    assistantPresented = false
    if (!overlappingSpeech || responseDone) {
      responseId = undefined
      assistantId = undefined
      assistantHasAudio = false
    }
    voice.setTranscript('')
    voice.setCallCaption(captionId(userId), 'user')
  }

  const observe = (event: Event): void => {
    if (event.type === 'ready') {
      conversationId = eventId(event.conversationId)
      return
    }
    if (event.type === 'voice.playback-caption' && event.final === true && assistantId !== undefined && event.responseId === assistantId) {
      assistantFinished = true
      voice.finalizeCallCaption(captionId(assistantId), 'assistant')
      if (!assistantPresented && !awaitingUserTranscript && userId !== undefined) voice.finalizeCallCaption(captionId(userId), 'user')
      return
    }
    // Gemini reports interruption before its following speech-start event.
    if (event.type === 'voice.interrupted' && !overlappingSpeech) {
      startUser()
      return
    }
    if (event.type === 'input_audio_buffer.speech_started' || event.type === 'voice.input-started') {
      startUser(eventId(event.item_id))
      return
    }
    if (event.type === 'conversation.item.input_audio_transcription.updated'
      || event.type === 'conversation.item.input_audio_transcription.completed') {
      const providerId = eventId(event.item_id)
      // Gemini may start input transcription without a separate activity event
      // while a response is still open. A new item takes the panel immediately.
      if (!overlappingSpeech && assistantPresented && providerId !== undefined && providerId !== userId) startUser(providerId)
      if (userId === undefined) userUtterance++
      const streamId = providerId ?? `input-${userUtterance}`
      const text = typeof event.transcript === 'string' ? event.transcript.trim() : ''
      let displayStreamId = inputDisplayStreams.get(streamId) ?? streamId
      if (!inputDisplayStreams.has(streamId) && lastInputTranscript !== undefined
        && text.length > lastInputTranscript.text.length && text.startsWith(lastInputTranscript.text)) {
        displayStreamId = lastInputTranscript.displayStreamId
      }
      if (text !== '') {
        inputDisplayStreams.set(streamId, displayStreamId)
        lastInputTranscript = { text, displayStreamId }
      }
      userId = displayStreamId
      if (!assistantPresented) voice.setCallCaption(captionId(userId), 'user')
      if (event.type === 'conversation.item.input_audio_transcription.completed') {
        awaitingUserTranscript = false
        presentAssistant()
      }
      return
    }
    if (event.type === 'response.created') {
      // Composer cuts the previous playback when it handles this event. The
      // coordinator sees the event first, so retire the prior panel caption now.
      if (assistantId !== undefined) voice.finalizeCallCaption(captionId(assistantId), 'assistant')
      inputDisplayStreams.clear()
      lastInputTranscript = undefined
      const response = event.response
      responseId = typeof response === 'object' && response !== null && 'id' in response ? eventId(response.id) : undefined
      assistantId = undefined
      assistantHasAudio = false
      responseDone = false
      assistantPresented = false
      assistantFinished = false
      return
    }
    if (event.type === 'response.output_audio.delta' || event.type === 'voice.audio-started'
      || event.type === 'output_audio_buffer.started') {
      const id = eventId(event.response_id) ?? responseId
      if (id === undefined || (responseId !== undefined && id !== responseId)) return
      if (!assistantHasAudio) {
        assistantHasAudio = true
        assistantId = id
        voice.setLastReply('')
      }
      presentAssistant()
      return
    }
    if (event.type === 'response.done') {
      const response = event.response
      const id = typeof response === 'object' && response !== null && 'id' in response ? eventId(response.id) : undefined
      if (responseId === undefined || id !== responseId) return
      responseDone = true
      if (!assistantHasAudio && userId !== undefined) voice.finalizeCallCaption(captionId(userId), 'user')
    }
  }
  return { observe, dispose: unsubscribe }
}

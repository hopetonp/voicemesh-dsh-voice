/** Harness signaling and settings supplied to the reusable realtime controller. */
import { createStsController as createController, type StsController, type StsFailureText } from '@voicemesh/composer/browser'
import { hostWebSocketUrl } from './host-address.ts'
import type { ISessions } from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { VoiceConfig } from './config.ts'
import type { VoiceRuntimeStore } from './state.ts'
import { resolveStsSettings, resolveStsPlaybackConfig, createStsWebRtcAdapter } from './sts-settings.ts'
import { createVoiceLifecycle } from './voice-lifecycle.ts'
import { createStsCaptionCoordinator } from './sts-caption-coordinator.ts'
export type { StsController } from '@voicemesh/composer/browser'

/**
 * Connect the selected harness session to the browser voice runtime.
 * @param config - Current voice settings.
 * @param voice - Reactive voice state.
 * @param failureText - Localized connection failure.
 * @param watchCompletion - Completed application turn subscription.
 * @param transcriptionFailureText - Localized caption failure.
 * @param lifecycle - Shared activation and status feedback.
 * @param commandFailureText - Localized provider context-delivery failure.
 * @param sessions - public session-selection feed; no file or panel selection is exposed.
 * @returns Realtime voice controller.
 */
export function createStsController(config: () => VoiceConfig, voice: VoiceRuntimeStore, failureText: StsFailureText,
  watchCompletion: (sessionId: SessionId, notify: (turn: number) => void) => () => void = () => () => {},
  transcriptionFailureText?: string, lifecycle = createVoiceLifecycle(voice, config),
  commandFailureText?: string, sessions?: Pick<ISessions, 'list'>, missingModelText?: string): StsController<SessionId> {
  // Sites that carry no reason of their own still need plain text (a missing
  // credential, a caption warning, a command notice).
  const baseText = typeof failureText === 'function' ? failureText({ reason: 'start' }) : failureText
  let captions: ReturnType<typeof createStsCaptionCoordinator> | undefined
  // This version has no client-side notion of a session being "current": the conversation view is
  // bound to the session it renders, and voice is mounted for that same session, so a session voice
  // was started for is the linked one. Without a session feed nothing can be said about a binding.
  const selection = (): 'linked' | 'other' | 'none' | 'unknown' => sessions === undefined ? 'unknown' : 'linked'
  return createController(() => resolveStsPlaybackConfig(config()), voice, failureText, watchCompletion, transcriptionFailureText ?? baseText, lifecycle, {
    commandFailureText: commandFailureText ?? baseText,
    resolve(settings) {
      const provider = resolveStsSettings(settings)
      if (provider.credential.trim() === '') throw new Error(baseText)
      // The host's start contract requires a model and a voice, and answers a start without one by
      // closing the socket. Naming the missing choice here turns that close into the same prompt the
      // model picker shows, instead of a connection failure the user cannot act on.
      if (provider.model.trim() === '') throw new Error(missingModelText ?? baseText)
      if (provider.voice.trim() === '') throw new Error(baseText)
      captions?.dispose()
      captions = provider.provider === 'openai-live' ? undefined
        : createStsCaptionCoordinator(voice, provider.provider === 'gemini-live-duplex')
      const currentCaptions = captions
      return { ...provider, nativePlayback: provider.provider === 'openai-live',
        ...(provider.transport === 'webrtc' ? { rtcAdapter: () => {
          const adapter = createStsWebRtcAdapter(provider.provider, settings)
          return { ...adapter, decode: (event: unknown) => {
            const events = adapter.decode(event)
            if (captions === currentCaptions) for (const item of events) currentCaptions?.observe(item)
            return events
          } }
        } } : {}) }
    },
    socket: () => {
      const socket = new WebSocket(hostWebSocketUrl('/voice-sts/live'))
      const currentCaptions = captions
      if (currentCaptions !== undefined) {
        const send = socket.send.bind(socket)
        socket.send = data => {
          send(data)
          // Audio batches are much larger than caption reports; parse only the
          // message Composer emits for a playback caption.
          if (captions !== currentCaptions || typeof data !== 'string' || !data.startsWith('{"type":"voice.playback-caption",')) return
          try {
            const event: unknown = JSON.parse(data)
            if (typeof event === 'object' && event !== null) currentCaptions.observe(event as Readonly<Record<string, unknown>>)
          } catch (_error) { /* Composer handles its own outgoing data. */ }
        }
      }
      socket.addEventListener('message', message => {
        if (typeof message.data !== 'string') return
        let event: unknown
        try { event = JSON.parse(message.data) }
        catch (_error) { return } // The Composer controller reports malformed frames.
        if (typeof event !== 'object' || event === null || !('type' in event)) return
        if (captions === currentCaptions) currentCaptions?.observe(event as Readonly<Record<string, unknown>>)
        if (!('id' in event) || typeof event.id !== 'string' || !('role' in event)
          || (event.role !== 'user' && event.role !== 'assistant')) return
        if (event.type === 'voice.live-caption') voice.setCallCaption(event.id, event.role)
        if (event.type === 'voice.caption-finalized') voice.finalizeCallCaption(event.id, event.role)
      })
      socket.addEventListener('close', () => { currentCaptions?.dispose(); if (captions === currentCaptions) captions = undefined })
      return socket
    },
    start: (sessionId, settings, _provider, offer) => {
      const provider = resolveStsSettings(settings)
      return { ...(offer === undefined ? {} : { offer }), type: 'start', responseDetail: settings.responseDetail, progressMode: settings.progressMode,
        plainLanguageSummaries: settings.plainLanguageSummaries, askBeforeBusyTask: settings.askBeforeBusyTask,
        sessionId, ...(provider.provider === 'openai-live' ? { selection: selection() } : {}), provider: provider.provider, model: provider.model, voice: provider.voice, silenceSec: settings.stsSilenceSec,
        thinking: settings.stsThinking, endConversationEnabled: settings.endConversationEnabled,
        transcriptHistory: settings.transcriptHistory, backchannelEnabled: settings.backchannelEnabled }
    },
    refresh: settings => ({ type: 'voice.transcript-history', enabled: settings.transcriptHistory }),
    watchContext(_sessionId, provider, send) {
      if (provider.provider !== 'openai-live' || sessions === undefined) return () => {}
      let previous: string | undefined
      const publish = (): void => {
        const current = selection()
        if (current === previous) return
        previous = current
        send({ type: 'voice.context', selection: current })
      }
      const unsubscribe = sessions.list.subscribe(publish)
      try { publish() }
      catch (error) { unsubscribe(); throw error }
      return unsubscribe
    },
    canEnd: settings => settings.endConversationEnabled,
  })
}

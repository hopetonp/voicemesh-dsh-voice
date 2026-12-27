/** Voice conversation panel displayed above the composer. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { subscribeVoiceAudio } from '@voicemesh/composer/browser'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { GlyphCallMic, GlyphCallResume, GlyphCallSpeaker, GlyphCallStop, GlyphWave } from './glyphs.tsx'
import { currentCallCaption } from './call-caption.ts'
import { formatDuration, isActivePhase } from './state.ts'
import type { MicDockActions } from './slots.ts'
import css from './VoiceCallPanel.module.css'

/** Voice call transcript and controls for the composer dock. */
export function VoiceCallPanel({ sessionId, onToggle, onStop, onMute, onSpeakerMute, onCallPanelMinimized, sources, t }:
  Pick<PropsRuntime<'conversation.input.dock'>, 'sessionId'> & MicDockActions & PropsLocale<'voice'>) {
  const voice = useSyncExternalStore(sources.voice.subscribe, sources.voice.getSnapshot)
  const config = useSyncExternalStore(sources.config.subscribe, sources.config.getSnapshot)
  const minimized = voice.callPanelMinimized === true
  const [intensity, setIntensity] = useState(0)
  const lastSettled = useRef(voice.phase)
  const reconnecting = voice.phase === 'connecting' && lastSettled.current === 'standby'
  if (voice.phase !== 'connecting') lastSettled.current = voice.phase
  const visible = config.voiceUi === 'call-panel' && voice.phase !== 'idle'
    && voice.phase !== 'error' && (voice.phase !== 'connecting' || reconnecting)
  const active = visible && isActivePhase(voice.phase)
  const inputTurn = voice.callCaption?.role === 'user' && !voice.callCaption.finalized

  useEffect(() => {
    if (!active) { setIntensity(0); return }
    return subscribeVoiceAudio((levels) => {
      const input = config.muted ? [] : levels.input
      const output = config.speakerMuted ? [] : levels.output
      const bands = voice.phase === 'speaking' && !inputTurn ? output : input
      const average = bands.length ? bands.reduce((sum, level) => sum + level, 0) / bands.length : 0
      setIntensity(Math.min(1, Math.sqrt(Math.max(0, average)) * 1.45))
    })
  }, [active, config.muted, config.speakerMuted, voice.phase, inputTurn])

  if (!visible) return null
  const caption = currentCallCaption(voice)
  const userSpeaking = caption?.speaker === 'user' || inputTurn
    || (caption === null && (voice.phase === 'listening' || voice.phase === 'transcribing'))
  const message = caption?.text ?? (reconnecting ? t('mic.resuming')
    : voice.phase === 'connecting' ? t('mic.connecting')
    : voice.phase === 'standby' ? t('mic.standby')
    : userSpeaking ? t('mic.listening')
    : voice.phase === 'speaking' ? t('status.speaking') : t('status.preparing'))
  return <section className={css.panel} data-voice-call-panel="" data-speaker={userSpeaking ? 'user' : 'assistant'}
    data-active={intensity > .018 || undefined}
    data-auto-size={config.callPanelAutoSize || undefined}
    style={{ ['--call-intensity' as string]: intensity.toFixed(3) }}>
    <header className={css.header}>
      <span className={css.identity}>
        {userSpeaking ? <GlyphCallMic size={16} /> : <GlyphWave size={16} />}
        <strong>{t(userSpeaking ? 'call.you' : 'call.assistant')}</strong>
        <span className={css.clock}>{formatDuration(voice.activeSeconds)}</span>
      </span>
      <div className={css.controls}>
        {voice.phase === 'standby' && <button type="button" className={css.control} onClick={() => { void onToggle(sessionId) }} aria-label={t('mic.resume')} title={t('mic.resume')}><GlyphCallResume /></button>}
        <button type="button" className={css.control} onClick={onMute} aria-label={t(config.muted ? 'mic.unmute' : 'mic.mute')} title={t(config.muted ? 'mic.unmute' : 'mic.mute')} aria-pressed={config.muted}><GlyphCallMic muted={config.muted} /></button>
        <button type="button" className={css.control} onClick={onSpeakerMute} aria-label={t(config.speakerMuted ? 'mic.speakerUnmute' : 'mic.speakerMute')} title={t(config.speakerMuted ? 'mic.speakerUnmute' : 'mic.speakerMute')} aria-pressed={config.speakerMuted}><GlyphCallSpeaker muted={config.speakerMuted} /></button>
        <button type="button" className={`${css.control} ${css.collapse}`} onClick={() => { onCallPanelMinimized(!minimized) }} aria-expanded={!minimized} aria-label={t(minimized ? 'settings.expand' : 'settings.collapse')} title={t(minimized ? 'settings.expand' : 'settings.collapse')}><span className={css.chevron} data-expanded={!minimized || undefined} /></button>
        <button type="button" className={css.end} onClick={() => { onStop(sessionId) }} aria-label={t('mic.power')} title={t('mic.power')}><GlyphCallStop size={16} /></button>
      </div>
    </header>
    {!minimized && <div className={css.body}>
      <div className={css.glow} aria-hidden />
      <p className={css.message}>{caption?.speaker === 'assistant' && caption.revealed !== caption.text
        ? <><span className={css.revealed}>{caption.revealed}</span><span className={css.remaining}>{caption.text.slice(caption.revealed.length)}</span></>
        : message}</p>
    </div>}
  </section>
}

/** Select the one live voice caption shown above the composer. */
import type { VoicePhaseState } from './state.ts'

/** Current speaker and visible words; generated pipeline words may be ahead of playback. */
export interface CallCaption {
  speaker: 'user' | 'assistant'
  text: string
  revealed: string
}

/** Keep a finalized utterance closed when a late event repeats its identity. */
export function nextCallCaption(current: VoicePhaseState['callCaption'], id: string, role: 'user' | 'assistant'):
  NonNullable<VoicePhaseState['callCaption']> {
  return current?.id === id && current.role === role ? current : { id, role, finalized: false }
}

/** Pick the current utterance from the active voice turn. */
export function currentCallCaption(voice: VoicePhaseState): CallCaption | null {
  if (voice.phase === 'idle' || voice.phase === 'error' || voice.phase === 'connecting' || voice.phase === 'standby') return null
  const user = voice.transcript.trim()
  const reply = voice.lastReply.trim()
  const generated = voice.speechText.trim()

  if (voice.callCaption?.finalized) return null
  if (voice.callCaption?.role === 'user') {
    return user === '' ? null : { speaker: 'user', text: user, revealed: user }
  }
  if ((voice.phase === 'preparing' || voice.phase === 'speaking') && generated !== '') {
    const revealed = generated.startsWith(voice.speechRevealed) ? voice.speechRevealed : ''
    return { speaker: 'assistant', text: generated, revealed }
  }
  if (voice.callCaption?.role === 'assistant') {
    return reply === '' ? null : { speaker: 'assistant', text: reply, revealed: reply }
  }
  if (user !== '' && voice.transcriptChangedAt >= voice.replyChangedAt) {
    return { speaker: 'user', text: user, revealed: user }
  }
  return null
}

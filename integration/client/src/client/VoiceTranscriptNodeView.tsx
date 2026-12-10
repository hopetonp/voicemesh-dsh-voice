/** Plain spoken text rendered by the optional voice/history integration. */
import { memo, useEffect, useSyncExternalStore } from 'react'
import type { ChatNodeViewProps } from '@deepseek-ai/dsh-client-ui-chat/client'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type { VoiceConfig } from './config.ts'
import type { VoicePhaseState } from './state.ts'
import { showVoiceTranscriptInHistory } from './voice-transcript.ts'
import css from './VoiceTranscriptNodeView.module.css'

/** Render one live or saved speech bubble using the conversation theme. */
/** Bind the voice presentation stores to chat transcript nodes. */
export function createVoiceTranscriptNodeView(voice: ObservableSnapshot<VoicePhaseState>, config: ObservableSnapshot<VoiceConfig>) {
  return memo(function VoiceTranscriptNodeView({ node }: Pick<ChatNodeViewProps<'voice-transcript'>, 'node'>) {
  const data = node.data
  const voiceState = useSyncExternalStore(voice.subscribe, voice.getSnapshot)
  const configState = useSyncExternalStore(config.subscribe, config.getSnapshot)
  useEffect(() => {
    const name = 'dsh.voice.history-render'
    performance.mark(name, { detail: {
      ageMs: Math.max(0, Date.now() - data.time), phase: data.phase, role: data.role, seq: data.seq,
    } })
    const clear = setTimeout(() => { performance.clearMarks(name) }, 0)
    return () => { clearTimeout(clear) }
  }, [data.phase, data.role, data.seq, data.time])
  if (!showVoiceTranscriptInHistory(data, voiceState, configState.voiceUi === 'call-panel')) return null
  return <div className={data.role === 'user' ? css.userRow : css.assistantRow}>
    <div className={data.role === 'user' ? css.bubble : css.speech}>{data.text}</div>
  </div>
  })
}

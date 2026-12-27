import type { ConversationNodeDefinition } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { SessionEventLike } from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-chat/client'
import type { VoicePhaseState } from './state.ts'

/**
 * Payload of the durable transcript row the host half writes.
 *
 * The event type has exactly one declaration site — `voice/sts/transcript` in the host half, which is
 * what appends it and what the persistence catalog reads — so this package never augments
 * `SessionEventMap` for it and never depends on the host half. The row is recognized here by its own
 * shape instead, which also keeps a payload drift from becoming a render-time crash.
 */
interface VoiceTranscriptRow {
  readonly role: 'user' | 'assistant'
  readonly text: string
  readonly conversationId: string
  readonly streamId: string
  readonly phase: 'start' | 'update' | 'final'
  readonly interrupted?: boolean
  readonly taskRequestId?: string
}

/**
 * Row types stay `string` so they can be compared against the typed event union.
 *
 * `plugin:voicemesh/transcript` is written now — its envelope carries `ignorable: true`, so a
 * Harness build that does not know the type skips it instead of refusing the whole Session.
 * `voice/sts/transcript` is kept for logs written before that change: those sessions were
 * repaired in place with the ignorable marker, so their rows must keep rendering here.
 */
const TRANSCRIPT_ROWS: readonly string[] = ['plugin:voicemesh/transcript', 'voice/sts/transcript']

/**
 * Read the transcript payload from one session event.
 * @param event - event offered by the conversation engine.
 * @returns the validated payload, or `undefined` when this is not a transcript row.
 */
function transcriptRow(event: SessionEventLike): VoiceTranscriptRow | undefined {
  if (!TRANSCRIPT_ROWS.includes(event.type)) return undefined
  const data: unknown = event.data
  if (typeof data !== 'object' || data === null) return undefined
  const row = data as Record<string, unknown>
  const { role, text, conversationId, streamId, phase } = row
  if (role !== 'user' && role !== 'assistant') return undefined
  if (typeof text !== 'string' || typeof conversationId !== 'string' || typeof streamId !== 'string') return undefined
  if (phase !== 'start' && phase !== 'update' && phase !== 'final') return undefined
  return { role, text, conversationId, streamId, phase,
    ...(row.interrupted === true ? { interrupted: true } : {}),
    ...(typeof row.taskRequestId === 'string' ? { taskRequestId: row.taskRequestId } : {}) }
}

interface VoiceTranscriptNode {
  readonly conversationId: string
  readonly role: 'user' | 'assistant'
  readonly text: string
  readonly streamId: string
  readonly seq: number
  readonly time: number
  readonly phase: 'start' | 'update' | 'final'
  readonly interrupted?: boolean
  readonly taskRequestId?: string
}

/** The expanded panel owns live captions until their explicit completion event. */
export function showVoiceTranscriptInHistory(row: Pick<VoiceTranscriptNode, 'phase' | 'streamId'>
  & Partial<Pick<VoiceTranscriptNode, 'conversationId'>>,
  voice: Pick<VoicePhaseState, 'callPanelMinimized' | 'callCaption'>, callPanel: boolean): boolean {
  if (!callPanel || voice.callPanelMinimized === true) return true
  if (row.phase !== 'final') return false
  const id = voice.callCaption?.id
  const pipelineId = row.conversationId === undefined ? undefined : `${row.conversationId}:${row.streamId}`
  return (id !== row.streamId && id !== pipelineId) || voice.callCaption?.finalized === true
}

declare module '@deepseek-ai/dsh-client-ui-chat/client' {
  interface ChatNodeDataMap {
    /** Finalized STS speech transcript kept outside coding-model messages. */
    'voice-transcript': VoiceTranscriptNode
  }
}

/** Durable STS transcript contribution to the Chat target. */
export function createVoiceTranscriptDefinition(): ConversationNodeDefinition<VoiceTranscriptNode> {
  return {
    kind: 'voice-sts-transcript',
    target: 'chat',
    match: (event) => {
      const row = transcriptRow(event)
      return row === undefined ? null : { id: `${row.conversationId}:${row.streamId}`, role: 'update' }
    },
    start: (_context, match) => {
      const row = transcriptRow(match.event)
      if (row === undefined) throw new Error('voice transcript requires voice/sts/transcript')
      return {
        conversationId: row.conversationId, role: row.role, text: row.text, streamId: row.streamId,
        seq: match.event.seq, time: match.event.time, phase: row.phase,
        ...(row.interrupted === true ? { interrupted: true } : {}),
        ...(row.taskRequestId === undefined ? {} : { taskRequestId: row.taskRequestId }),
      }
    },
    update: (_context, match) => {
      const row = transcriptRow(match.event)
      if (row === undefined) throw new Error('voice transcript update requires voice/sts/transcript')
      return {
        conversationId: row.conversationId, role: row.role, text: row.text, streamId: row.streamId,
        seq: match.event.seq, time: match.event.time, phase: row.phase,
        ...(row.interrupted === true ? { interrupted: true } : {}),
        ...(row.taskRequestId === undefined ? {} : { taskRequestId: row.taskRequestId }),
      }
    },
    buildViewNode: (context) => {
      const event = context.matches.at(-1)?.event
      const row = event === undefined ? undefined : transcriptRow(event)
      if (event === undefined || row === undefined) return null
      if (row.taskRequestId !== undefined) return null
      const first = context.matches[0]?.event ?? event
      return {
        key: context.key, id: context.id, target: 'chat', kind: 'voice-transcript',
        anchorSeq: first.seq, location: { kind: 'session' }, visibility: 'visible',
        data: { ...row, seq: first.seq, time: first.time },
      }
    },
  }
}

/** One durable user and assistant transcript per Live playback cycle. */
import type { LiveTranscriptSink } from '@voicemesh/composer'

type Role = 'user' | 'assistant'

interface Turn {
  readonly id: string
  readonly role: Role
  readonly streams: Map<string, string>
  text: string
  written: boolean
  finalized: boolean
}

interface Cycle {
  user?: Turn
  assistant?: Turn
  finished: boolean
  playbackIdle: boolean
}

/** Caption sent to the browser after fragments of the same speaker are assembled. */
export interface LiveCaption {
  readonly [key: string]: unknown
  readonly type: 'voice.live-caption'
  readonly role: Role
  readonly text: string
  readonly id: string
}

/** Transcript projection for one Live connection; provider fragments are not turn boundaries. */
export interface LiveTranscriptTurns {
  recordCaption(role: Role, text: string, sourceId: string, signal: AbortSignal): LiveCaption
  beginAssistantPlayback(): void
  noteAssistantPlaybackIdle(): void
  finishAssistant(signal: AbortSignal): Promise<void>
  flush(): Promise<void>
}

/** Keep one row per speaker until assistant playback ends, including interleaved provider fragments. */
export function finalizeLiveTranscriptTurns(recording: LiveTranscriptSink,
  onFinalized: (role: Role, id: string) => void, fail: () => void): LiveTranscriptTurns {
  let cycle: Cycle | undefined
  let previous: Cycle | undefined
  let tail = Promise.resolve()
  const owners = new Map<string, Cycle>()
  const queue = (write: () => Promise<void>): void => {
    tail = tail.then(write)
    void tail.catch(fail)
  }
  const remember = (role: Role, sourceId: string, owner: Cycle): void => {
    owners.set(`${role}:${sourceId}`, owner)
  }
  const newCycle = (): Cycle => {
    if (previous !== undefined) {
      for (const turn of [previous.user, previous.assistant]) {
        if (turn === undefined) continue
        for (const sourceId of turn.streams.keys()) owners.delete(`${turn.role}:${sourceId}`)
      }
    }
    previous = cycle
    cycle = { finished: false, playbackIdle: false }
    return cycle
  }
  const finalize = (turn: Turn | undefined, signal: AbortSignal): void => {
    if (turn === undefined || turn.finalized || !turn.written) return
    turn.finalized = true
    const { role, text, id } = turn
    queue(async () => {
      await recording.recordTranscript(role, text, signal, id, 'final')
      onFinalized(role, id)
    })
  }
  return {
    recordCaption(role, text, sourceId, signal) {
      let owner = owners.get(`${role}:${sourceId}`)
      if (owner === undefined) {
        if (cycle === undefined || (role === 'user' && cycle.finished)) owner = newCycle()
        else if (role === 'user' && cycle.assistant !== undefined && cycle.playbackIdle) {
          finalize(cycle.user, signal)
          finalize(cycle.assistant, signal)
          cycle.finished = true
          owner = newCycle()
        } else owner = cycle
      }
      remember(role, sourceId, owner)
      if (role === 'assistant') finalize(owner.user, signal)
      let turn = owner[role]
      if (turn === undefined) {
        turn = { id: sourceId, role, streams: new Map(), text: '', written: false, finalized: owner.finished }
        owner[role] = turn
      }
      const prior = turn.streams.get(sourceId)
      if (prior !== text) {
        turn.streams.set(sourceId, text)
        const assembled = [...turn.streams.values()].map(part => part.trim()).filter(Boolean).join(' ')
        if (assembled !== '' && assembled !== turn.text) {
          turn.text = assembled
          const phase = turn.finalized ? 'final' : turn.written ? 'update' : 'start'
          turn.written = true
          const { id } = turn
          queue(async () => {
            await recording.recordTranscript(role, assembled, signal, id, phase)
            if (phase === 'final') onFinalized(role, id)
          })
        }
      }
      return { type: 'voice.live-caption', role, text: turn.text, id: turn.id }
    },
    beginAssistantPlayback() {
      if (cycle !== undefined) cycle.playbackIdle = false
    },
    noteAssistantPlaybackIdle() {
      if (cycle !== undefined) cycle.playbackIdle = true
    },
    async finishAssistant(signal) {
      if (cycle === undefined) return
      cycle.finished = true
      finalize(cycle.user, signal)
      finalize(cycle.assistant, signal)
      await tail
    },
    flush: () => tail,
  }
}

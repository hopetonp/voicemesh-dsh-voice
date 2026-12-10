/** Harness task policy supplied to the reusable Live coordinator. */
import { LiveDelegation as VoiceLiveDelegation, type LiveContextTiming } from '@voicemesh/composer'
import { voiceTaskResult } from '@dsh-voice/harness-policy'
import type { StsMessage } from '@voicemesh/composer/server'
import { latestLiveUserRequest } from './live-task-instruction.ts'
import { BusyTaskChoice } from './busy-task-choice.ts'
import type { StsTasks } from './sts-tasks.ts'
import type { StsRecording } from './sts-recording.ts'
import { z } from 'zod'
import { finalizeLiveTranscriptTurns, type LiveTranscriptTurns } from './live-transcript-finalizer.ts'

const captionSchema = z.object({ type: z.literal('voice.live-caption'), role: z.enum(['user', 'assistant']),
  text: z.string(), id: z.string() })

/** Link generic Live delegation to the selected coding session. */
export class LiveDelegation extends VoiceLiveDelegation {
  private readonly transcriptSink: LiveTranscriptTurns
  private readonly pendingWrites: Promise<void>[]

  constructor(tasks: Pick<StsTasks, 'dispatch' | 'dispatchQueued' | 'dispatchParallel' | 'steer' | 'states'>,
    recording: Pick<StsRecording, 'recordTranscript'>,
    send: (event: StsMessage & { event_id: string }, eligible: () => boolean) => Promise<unknown>, signal: AbortSignal,
    maxContextBytes: number, fail: () => void, timing: LiveContextTiming,
    delivery?: (requestId: string, phase: 'pending' | 'accepted') => void,
    onTranscriptFinalized?: (role: 'user' | 'assistant', id: string) => void,
    busy?: () => boolean) {
    const transcriptSink = finalizeLiveTranscriptTurns(recording, onTranscriptFinalized ?? (() => {}), fail)
    const pendingWrites: Promise<void>[] = []
    const choice = busy === undefined ? undefined : new BusyTaskChoice(tasks, busy)
    super(choice ?? tasks, { recordTranscript: (_role, _text, writeSignal, _id, phase) =>
      pendingWrites.shift() ?? (phase === 'final' ? transcriptSink.finishAssistant(writeSignal)
        : Promise.reject(new Error('Live transcript write is missing'))) },
      send, signal, maxContextBytes, fail, {
      request: choice === undefined ? latestLiveUserRequest : lines => choice.request(lines),
      missingTranscript: 'The request transcript has not arrived. Please repeat your request.',
      accepted: 'The requested work was accepted. Completion will arrive automatically. Do not repeat acknowledgments or progress filler.',
      rejected: 'The application could not accept this request. Do not claim that work started or completed.',
      result: voiceTaskResult,
      ...(choice === undefined ? {} : { classification: {
        classify: (utterance: string) => choice.classify(utterance),
        voice: 'Please say the coding request again.',
        get clarify() { return choice.question },
        ignore: 'Okay, I will not start that task.',
        unavailable: 'I could not confirm how to handle that request. Please try again.',
      } }),
    }, timing, (state, phase) => { delivery?.(state.requestId, phase) })
    this.transcriptSink = transcriptSink
    this.pendingWrites = pendingWrites
    this.lifetime = signal
  }

  private readonly lifetime: AbortSignal

  /** Assemble browser captions and durable rows from the same speaker turns. */
  override async transcript(event: StsMessage): Promise<StsMessage | undefined> {
    const persisted = Promise.withResolvers<void>()
    this.pendingWrites.push(persisted.promise)
    void persisted.promise.catch(() => {})
    try {
      const raw = await super.transcript(event)
      if (raw === undefined) {
        const pending = this.pendingWrites.indexOf(persisted.promise)
        if (pending >= 0) this.pendingWrites.splice(pending, 1)
        persisted.resolve()
        return undefined
      }
      const caption = captionSchema.parse(raw)
      const assembled = this.transcriptSink.recordCaption(caption.role, caption.text, caption.id, this.lifetime)
      void this.transcriptSink.flush().then(persisted.resolve, persisted.reject)
      return assembled
    } catch (error) {
      const pending = this.pendingWrites.indexOf(persisted.promise)
      if (pending >= 0) this.pendingWrites.splice(pending, 1)
      persisted.reject(error)
      throw error
    }
  }

  /** Start a new response cycle after an earlier reply completed. */
  beginAssistantPlayback(): void { this.transcriptSink.beginAssistantPlayback() }

  /** Audio silence is only a candidate boundary; transcript fragments can continue afterward. */
  noteAssistantPlaybackIdle(): void { this.transcriptSink.noteAssistantPlaybackIdle() }

  /** Move the last assistant caption to history after playback becomes idle. */
  finishAssistantTranscript(signal: AbortSignal): Promise<void> {
    return this.transcriptSink.finishAssistant(signal)
  }
}

/** Choice between same-session queueing and independent child work for a busy coding agent. */
import { latestLiveUserRequest } from './live-task-instruction.ts'
import type { StsTasks } from './sts-tasks.ts'

type Choice = 'queue' | 'parallel'
type Tasks = Pick<StsTasks, 'dispatch' | 'dispatchQueued' | 'dispatchParallel' | 'steer' | 'states'>

const queueAnswer = /\b(queue|queued|later|wait)\b|排队|稍后/i
const parallelAnswer = /\b(parallel|separate|another agent)\b|并行|另一个智能体/i
const cancelAnswer = /\b(cancel|never mind|nevermind|forget it)\b|取消|算了/i

/** Keep a pending request until the speaker explicitly chooses its admission path. */
export class BusyTaskChoice {
  private pending: string | undefined
  private selected: Choice | undefined
  private chinese = false

  constructor(private readonly tasks: Tasks, private readonly busy: () => boolean) {}

  /** Recover the original request when this utterance answers a pending choice. */
  request(lines: readonly { role: string; text: string }[]): string {
    return this.pending ?? latestLiveUserRequest(lines)
  }

  /** A choice applies only to a new request heard while the linked agent is running. */
  async classify(utterance: string): Promise<'coding' | 'clarify' | 'ignore'> {
    if (this.pending !== undefined) {
      const queued = queueAnswer.test(utterance)
      const parallel = parallelAnswer.test(utterance)
      if (queued !== parallel) {
        this.selected = queued ? 'queue' : 'parallel'
        this.pending = undefined
        return 'coding'
      }
      if (cancelAnswer.test(utterance)) { this.pending = undefined; return 'ignore' }
      return 'clarify'
    }
    if (this.busy()) {
      this.pending = utterance
      this.chinese = /[\u3400-\u9fff]/u.test(utterance)
      return 'clarify'
    }
    return 'coding'
  }

  /** The spoken choice follows the language of the request. */
  get question(): string {
    return this.chinese ? '编程智能体正在忙。要把这项任务排队稍后执行，还是让另一个智能体并行执行？'
      : 'The coding agent is busy. Should I queue this for later, or run it in parallel?'
  }

  /** Admit a request according to the choice that immediately preceded it. */
  dispatch(id: string, input: { instruction: string }, signal: AbortSignal) {
    const choice = this.takeChoice()
    if (choice === 'queue') return this.tasks.dispatchQueued(id, input, signal)
    if (choice === 'parallel') return this.tasks.dispatchParallel(id, input, signal)
    return this.tasks.dispatch(id, input, signal)
  }

  /** Composer calls steer when voice work already exists; a new choice still starts separate work. */
  async steer(id: string, input: { instruction: string }, signal: AbortSignal) {
    const choice = this.takeChoice()
    if (choice === 'queue') { await this.tasks.dispatchQueued(id, input, signal); return this.tasks.states() }
    if (choice === 'parallel') { await this.tasks.dispatchParallel(id, input, signal); return this.tasks.states() }
    return this.tasks.steer(id, input, signal)
  }

  states() { return this.tasks.states() }

  private takeChoice(): Choice | undefined {
    const choice = this.selected
    this.selected = undefined
    return choice
  }
}

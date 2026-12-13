/** Evidence for a guided real voice diagnostic in one selected session. */
export interface DiagnosticEvent { readonly type: string; readonly seq: number; readonly data: unknown }
export interface DiagnosticEntries { readonly entries: readonly { readonly type: string; readonly event?: DiagnosticEvent }[] }
export interface DiagnosticVoice { readonly phase: string; readonly transcript: string; readonly lastReply: string; readonly replyChangedAt: number }
export interface DiagnosticSource<T> { getSnapshot(): T; subscribe(listener: () => void): () => void }

/** Observe a new voice request, its real tool result, and a subsequent played reply. */
export function observeVoiceDiagnostic(events: DiagnosticSource<DiagnosticEntries>, voice: DiagnosticSource<DiagnosticVoice>, challenge: string) {
  const baseline = Math.max(-1, ...events.getSnapshot().entries.flatMap(entry => entry.type === 'event' && entry.event !== undefined ? [entry.event.seq] : []))
  let seq = baseline
  let turn: number | undefined
  let matchedTurn: number | undefined
  let callId: string | undefined
  let resultAt: number | undefined
  let heardRequest = false
  let playedAfterResult = false
  let playbackEnded = false
  let captionAfterResult = false
  let seenLive = false
  const names = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
  const pattern = new RegExp(challenge.split('').map(digit => `(?:${digit}|${names[Number(digit)]})`).join('(?:[^a-z0-9]*)'), 'i')
  const contains = (value: unknown): boolean => pattern.test(JSON.stringify(value) ?? '')
  return (signal: AbortSignal): Promise<boolean | 'no-tool' | 'no-audio'> => new Promise(resolve => {
    let done = false
    let unEvents = () => {}
    let unVoice = () => {}
    const finish = (value: boolean | 'no-tool' | 'no-audio'): void => {
      if (done) return
      done = true
      unEvents(); unVoice(); signal.removeEventListener('abort', abort)
      resolve(value)
    }
    const abort = (): void => { finish(resultAt === undefined ? 'no-tool' : 'no-audio') }
    const scan = (): void => {
      const snapshot = voice.getSnapshot()
      if (snapshot.phase === 'listening' || snapshot.phase === 'speaking') seenLive = true
      if (seenLive && (snapshot.phase === 'standby' || snapshot.phase === 'idle' || snapshot.phase === 'error')) { abort(); return }
      if (contains(snapshot.transcript)) heardRequest = true
      for (const entry of events.getSnapshot().entries) {
        const event = entry.event
        if (entry.type !== 'event' || event === undefined || event.seq <= seq) continue
        seq = event.seq
        const data = event.data
        if (typeof data !== 'object' || data === null) continue
        if (event.type === 'turn/start' && 'turn' in data && typeof data.turn === 'number') turn = data.turn
        if (event.type === 'user/message' && contains(data) && turn !== undefined) matchedTurn = turn
        if (event.type === 'tool/call' && 'turn' in data && matchedTurn !== undefined && data.turn === matchedTurn && 'callId' in data && typeof data.callId === 'string' && 'arguments' in data && contains(data.arguments)) callId = data.callId
        if (event.type === 'tool/result' && 'turn' in data && matchedTurn !== undefined && data.turn === matchedTurn && 'message' in data && typeof data.message === 'object' && data.message !== null
          && 'toolCallId' in data.message && data.message.toolCallId === callId && callId !== undefined
          && (!('isError' in data.message) || data.message.isError !== true) && contains(data.message)) resultAt ??= Date.now()
      }
      if (resultAt !== undefined) {
        if (snapshot.phase === 'speaking') playedAfterResult = true
        else if (playedAfterResult && snapshot.phase === 'listening') playbackEnded = true
        if (snapshot.replyChangedAt >= resultAt && contains(snapshot.lastReply)) captionAfterResult = true
      }
      if (heardRequest && resultAt !== undefined && playbackEnded && captionAfterResult) finish(true)
    }
    unEvents = events.subscribe(scan)
    unVoice = voice.subscribe(scan)
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
    else scan()
  })
}

/**
 * The host side of the wake channel.
 *
 * The socket mount stays thin; the decisions live here so they can be tested without a
 * connection. Three rules are enforced, and each of them is a bug if it is missing:
 *
 * - **Audio before a park is refused.** Frames and the park announcement can be
 *   reordered by the network, and feeding a spotter that no cycle owns would detect
 *   phrases nobody asked for.
 * - **Detections are stamped with the client's token.** The token travelled up in the
 *   park frame, so the client's own gate recognises the detection. Inventing a token here
 *   would satisfy neither side.
 * - **A failure closes the cycle**, so nothing after it can resume.
 */
import { parseWakeUpFrame } from '@voicemesh/composer/wake'
import type { WakeDownFrame } from '@voicemesh/composer/wake'

/** The spotter the channel drives. */
export interface WakeChannelSpotter {
  feed(pcm16: Uint8Array): void
  onDetection(handler: (detection: { keyword: string; startTime: number }) => void): () => void
  onFailure(handler: (error: Error) => void): () => void
  close(): Promise<void>
}

/** The host side of one channel. */
export interface WakeChannelHandler {
  /** Accept a frame from the client. Unrecognised frames are ignored. */
  receive(raw: unknown): void
  /** Send queued frames as soon as a worker detects a phrase or fails. */
  onPending(handler: () => void): () => void
  /** Take the frames waiting to be sent, clearing the queue. */
  drain(): WakeDownFrame[]
  /** Whether a park cycle is open. */
  readonly parked: boolean
  /** Close the spotter. */
  close(): Promise<void>
}

/**
 * Route one inbound socket message into the handler.
 *
 * The socket's own text/binary distinction carries the frame kind, so audio needs no
 * encoding and control frames stay readable. A text frame that is not valid JSON is
 * ignored rather than allowed to throw into the socket's message handler.
 *
 * @param handler - the channel handler.
 * @param message - the raw binary payload, when the socket delivered one.
 * @param text - the text payload, when the socket delivered one.
 */
export function receiveWakeMessage(
  handler: WakeChannelHandler,
  message: Uint8Array | undefined,
  text: string | undefined,
): void {
  if (message !== undefined) {
    handler.receive({ type: 'audio', pcm: message })
    return
  }
  if (text === undefined) return
  let parsed: unknown
  try { parsed = JSON.parse(text) } catch { return }
  handler.receive(parsed)
}

/**
 * Take the frames waiting to be sent, as socket messages.
 *
 * Only control frames travel down — detections and failures — so every outbound message
 * is text. Audio only ever goes up.
 *
 * @param handler - the channel handler.
 * @returns the text messages to send.
 */
export function drainWakeMessages(handler: WakeChannelHandler): string[] {
  return handler.drain().map(frame => JSON.stringify(frame))
}

/** The socket surface the channel needs, so the mount stays a few lines. */
export interface WakeSocketConnection {
  /** Register a message or close handler. */
  on(event: 'message', handler: (data: unknown, isBinary: boolean) => void): void
  on(event: 'close', handler: () => void): void
  /** Send one text message. */
  send(data: string): void
  /** Close the socket. */
  close(): void
}

/**
 * Attach a channel handler to a socket.
 *
 * The socket's own text/binary distinction is the only thing that identifies a frame kind,
 * so a binary message is audio and a text message is a control frame. A send failure is
 * swallowed: the socket may already be closing, and a detection that cannot be delivered
 * must not throw into the socket's event loop. Closing the socket closes the spotter, so a
 * dropped client cannot leave a worker running.
 *
 * @param handler - the channel handler.
 * @param socket - the connected socket.
 */
export function attachWakeSocket(handler: WakeChannelHandler, socket: WakeSocketConnection): void {
  let closed = false
  const flush = (): void => {
    for (const outbound of drainWakeMessages(handler)) {
      try { socket.send(outbound) } catch { /* close cleans up a dropped client */ }
    }
  }
  const unsubscribe = handler.onPending(flush)
  socket.on('message', (data, isBinary) => {
    const message = isBinary && data instanceof Uint8Array ? data : undefined
    // `ws` delivers Node text frames as Buffer even though `isBinary` is false.
    const text = !isBinary
      ? typeof data === 'string' ? data : data instanceof Uint8Array ? new TextDecoder().decode(data) : undefined
      : undefined
    receiveWakeMessage(handler, message, text)
    flush()
  })
  socket.on('close', () => {
    if (closed) return
    closed = true
    unsubscribe()
    void handler.close()
  })
}

/**
 * Build the host channel handler.
 * @param spotter - the open spotter this channel drives.
 * @returns the handler the socket mount drives.
 */
export function createWakeChannelHandler(spotter: WakeChannelSpotter): WakeChannelHandler {
  const outbox: WakeDownFrame[] = []
  const pending = new Set<() => void>()
  const notify = (): void => { for (const handler of pending) handler() }
  let token: string | undefined

  spotter.onDetection(detection => {
    // A detection with no open cycle belongs to nobody.
    if (token === undefined) return
    outbox.push({ type: 'detection', token, keyword: detection.keyword })
    notify()
  })
  spotter.onFailure(error => {
    token = undefined
    outbox.push({ type: 'failure', message: error.message })
    notify()
  })

  return {
    get parked(): boolean { return token !== undefined },
    onPending(handler) { pending.add(handler); return () => { pending.delete(handler) } },
    receive(raw: unknown): void {
      const frame = parseWakeUpFrame(raw)
      if (frame === null) return
      if (frame.type === 'park') { token = frame.token; return }
      if (token === undefined) return
      spotter.feed(frame.pcm)
    },
    drain(): WakeDownFrame[] {
      return outbox.splice(0)
    },
    close(): Promise<void> {
      token = undefined
      pending.clear()
      return spotter.close()
    },
  }
}

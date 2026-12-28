/** Track browser playback against an assistant transcript that the provider may correct. */

/** The current transcript and the longest version superseded by a correction. */
export interface StsCaptionProgress {
  transcript: string
  length: number
  final: boolean
  correctionMaxLength?: number
}

/** Replace a provisional transcript while retaining the length the browser may have seen. */
export function reviseStsCaption(caption: StsCaptionProgress, transcript: string): void {
  if (transcript !== caption.transcript && !transcript.startsWith(caption.transcript)) {
    caption.correctionMaxLength = Math.max(caption.correctionMaxLength ?? 0, caption.transcript.length)
  }
  caption.transcript = transcript
}

/** Accept a playback report, clamping only lengths from a superseded transcript. */
export function advanceStsCaption(caption: StsCaptionProgress, reportedLength: number, final: boolean): string | undefined {
  const corrected = caption.correctionMaxLength !== undefined && reportedLength <= caption.correctionMaxLength
  const length = corrected ? Math.min(reportedLength, caption.transcript.length) : reportedLength
  if (length > caption.transcript.length || (length < caption.length && !corrected)) return undefined
  caption.length = length
  caption.final = final
  return caption.transcript.slice(0, length)
}

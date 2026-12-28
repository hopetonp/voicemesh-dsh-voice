/** Track whether a provider response is active before announcing a coding result. */
export class StsResponseActivity {
  private current = false

  /** Whether a provider response is still in progress. */
  get active(): boolean { return this.current }

  /** A user turn or provider output has started. */
  begin(): void { this.current = true }

  /** The provider completed or cancelled its response. */
  finish(): void { this.current = false }

  /** A Duplex function result is input, not speech; recheck completed coding work. */
  automaticResultSent(duplex: boolean): boolean {
    if (duplex) return true
    this.begin()
    return false
  }

  /** Duplex transcript completion does not start a new provider response. */
  speechStopped(duplex: boolean): boolean {
    if (duplex) return true
    this.begin()
    return false
  }
}

/** Wait for Live transcript cleanup after cancellation without skipping later resource teardown. */
export async function closeLiveAfterAbort(close: () => Promise<void>, signal: AbortSignal): Promise<void> {
  try {
    await close()
  } catch (error) {
    if (!signal.aborted || error !== signal.reason) console.warn('Voice transcript cleanup failed')
  }
}

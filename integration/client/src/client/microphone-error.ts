import type { VoiceKey } from './locales.ts'

const MICROPHONE_ERRORS: Readonly<Record<string, VoiceKey>> = {
  NotFoundError: 'mic.notFound',
  NotAllowedError: 'mic.notAllowed',
  NotReadableError: 'mic.notReadable',
  OverconstrainedError: 'mic.overconstrained',
}

/** Return the localized message for a browser microphone acquisition failure. */
export function microphoneErrorText(t: (key: VoiceKey) => string, error: unknown): string | null {
  const name = error instanceof Error ? error.name : typeof error === 'string' ? /^([A-Za-z]+Error):/.exec(error)?.[1] : undefined
  const key = name === undefined ? undefined : MICROPHONE_ERRORS[name]
  return key === undefined ? null : t(key)
}

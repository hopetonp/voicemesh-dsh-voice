/** Resolve the host runtime's Session writer for ignorable voice transcript records. */
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import * as sessionPackage from '@deepseek-ai/dsh-session'
import type { Session } from '@deepseek-ai/dsh-session'
import type { VoiceTranscript } from './voice-session-events.ts'

type Writer = (session: Session, type: 'plugin:voicemesh/transcript', data: VoiceTranscript) => void

import { selectPluginRecordWriter } from './select-plugin-record-writer.ts'

async function runtimeWriter(): Promise<Writer | undefined> {
  const entry = process.argv[1]
  if (entry === undefined) return undefined
  let path: string
  try { path = createRequire(entry).resolve('@deepseek-ai/dsh-session-store') }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'MODULE_NOT_FOUND') return undefined
    throw error
  }
  const module: { appendPluginRecord?: Writer } = await import(pathToFileURL(path).href)
  if (module.appendPluginRecord === undefined) throw new Error('Harness Session store has no plugin record writer')
  return module.appendPluginRecord
}

/** Writer from the same Session implementation used by the running host. */
const legacy = 'appendPluginRecord' in sessionPackage && typeof sessionPackage.appendPluginRecord === 'function'
  ? sessionPackage.appendPluginRecord as Writer : undefined
export const appendPluginRecord = await selectPluginRecordWriter(runtimeWriter, legacy)

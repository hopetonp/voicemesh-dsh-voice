declare const __VOICEMESH_PACKAGE_VERSION__: string

/** Spoken identity for the active realtime speech provider and voice.
 * @param provider - active realtime provider.
 * @param voice - selected provider voice ID.
 * @param version - packaged VoiceMesh version.
 * @returns the requested spoken identity.
 */
export function realtimeIdentity(provider: 'xai' | 'gemini' | 'gemini-live-duplex' | 'openai' | 'openai-live', voice: string, version = typeof __VOICEMESH_PACKAGE_VERSION__ === 'string' ? __VOICEMESH_PACKAGE_VERSION__ : 'development'): string {
  const providerName = { xai: 'xAI Grok', gemini: 'Gemini Live', 'gemini-live-duplex': 'Gemini Live Duplex', openai: 'OpenAI Realtime', 'openai-live': 'GPT Live' }[provider]
  const voiceName = voice.replace(/(^|[ _-])\p{L}/gu, letter => letter.toUpperCase()).replace(/[_-]/g, ' ')
  return `Voicemesh by Hopeton, running ${version} with ${providerName} and ${voiceName}`
}

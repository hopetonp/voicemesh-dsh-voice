declare const __VOICEMESH_PACKAGE_VERSION__: string

/** Spoken identity for the selected pipeline synthesis voice.
 * @param provider - selected synthesis provider's display name.
 * @param voice - selected voice's display name.
 * @param version - packaged VoiceMesh version.
 * @returns the requested spoken identity.
 */
export function pipelineIdentity(provider: string, voice: string, version = typeof __VOICEMESH_PACKAGE_VERSION__ === 'string' ? __VOICEMESH_PACKAGE_VERSION__ : 'development'): string {
  return `Voicemesh by Hopeton, running ${version} with ${provider} and ${voice}`
}

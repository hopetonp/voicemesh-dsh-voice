/** Authenticate a voice upgrade on current and legacy Harness webservers. */
export function voiceUpgradeRejection(peer: { principal: { kind: string } } | undefined,
  legacy: (() => 401 | 403 | undefined) | undefined): 401 | 403 | undefined {
  if (peer !== undefined) return peer.principal.kind === 'owner' ? undefined : 403
  return legacy === undefined ? 403 : legacy()
}

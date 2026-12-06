const DEFAULT_DEEPSEEK_API_KEY_REF = 'DEEPSEEK_API_KEY'

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Select the active Harness DeepSeek credential reference.
 * @param setting - resolved llm-deepseek settings value.
 * @returns configured apiKeyEnv reference, or Harness's default reference.
 */
export function deepseekApiKeyRefFromConfig(setting: unknown): string {
  return record(setting) && typeof setting.apiKeyEnv === 'string' && setting.apiKeyEnv.trim() !== ''
    ? setting.apiKeyEnv : DEFAULT_DEEPSEEK_API_KEY_REF
}

/** Resolve the dedicated TTS key first, then the active Harness key reference.
 * @param resolve - host credential lookup by reference.
 * @param overrideRef - dedicated voice-specific key reference.
 * @param harnessRef - reference selected by llm-deepseek.apiKeyEnv, or a deferred resolver.
 * @returns usable key or null.
 */
export async function resolveDeepseekTtsKey(
  resolve: (ref: string) => Promise<string | undefined>, overrideRef: string, harnessRef: string | (() => string),
): Promise<string | null> {
  const override = await resolve(overrideRef)
  if (override !== undefined) return override
  const fallbackRef = typeof harnessRef === 'function' ? harnessRef() : harnessRef
  return (await resolve(fallbackRef)) ?? null
}

/** Resolve safe status bits for the TTS editor without returning a secret.
 * @param overrideConfigured - whether the dedicated TTS reference is configured.
 * @param harnessConfigured - whether the active Harness API-key reference is configured.
 * @returns effective availability and dedicated-override status.
 */
export function deepseekTtsCredentialStatus(overrideConfigured: boolean, harnessConfigured: boolean): { configured: boolean; overrideConfigured: boolean } {
  return { configured: overrideConfigured || harnessConfigured, overrideConfigured }
}

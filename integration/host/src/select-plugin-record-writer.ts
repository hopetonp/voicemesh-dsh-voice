/** Select the Session writer owned by the running host, with a legacy fallback. */
export async function selectPluginRecordWriter<Writer>(resolveStore: () => Promise<Writer | undefined>, legacy: Writer | undefined): Promise<Writer> {
  const current = await resolveStore()
  if (current !== undefined) return current
  if (legacy !== undefined) return legacy
  throw new Error('Harness does not provide a compatible plugin record writer')
}

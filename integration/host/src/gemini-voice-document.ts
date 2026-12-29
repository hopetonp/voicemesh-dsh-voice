/** Extract the published Gemini prebuilt voice names and descriptions. */
export function geminiDocumentVoices(body: string): { id: string, description: string }[] {
  const markdown = /^### Prebuilt voices \{#prebuilt-voices\}\s*([\s\S]*?)(?=^#{1,3} |$(?![\s\S]))/m.exec(body)?.[1]
  if (markdown !== undefined) {
    const table = /<table>([\s\S]*?)<\/table>/.exec(markdown)?.[1] ?? ''
    return [...table.matchAll(/\*\*([A-Za-z][A-Za-z0-9_-]*)\*\*\s*--\s*\*([^*\n]+)\*/g)]
      .map(match => ({ id: match[1] ?? '', description: match[2] ?? '' }))
  }
  const table = /<h2\b[^>]*id="voices"[^>]*>[\s\S]*?<table>([\s\S]*?)<\/table>/.exec(body)?.[1] ?? ''
  return [...table.matchAll(/<td>\s*<b>([A-Za-z][A-Za-z0-9_-]*)<\/b>\s*--\s*<em>([^<>]+)<\/em>\s*<\/td>/g)]
    .map(match => ({ id: match[1] ?? '', description: match[2] ?? '' }))
}

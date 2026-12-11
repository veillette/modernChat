/** A fake OpenRouter SSE body, sent in chunks of `bytes` bytes (cut anywhere, even mid-character). */
export function sse(body: string, bytes = 1 << 20): ReadableStream<Uint8Array> {
  const all = new TextEncoder().encode(body);
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < all.length; i += bytes) controller.enqueue(all.slice(i, i + bytes));
      controller.close();
    },
  });
}

/** SSE lines for a reply streamed as these content pieces, plus an optional usage chunk. */
export function events(pieces: string[], usage?: object): string {
  const lines = [': OPENROUTER PROCESSING', ''];
  for (const p of pieces) lines.push(`data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}`, '');
  lines.push(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], ...(usage ? { usage } : {}) })}`, '');
  lines.push('data: [DONE]', '');
  return lines.join('\n');
}

/** Split a string into chunks of n characters. */
export const every = (s: string, n: number) => s.match(new RegExp(`[\\s\\S]{1,${n}}`, 'g')) ?? [];

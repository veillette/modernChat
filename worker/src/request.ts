import { verify } from './signing';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  problemId: string;
  messages: ChatMessage[];
  /** The client wants the signature trailer at the end of the reply (see stream.ts). */
  wantsTrailer: boolean;
  /** Assistant turns dropped for a missing or wrong signature. */
  dropped: number;
}

export const MAX_MESSAGES = 20;
export const MAX_CHARS = 4000; // per message
export const MAX_TOTAL_CHARS = 16000; // whole history: bounds the input tokens of one request
const MAX_SIG = 100;

/**
 * Check a /chat body. Returns an error message for a bad request. Assistant turns are kept only
 * with a valid signature (all are dropped when `key` is null); forged ones are dropped rather
 * than rejected, so conversations saved before signing still work, minus the tutor's side.
 */
export async function parseBody(body: unknown, key: CryptoKey | null): Promise<ChatRequest | string> {
  if (!body || typeof body !== 'object') return 'Body must be an object';
  const b = body as Record<string, unknown>;
  if (typeof b.code !== 'string') return 'Missing access code';
  if (typeof b.problemId !== 'string') return 'Missing problemId';
  if (!Array.isArray(b.messages) || b.messages.length === 0) return 'Missing messages';
  const problemId = b.problemId;

  const messages: ChatMessage[] = [];
  let dropped = 0;
  for (const m of b.messages.slice(-MAX_MESSAGES)) {
    if (!m || typeof m !== 'object') return 'Bad message';
    const { role, content, sig } = m as Record<string, unknown>;
    // Only user and assistant turns are accepted, so the client can never inject a system prompt.
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return 'Bad message';
    if (role === 'assistant') {
      // Verify before truncating: the signature covers the whole reply.
      const ok = key && typeof sig === 'string' && sig.length <= MAX_SIG && (await verify(key, problemId, content, sig));
      if (!ok) {
        dropped++;
        continue;
      }
    }
    messages.push({ role, content: content.slice(0, MAX_CHARS) });
  }
  // Keep the most recent messages that fit in the total budget.
  let total = 0;
  let first = messages.length;
  while (first > 0 && total + messages[first - 1].content.length <= MAX_TOTAL_CHARS) {
    total += messages[--first].content.length;
  }
  messages.splice(0, first);
  if (messages.length === 0) return 'Message too long';
  if (messages[messages.length - 1].role !== 'user') return 'Last message must be from the student';
  return { problemId, messages, wantsTrailer: b.trailer === true, dropped };
}

export interface FeedbackRequest {
  problemId: string;
  rating: 'up' | 'down';
}

/** Longest tutor reply /feedback will check a signature on (MAX_TOKENS 1500 is well under it). */
export const MAX_REPLY_CHARS = 20000;

/**
 * Check a /feedback body: a thumbs up or down on one of the tutor's replies. The reply must carry
 * a valid signature, so ratings count only real replies to that problem. The text is checked, not kept.
 */
export async function parseFeedback(body: unknown, key: CryptoKey | null): Promise<FeedbackRequest | string> {
  if (!body || typeof body !== 'object') return 'Body must be an object';
  const { problemId, rating, content, sig } = body as Record<string, unknown>;
  if (typeof problemId !== 'string') return 'Missing problemId';
  if (rating !== 'up' && rating !== 'down') return 'Rating must be "up" or "down"';
  if (typeof content !== 'string' || content.length > MAX_REPLY_CHARS) return 'Bad reply';
  const ok = key && typeof sig === 'string' && sig.length <= MAX_SIG && (await verify(key, problemId, content, sig));
  if (!ok) return 'Not a tutor reply';
  return { problemId, rating };
}

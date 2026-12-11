import { BLOCKED_REPLY } from '../../shared/answers';
import { WORKER_URL } from './config';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  /** The Worker's signature on a tutor reply. Unsigned tutor turns are ignored by the Worker. */
  sig?: string;
  /** The student's thumbs up or down on a tutor reply, kept so they rate each reply once. */
  rating?: 'up' | 'down';
}

/** Separates the reply text from the Worker's trailer, `{ sig?, blocked }`. */
const RS = '\u001e';

export class ChatError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const STORAGE_PREFIX = 'modernChat:conversation:';

export function loadConversation(problemId: string): Message[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + problemId);
    return raw ? (JSON.parse(raw) as Message[]) : [];
  } catch {
    return [];
  }
}

export function saveConversation(problemId: string, messages: Message[]): void {
  localStorage.setItem(STORAGE_PREFIX + problemId, JSON.stringify(messages));
}

export function clearConversation(problemId: string): void {
  localStorage.removeItem(STORAGE_PREFIX + problemId);
}

/**
 * Send the conversation to the Worker and call onDelta with each piece of the reply.
 * Returns the reply to keep: if the Worker's answer filter blocked it, that is the
 * standard blocked reply, not the partial text already shown.
 */
export async function streamReply(
  code: string,
  problemId: string,
  messages: Message[],
  onDelta: (text: string) => void,
  signal?: AbortSignal,
): Promise<Message> {
  const res = await fetch(`${WORKER_URL}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code,
      problemId,
      messages: messages.map(({ role, content, sig }) => ({ role, content, sig })),
      trailer: true,
    }),
    signal,
  });

  if (!res.ok || !res.body) throw await errorFrom(res);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = '';
  let trailer: string | null = null; // everything after RS, once it arrives
  for (;;) {
    const { done, value } = await reader.read();
    const text = done ? decoder.decode() : decoder.decode(value, { stream: true });
    if (trailer !== null) {
      trailer += text;
    } else if (text) {
      const cut = text.indexOf(RS);
      const visible = cut < 0 ? text : text.slice(0, cut);
      if (cut >= 0) trailer = text.slice(cut + 1);
      if (visible) {
        full += visible;
        onDelta(visible);
      }
    }
    if (done) break;
  }

  let meta: { sig?: string; blocked?: boolean } = {};
  try {
    if (trailer) meta = JSON.parse(trailer);
  } catch {
    /* no usable trailer: keep the reply unsigned */
  }
  return { role: 'assistant', content: meta.blocked ? BLOCKED_REPLY : full, sig: meta.sig };
}

/** The Worker's error message for a failed request. */
async function errorFrom(res: Response): Promise<ChatError> {
  let msg = `Request failed (${res.status})`;
  try {
    const data = (await res.json()) as { error?: string };
    if (data.error) msg = data.error;
  } catch {
    /* not JSON */
  }
  return new ChatError(msg, res.status);
}

/** Send a thumbs up or down on a signed tutor reply. Only the counts are kept, per problem and day. */
export async function sendFeedback(code: string, problemId: string, reply: Message, rating: 'up' | 'down'): Promise<void> {
  const res = await fetch(`${WORKER_URL}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, problemId, rating, content: reply.content, sig: reply.sig }),
  });
  if (!res.ok) throw await errorFrom(res);
}

/** Check an access code without spending any tokens. */
export async function checkCode(code: string): Promise<boolean> {
  const res = await fetch(`${WORKER_URL}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  return res.ok;
}

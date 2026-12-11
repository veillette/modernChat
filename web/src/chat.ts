import { WORKER_URL } from './config';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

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

/** Send the conversation to the Worker and call onDelta with each piece of the reply. */
export async function streamReply(
  code: string,
  problemId: string,
  messages: Message[],
  onDelta: (text: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch(`${WORKER_URL}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, problemId, messages }),
    signal,
  });

  if (!res.ok || !res.body) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) msg = data.error;
    } catch {
      /* not JSON */
    }
    throw new ChatError(msg, res.status);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    if (text) {
      full += text;
      onDelta(text);
    }
  }
  return full;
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

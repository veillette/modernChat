import { findProblem } from '../../shared/assignment';
import { buildSystemPrompt } from './prompt';
import { SOLUTIONS } from './solutions';
import type { Limiter } from './limiter';

export { Limiter } from './limiter';

export interface Env {
  OPENROUTER_API_KEY: string;
  ACCESS_CODE: string;
  MODEL: string;
  ALLOWED_ORIGINS: string; // comma-separated
  MAX_TOKENS?: string;
  OPENROUTER_URL?: string; // override only for local testing
  LIMITER: DurableObjectNamespace<Limiter>;
  /** Chat messages per IP per minute. A classroom behind one NAT shares an IP. */
  IP_PER_MINUTE?: string;
  /** Chat messages per day across all students: the hard cost ceiling. */
  DAILY_CAP?: string;
  /** Wrong access codes allowed per IP per 15 minutes before that IP is locked out. */
  MAX_BAD_CODES?: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const MAX_MESSAGES = 20;
const MAX_CHARS = 4000; // per message
const MAX_TOTAL_CHARS = 16000; // whole history: bounds the input tokens of one request
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
    const cors = corsHeaders(allowed.includes(origin) ? origin : null);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: allowed.includes(origin) ? 204 : 403, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health') return json({ ok: true }, 200, cors);
    if ((url.pathname !== '/chat' && url.pathname !== '/verify') || request.method !== 'POST') {
      return json({ error: 'Not found' }, 404, cors);
    }
    if (!allowed.includes(origin)) return json({ error: 'Origin not allowed' }, 403, cors);

    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const limiter = (name: string) => env.LIMITER.get(env.LIMITER.idFromName(name));
    const maxBad = Number(env.MAX_BAD_CODES ?? 20);
    const badCodes = limiter(`bad:${ip}`);

    // Lock out an IP that keeps guessing codes, on both routes.
    if (await badCodes.isBlocked(maxBad, 15 * MINUTE)) {
      return json({ error: 'Too many wrong access codes. Try again in 15 minutes.' }, 429, cors);
    }
    const codeOk = (code: unknown) =>
      typeof code === 'string' && !!env.ACCESS_CODE && timingSafeEqual(code, env.ACCESS_CODE);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Invalid JSON' }, 400, cors);
    }
    const code = (body as { code?: unknown } | null)?.code;
    if (!codeOk(code)) {
      await badCodes.hit(maxBad, 15 * MINUTE);
      return json(url.pathname === '/verify' ? { ok: false } : { error: 'Wrong access code' }, 401, cors);
    }
    if (url.pathname === '/verify') return json({ ok: true }, 200, cors);

    const parsed = parseBody(body);
    if (typeof parsed === 'string') return json({ error: parsed }, 400, cors);

    if (!(await limiter(`ip:${ip}`).hit(Number(env.IP_PER_MINUTE ?? 60), MINUTE))) {
      return json({ error: 'Too many messages from this network. Wait a minute and try again.' }, 429, cors);
    }
    if (!(await limiter('global').hit(Number(env.DAILY_CAP ?? 3000), DAY))) {
      return json({ error: 'The tutor has reached its daily limit. Try again tomorrow.' }, 429, cors);
    }

    const found = findProblem(parsed.problemId);
    if (!found) return json({ error: 'Unknown problem' }, 400, cors);

    const upstream = await fetch(env.OPENROUTER_URL || OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'X-Title': 'modernChat physics tutor',
      },
      body: JSON.stringify({
        model: env.MODEL,
        stream: true,
        max_tokens: Number(env.MAX_TOKENS ?? 1500),
        temperature: 0.4,
        messages: [
          { role: 'system', content: buildSystemPrompt(found.assignment, found.problem, SOLUTIONS[found.problem.id]) },
          ...parsed.messages,
        ],
      }),
    });

    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text().catch(() => '');
      console.error('OpenRouter error', upstream.status, detail.slice(0, 500));
      return json({ error: 'The tutor is unavailable right now. Try again shortly.' }, 502, cors);
    }

    return new Response(sseToText(upstream.body), {
      headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  },
};

function parseBody(body: unknown): { code: string; problemId: string; messages: ChatMessage[] } | string {
  if (!body || typeof body !== 'object') return 'Body must be an object';
  const b = body as Record<string, unknown>;
  if (typeof b.code !== 'string') return 'Missing access code';
  if (typeof b.problemId !== 'string') return 'Missing problemId';
  if (!Array.isArray(b.messages) || b.messages.length === 0) return 'Missing messages';

  const messages: ChatMessage[] = [];
  for (const m of b.messages.slice(-MAX_MESSAGES)) {
    if (!m || typeof m !== 'object') return 'Bad message';
    const { role, content } = m as Record<string, unknown>;
    // Only user and assistant turns are accepted, so the client can never inject a system prompt.
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return 'Bad message';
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
  return { code: b.code, problemId: b.problemId, messages };
}

/** Turn OpenRouter's SSE stream into a plain stream of reply text. */
function sseToText(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const text = deltaFromLine(line);
          if (text) controller.enqueue(encoder.encode(text));
        }
      },
      flush(controller) {
        const text = deltaFromLine(buffer);
        if (text) controller.enqueue(encoder.encode(text));
      },
    }),
  );
}

function deltaFromLine(line: string): string {
  const trimmed = line.trim();
  // Comment lines (": OPENROUTER PROCESSING") and blank lines carry no content.
  if (!trimmed.startsWith('data:')) return '';
  const data = trimmed.slice(5).trim();
  if (data === '[DONE]') return '';
  try {
    const event = JSON.parse(data);
    // Reasoning tokens (delta.reasoning) are deliberately dropped: they may contain the answer.
    return event.choices?.[0]?.delta?.content ?? '';
  } catch {
    return '';
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

function corsHeaders(origin: string | null): Record<string, string> {
  const h: Record<string, string> = { Vary: 'Origin' };
  if (origin) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}

function json(data: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

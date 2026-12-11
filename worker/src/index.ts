import { findProblem } from '../../shared/assignment';
import { buildSystemPrompt } from './prompt';
import { SOLUTIONS } from './solutions';

interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  OPENROUTER_API_KEY: string;
  ACCESS_CODE: string;
  MODEL: string;
  ALLOWED_ORIGINS: string; // comma-separated
  MAX_TOKENS?: string;
  OPENROUTER_URL?: string; // override only for local testing
  RATE_LIMITER?: RateLimiter;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const MAX_MESSAGES = 20;
const MAX_CHARS = 4000;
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

    // Rate limit both routes, so the access code can't be brute-forced either.
    if (env.RATE_LIMITER) {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) return json({ error: 'Too many requests. Wait a minute and try again.' }, 429, cors);
    }

    if (url.pathname === '/verify') {
      const { code } = (await request.json().catch(() => ({}))) as { code?: unknown };
      const ok = typeof code === 'string' && !!env.ACCESS_CODE && timingSafeEqual(code, env.ACCESS_CODE);
      return json({ ok }, ok ? 200 : 401, cors);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Invalid JSON' }, 400, cors);
    }
    const parsed = parseBody(body);
    if (typeof parsed === 'string') return json({ error: parsed }, 400, cors);

    if (!env.ACCESS_CODE || !timingSafeEqual(parsed.code, env.ACCESS_CODE)) {
      return json({ error: 'Wrong access code' }, 401, cors);
    }

    const problem = findProblem(parsed.problemId);
    if (!problem) return json({ error: 'Unknown problem' }, 400, cors);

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
          { role: 'system', content: buildSystemPrompt(problem, SOLUTIONS[problem.id]) },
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

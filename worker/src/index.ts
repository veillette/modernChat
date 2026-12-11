import { answerValues, numbers } from '../../shared/answers';
import { findProblem } from '../../shared/assignment';
import type { Limiter } from './limiter';
import { buildSystemPrompt } from './prompt';
import { parseBody, parseFeedback } from './request';
import { sign, signingKey } from './signing';
import { SOLUTIONS } from './solutions';
import type { Counts, Stats } from './stats';
import { replyStream } from './stream';

export { Limiter } from './limiter';
export { Stats } from './stats';

export interface Env {
  OPENROUTER_API_KEY: string;
  ACCESS_CODE: string;
  /** HMAC key for the tutor's replies (signing.ts). Without it the tutor forgets its own past turns. */
  SIGNING_KEY?: string;
  /** Bearer token for GET /stats. Without it /stats is off. */
  STATS_KEY?: string;
  MODEL: string;
  ALLOWED_ORIGINS: string; // comma-separated
  MAX_TOKENS?: string;
  /** OpenRouter reasoning effort ("none", "minimal", "low", "medium", "high"), or "" for the model's default. */
  REASONING_EFFORT?: string;
  /** "off" turns off the answer filter (stream.ts). */
  ANSWER_FILTER?: string;
  OPENROUTER_URL?: string; // override only for local testing
  LIMITER: DurableObjectNamespace<Limiter>;
  STATS: DurableObjectNamespace<Stats>;
  /** Chat messages per IP per minute. A classroom behind one NAT shares an IP. */
  IP_PER_MINUTE?: string;
  /** Chat messages per day across all students: the hard cost ceiling. */
  DAILY_CAP?: string;
  /** Wrong access codes allowed per IP per 15 minutes before that IP is locked out. */
  MAX_BAD_CODES?: string;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const origin = request.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
    const cors = corsHeaders(allowed.includes(origin) ? origin : null);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: allowed.includes(origin) ? 204 : 403, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health') return json({ ok: true }, 200, cors);
    if (url.pathname === '/stats' && request.method === 'GET') return statsReport(request, url, env);
    if (!['/chat', '/verify', '/feedback'].includes(url.pathname) || request.method !== 'POST') {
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

    const key = await signingKey(env.SIGNING_KEY);
    if (!key) console.error('SIGNING_KEY is not set: dropping every assistant turn');
    const stats = env.STATS.get(env.STATS.idFromName('global'));
    const day = new Date().toISOString().slice(0, 10);

    if (url.pathname === '/feedback') {
      const fb = await parseFeedback(body, key);
      if (typeof fb === 'string') return json({ error: fb }, 400, cors);
      if (!findProblem(fb.problemId)) return json({ error: 'Unknown problem' }, 400, cors);
      if (!(await limiter(`fb:${ip}`).hit(Number(env.IP_PER_MINUTE ?? 60), MINUTE))) {
        return json({ error: 'Too many ratings from this network. Wait a minute and try again.' }, 429, cors);
      }
      await stats.record(day, fb.problemId, fb.rating === 'up' ? { up: 1 } : { down: 1 });
      return json({ ok: true }, 200, cors);
    }

    const parsed = await parseBody(body, key);
    if (typeof parsed === 'string') return json({ error: parsed }, 400, cors);

    if (!(await limiter(`ip:${ip}`).hit(Number(env.IP_PER_MINUTE ?? 60), MINUTE))) {
      return json({ error: 'Too many messages from this network. Wait a minute and try again.' }, 429, cors);
    }
    const global = limiter('global');
    if (!(await global.hit(Number(env.DAILY_CAP ?? 3000), DAY))) {
      // The day runs from the first message after the last reset, not from midnight.
      const wait = await global.resetsIn(DAY);
      const hours = Math.max(1, Math.ceil(wait / (60 * MINUTE)));
      return json(
        { error: `The tutor has reached its daily limit. Try again in about ${hours} hour${hours === 1 ? '' : 's'}.` },
        429,
        { ...cors, 'Retry-After': String(Math.ceil(wait / 1000)) },
      );
    }

    const found = findProblem(parsed.problemId);
    if (!found) return json({ error: 'Unknown problem' }, 400, cors);
    const { assignment, problem } = found;
    const solution = SOLUTIONS[problem.id];

    const record = (add: Partial<Counts>) =>
      ctx.waitUntil(stats.record(day, problem.id, { messages: 1, dropped: parsed.dropped, ...add }).catch(console.error));

    const effort = env.REASONING_EFFORT ?? 'low';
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
        // Reasoning shares the max_tokens budget and is billed even when hidden. Never send it to us.
        reasoning: effort ? { effort, exclude: true } : { exclude: true },
        usage: { include: true }, // token counts in the last chunk, for /stats
        max_tokens: Number(env.MAX_TOKENS ?? 1500),
        temperature: 0.4,
        messages: [{ role: 'system', content: buildSystemPrompt(assignment, problem, solution) }, ...parsed.messages],
      }),
    });

    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text().catch(() => '');
      console.error('OpenRouter error', upstream.status, detail.slice(0, 500));
      record({ errors: 1 });
      return json({ error: 'The tutor is unavailable right now. Try again shortly.' }, 502, cors);
    }

    const filterOn = env.ANSWER_FILTER !== 'off' && !!solution;
    const reply = replyStream(upstream.body, {
      answers: filterOn ? answerValues(solution, problem.statement + assignment.constants) : [],
      exempt: studentNumbers(parsed.messages),
      trailer: parsed.wantsTrailer
        ? async (r) => JSON.stringify({ sig: key ? await sign(key, problem.id, r.text) : undefined, blocked: r.blocked })
        : undefined,
      onDone: (r) => {
        if (r.blocked) console.log('answer filter blocked a reply', problem.id);
        const stopped = r.finishReason === 'cancelled';
        record({
          blocked: r.blocked ? 1 : 0,
          empty: !r.blocked && !stopped && !r.text.trim() ? 1 : 0,
          stopped: stopped ? 1 : 0,
          errors: r.finishReason === 'error' ? 1 : 0,
          promptTokens: r.usage?.promptTokens ?? 0,
          completionTokens: r.usage?.completionTokens ?? 0,
          reasoningTokens: r.usage?.reasoningTokens ?? 0,
        });
      },
    });

    return new Response(reply, {
      headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  },
};

/**
 * Numbers the student wrote, which the tutor may repeat when confirming a result. Capped, so a
 * pasted list of thousands of numbers can't exempt every possible answer: newest messages first,
 * skipping any message with more than 10 numbers, 20 numbers in all.
 */
export function studentNumbers(messages: { role: string; content: string }[]): number[] {
  const out: number[] = [];
  for (const m of [...messages].reverse()) {
    if (m.role !== 'user') continue;
    const found = numbers(m.content);
    if (found.length > 10) continue;
    out.push(...found.slice(0, 20 - out.length));
    if (out.length >= 20) break;
  }
  return out;
}

/** GET /stats?days=14 with `Authorization: Bearer <STATS_KEY>`: usage counts per day and problem. */
async function statsReport(request: Request, url: URL, env: Env): Promise<Response> {
  const auth = request.headers.get('Authorization') ?? '';
  if (!env.STATS_KEY || !timingSafeEqual(auth, `Bearer ${env.STATS_KEY}`)) return json({ error: 'Not found' }, 404, {});
  const days = Math.min(Math.max(Number(url.searchParams.get('days') ?? 14) || 14, 1), 366);
  const since = new Date(Date.now() - (days - 1) * DAY).toISOString().slice(0, 10);
  const report = await env.STATS.get(env.STATS.idFromName('global')).report(since);
  return json(report, 200, { 'Cache-Control': 'no-store' });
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

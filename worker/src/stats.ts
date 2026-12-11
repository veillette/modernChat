import { DurableObject } from 'cloudflare:workers';

/** Counts for one problem on one day. No message text and no IP addresses are kept. */
export interface Counts {
  messages: number;
  /** Replies replaced by the answer filter. */
  blocked: number;
  /** Replies with no text (often the token budget spent on reasoning). */
  empty: number;
  /** OpenRouter failures. */
  errors: number;
  /** Assistant turns dropped for a missing or forged signature. */
  dropped: number;
  /** Replies the student stopped before they finished. */
  stopped: number;
  /** Thumbs up and thumbs down that students gave the tutor's replies. */
  up: number;
  down: number;
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
}

const ZERO: Counts = {
  messages: 0,
  blocked: 0,
  empty: 0,
  errors: 0,
  dropped: 0,
  stopped: 0,
  up: 0,
  down: 0,
  promptTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
};

/** Usage counts per day and problem. A single instance ("global"); read with GET /stats. */
export class Stats extends DurableObject {
  async record(day: string, problemId: string, add: Partial<Counts>): Promise<void> {
    const key = `${day}|${problemId}`;
    const counts = { ...ZERO, ...(await this.ctx.storage.get<Counts>(key)) };
    for (const [k, v] of Object.entries(add) as [keyof Counts, number][]) counts[k] += v;
    await this.ctx.storage.put(key, counts);
  }

  /** day → problem id → counts, for days from `since` (YYYY-MM-DD) on. */
  async report(since: string): Promise<Record<string, Record<string, Counts>>> {
    const out: Record<string, Record<string, Counts>> = {};
    for (const [key, counts] of await this.ctx.storage.list<Counts>({ start: since })) {
      const [day, problemId] = key.split('|');
      (out[day] ??= {})[problemId] = { ...ZERO, ...counts }; // records from before a field existed
    }
    return out;
  }
}

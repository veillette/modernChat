import { DurableObject } from 'cloudflare:workers';

interface Window {
  start: number;
  count: number;
}

/**
 * A strict fixed-window counter. One instance per key (an IP address, or "global"),
 * so every request for that key is counted in one place, unlike Cloudflare's
 * built-in rate limiter, which counts per data center and lets most bursts through.
 */
export class Limiter extends DurableObject {
  private async window(windowMs: number): Promise<Window> {
    const now = Date.now();
    const w = await this.ctx.storage.get<Window>('w');
    return w && now - w.start < windowMs ? w : { start: now, count: 0 };
  }

  /** Count one event. Returns false, without counting, if the limit is already reached. */
  async hit(limit: number, windowMs: number): Promise<boolean> {
    const w = await this.window(windowMs);
    if (w.count >= limit) return false;
    w.count++;
    await this.ctx.storage.put('w', w);
    return true;
  }

  /** Milliseconds until the current window ends and the count starts again. */
  async resetsIn(windowMs: number): Promise<number> {
    const w = await this.ctx.storage.get<Window>('w');
    return w ? Math.max(0, w.start + windowMs - Date.now()) : 0;
  }

  /** True if the limit is already reached, without counting anything. */
  async isBlocked(limit: number, windowMs: number): Promise<boolean> {
    return (await this.window(windowMs)).count >= limit;
  }
}

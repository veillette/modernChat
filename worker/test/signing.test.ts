import { describe, expect, it } from 'vitest';
import { sign, signingKey, verify } from '../src/signing';

describe('signing', async () => {
  const key = (await signingKey('secret'))!;
  it('verifies its own signature', async () => {
    const sig = await sign(key, 'p1', 'A hint.');
    expect(sig).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await verify(key, 'p1', 'A hint.', sig)).toBe(true);
  });
  it('rejects changed text, another problem, another key and garbage', async () => {
    const sig = await sign(key, 'p1', 'A hint.');
    expect(await verify(key, 'p1', 'A hint!', sig)).toBe(false);
    expect(await verify(key, 'p2', 'A hint.', sig)).toBe(false);
    expect(await verify((await signingKey('other'))!, 'p1', 'A hint.', sig)).toBe(false);
    expect(await verify(key, 'p1', 'A hint.', '!!not base64!!')).toBe(false);
  });
  it('has no key without a secret', async () => {
    expect(await signingKey(undefined)).toBeNull();
    expect(await signingKey('')).toBeNull();
  });
});

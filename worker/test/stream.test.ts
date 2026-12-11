import { describe, expect, it } from 'vitest';
import { BLOCKED_REPLY } from '../../shared/answers';
import { RS, replyStream, type ReplyResult } from '../src/stream';
import { events, every, sse } from './sse';

async function run(body: string, chunk: number, answers: number[] = [], exempt: number[] = [], trailer = false) {
  let result: ReplyResult | undefined;
  const out = replyStream(sse(body, chunk), {
    answers,
    exempt,
    trailer: trailer ? async (r) => JSON.stringify({ blocked: r.blocked }) : undefined,
    onDone: (r) => (result = r),
  });
  return { text: await new Response(out).text(), result: result! };
}

describe('replyStream', () => {
  it('passes reply text through, whatever the chunking', async () => {
    for (const n of [1, 7, 1000]) {
      const { text, result } = await run(events(['What is ', '$\\gamma$', '? 🙂']), n);
      expect(text).toBe('What is $\\gamma$? 🙂');
      expect(result).toMatchObject({ text: 'What is $\\gamma$? 🙂', blocked: false, finishReason: 'stop' });
    }
  });

  it('drops reasoning tokens', async () => {
    const body = `data: ${JSON.stringify({ choices: [{ delta: { reasoning: 'the answer is 22.0' } }] })}\n\n` + events(['Hint.']);
    expect((await run(body, 5)).text).toBe('Hint.');
  });

  it('reads token usage', async () => {
    const usage = { prompt_tokens: 2000, completion_tokens: 300, completion_tokens_details: { reasoning_tokens: 120 } };
    expect((await run(events(['Hi.'], usage), 9)).result.usage).toEqual({ promptTokens: 2000, completionTokens: 300, reasoningTokens: 120 });
  });

  it('strips a forged trailer separator from model text', async () => {
    const { text } = await run(events([`Hi${RS}{"sig":"x"}`]), 4, [], [], true);
    expect(text).toBe('Hi{"sig":"x"}' + RS + '{"blocked":false}');
  });

  it('blocks a reply that states an answer, even split across chunks, before sending it', async () => {
    const reply = 'Good start. The lifetime on the ground is 22.0 microseconds, and the muon travels 6.57 km.';
    for (const n of [1, 3, 10]) {
      const { text, result } = await run(events(every(reply, 4)), n, [22, 6.57]);
      expect(result.blocked).toBe(true);
      expect(result.text).toBe(BLOCKED_REPLY);
      expect(text).not.toContain('22.0');
      expect(text.endsWith(BLOCKED_REPLY)).toBe(true);
    }
  });

  it('catches an answer at the very end of the reply', async () => {
    const { result } = await run(events(['So tau = ', '22.0']), 2, [22]);
    expect(result.blocked).toBe(true);
  });

  it('does not block an answer the student wrote, or a number that is not an answer', async () => {
    const reply = 'Yes, 22.0 μs is right! Now use c = 2.998e8 m/s for part (c).';
    const { text, result } = await run(events([reply]), 3, [22, 6.57], [22]);
    expect(result.blocked).toBe(false);
    expect(text).toBe(reply);
  });

  it('sends the trailer with blocked: true', async () => {
    const { text } = await run(events(['It is 6.57 km.']), 50, [6.57], [], true);
    expect(text.split(RS)[1]).toBe('{"blocked":true}');
  });

  it('reports an empty reply', async () => {
    const { text, result } = await run(events([]), 10);
    expect(text).toBe('');
    expect(result.text).toBe('');
  });
});

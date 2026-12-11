import { BLOCKED_REPLY, TRAILING_NUMERAL, answersIn } from '../../shared/answers';

/**
 * Separates the reply text from the trailer: `RS` then JSON `{ sig?, blocked }`. Sent only to
 * clients that ask for it (`trailer: true`). Stripped from model output, so it can't be faked.
 */
export const RS = '\u001e';

export interface Usage {
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
}

export interface ReplyResult {
  /** The reply the client should keep: the model's text, or BLOCKED_REPLY. */
  text: string;
  blocked: boolean;
  usage?: Usage;
  /** OpenRouter's finish reason, 'error', or 'cancelled' if the client stopped reading. */
  finishReason?: string;
}

export interface ReplyOptions {
  /** Answer values to block on. Empty: no filtering. */
  answers: number[];
  /** Numbers the student wrote, which the tutor may repeat (to confirm a right answer). */
  exempt: number[];
  /** Builds the trailer JSON for the final text, or undefined for no trailer. */
  trailer?: (result: ReplyResult) => Promise<string | undefined>;
  onDone?: (result: ReplyResult) => void;
}

// Text held back while filtering, so a number split across chunks ("6.5" + "7 km",
// "6.50 \times" + " 10^{5}") is seen whole before any of it is sent.
const HOLD = 32;

/**
 * Turn OpenRouter's SSE stream into plain reply text. Reasoning tokens are dropped (they may
 * contain the answer). With `answers`, a reply that states one is cut off and replaced by
 * BLOCKED_REPLY.
 */
export function replyStream(upstream: ReadableStream<Uint8Array>, opts: ReplyOptions): ReadableStream<Uint8Array> {
  const reader = upstream.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const filtering = opts.answers.length > 0;
  let buffer = '';
  let text = '';
  let sent = 0;
  let usage: Usage | undefined;
  let finishReason: string | undefined;
  let finished = false;

  const leaks = (t: string) => filtering && answersIn(t, opts.answers, opts.exempt).length > 0;

  function readLines(lines: string[]): void {
    for (const line of lines) {
      const event = parseEvent(line);
      if (!event) continue;
      const choice = event.choices?.[0];
      const content = choice?.delta?.content;
      if (typeof content === 'string') text += content.replaceAll(RS, '');
      if (choice?.finish_reason) finishReason = choice.finish_reason;
      if (event.error) finishReason = 'error';
      if (event.usage) {
        usage = {
          promptTokens: event.usage.prompt_tokens ?? 0,
          completionTokens: event.usage.completion_tokens ?? 0,
          reasoningTokens: event.usage.completion_tokens_details?.reasoning_tokens ?? 0,
        };
      }
    }
  }

  async function finish(controller: ReadableStreamDefaultController<Uint8Array>, blocked: boolean): Promise<void> {
    if (blocked) {
      controller.enqueue(encoder.encode((sent > 0 ? '\n\n' : '') + BLOCKED_REPLY));
    } else if (text.length > sent) {
      controller.enqueue(encoder.encode(text.slice(sent)));
    }
    finished = true;
    const result: ReplyResult = { text: blocked ? BLOCKED_REPLY : text, blocked, usage, finishReason };
    const trailer = await opts.trailer?.(result);
    if (trailer !== undefined) controller.enqueue(encoder.encode(RS + trailer));
    opts.onDone?.(result);
    controller.close();
  }

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          readLines((buffer + decoder.decode()).split('\n'));
          buffer = '';
          return finish(controller, leaks(text));
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        readLines(lines);

        // Mid-stream, a trailing number may be incomplete ("6.5" of "6.57"): leave it out.
        if (leaks(text.replace(TRAILING_NUMERAL, ''))) {
          await reader.cancel(); // stop paying for the rest of the reply
          return finish(controller, true);
        }
        let upto = filtering ? Math.max(sent, text.length - HOLD) : text.length;
        // Don't split a surrogate pair (an emoji) between two chunks.
        if (upto > sent && upto < text.length && /[\uD800-\uDBFF]/.test(text[upto - 1])) upto--;
        if (upto > sent) {
          controller.enqueue(encoder.encode(text.slice(sent, upto)));
          sent = upto;
          return;
        }
      }
    },
    // The client went away (the student pressed Stop): still report it, for /stats.
    cancel(reason) {
      if (!finished) {
        finished = true;
        opts.onDone?.({ text, blocked: false, usage, finishReason: 'cancelled' });
      }
      return reader.cancel(reason);
    },
  });
}

interface SseEvent {
  choices?: { delta?: { content?: unknown }; finish_reason?: string | null }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    completion_tokens_details?: { reasoning_tokens?: number };
  };
  error?: unknown;
}

function parseEvent(line: string): SseEvent | null {
  const trimmed = line.trim();
  // Comment lines (": OPENROUTER PROCESSING") and blank lines carry no content.
  if (!trimmed.startsWith('data:')) return null;
  const data = trimmed.slice(5).trim();
  if (data === '[DONE]') return null;
  try {
    // Reasoning (delta.reasoning) is never read: it may contain the answer.
    return JSON.parse(data) as SseEvent;
  } catch {
    return null;
  }
}

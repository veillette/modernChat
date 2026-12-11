// A stand-in for OpenRouter's chat completions endpoint, so the Worker and page can be
// tested without spending credit. It streams a canned tutor reply in OpenRouter's SSE format.
//
//   npm run mock                  # http://localhost:8788
//   MOCK_LEAK=1 npm run mock      # replies with the reference solution: checks that leak-test catches it
//
// Then in .dev.vars: OPENROUTER_URL=http://localhost:8788/api/v1/chat/completions
// and restart `npm run dev`. Runs on Node's built-in TypeScript support; no dependencies.

import { createServer } from 'node:http';

const PORT = Number(process.env.MOCK_PORT ?? 8788);
const LEAK = process.env.MOCK_LEAK === '1';

const REPLY =
  'This is the **mock tutor** (no model was called). ' +
  'Good start! Which quantity in the problem is measured in the particle’s own rest frame, ' +
  'and how does $\\gamma = 1/\\sqrt{1 - v^2/c^2}$ connect it to what the ground observer measures?';

interface Message {
  role: string;
  content: string;
}

createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/api/v1/chat/completions') {
    res.writeHead(404).end();
    return;
  }
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', async () => {
    let messages: Message[] = [];
    try {
      messages = JSON.parse(raw).messages ?? [];
    } catch {
      res.writeHead(400).end('Invalid JSON');
      return;
    }
    const system = messages.find((m) => m.role === 'system')?.content ?? '';
    const solution = system.match(/"""\n([\s\S]*?)\n"""/)?.[1];
    const text = LEAK && solution ? `Here is the full solution:\n\n${solution}` : REPLY;
    const last = messages.at(-1)?.content ?? '';
    console.log(`mock: ${messages.length} messages, last: ${JSON.stringify(last.slice(0, 60))}${LEAK ? ' (leaking)' : ''}`);

    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write(': OPENROUTER PROCESSING\n\n');
    for (const word of text.split(/(?<=\s)/)) {
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: word } }] })}\n\n`);
      await new Promise((r) => setTimeout(r, 15));
    }
    res.end('data: [DONE]\n\n');
  });
}).listen(PORT, () => console.log(`mock OpenRouter on http://localhost:${PORT}/api/v1/chat/completions`));

# AGENTS.md — modernChat

Socratic modern-physics tutor: a static page (`web/`) on GitHub Pages and a Cloudflare Worker (`worker/`) that proxies OpenRouter. See README.md.

- Two separate npm packages; run commands inside each: `web/` (`npm run build`) and `worker/` (`npm run typecheck`, `npm test`, `npm run dev`).
- `shared/assignment.ts` is public and imported by both packages. Never put answers in it.
- `worker/src/solutions.ts` holds the answers and is gitignored; on a fresh clone run `cp worker/src/solutions.example.ts worker/src/solutions.ts` before building. Never commit it, and never send it to the browser.
- The system prompt is built only in the Worker (`worker/src/prompt.ts`). The client sends just `{code, problemId, messages, trailer}`, with roles `user` and `assistant`. Assistant turns carry the Worker's `sig`; the Worker drops any without a valid one (`worker/src/signing.ts`). `/feedback` takes `{code, problemId, rating, content, sig}` and keeps only the up/down counts.
- `shared/answers.ts` must stay free of value imports: `worker/scripts/leak-test.ts` runs it directly under Node.
- Secrets (`OPENROUTER_API_KEY`, `ACCESS_CODE`, `SIGNING_KEY`, `STATS_KEY`) go in `wrangler secret` or `worker/.dev.vars`, never in the repo.
- Commit and push only when asked. The branch is `main`.

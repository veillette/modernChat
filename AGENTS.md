# AGENTS.md — modernChat

Socratic modern-physics tutor: a static page (`web/`) on GitHub Pages and a Cloudflare Worker (`worker/`) that proxies OpenRouter. See README.md.

- Two separate npm packages; run commands inside each: `web/` (`npm run build`) and `worker/` (`npx tsc --noEmit`, `npm run dev`).
- `shared/assignment.ts` is public and imported by both packages. Never put answers in it.
- `worker/src/solutions.ts` holds the answers and is gitignored; on a fresh clone run `cp worker/src/solutions.example.ts worker/src/solutions.ts` before building. Never commit it, and never send it to the browser.
- The system prompt is built only in the Worker (`worker/src/prompt.ts`). The client sends just `{code, problemId, messages}`, with roles `user` and `assistant`.
- Secrets (`OPENROUTER_API_KEY`, `ACCESS_CODE`) go in `wrangler secret` or `worker/.dev.vars`, never in the repo.
- Commit and push only when asked. The branch is `main`.

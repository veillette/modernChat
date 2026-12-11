import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Tests run inside the Workers runtime (workerd), with the bindings from wrangler.toml.
// The bindings below replace .dev.vars, so tests never use a real key or your access code.
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      miniflare: {
        bindings: {
          OPENROUTER_API_KEY: 'test-key',
          ACCESS_CODE: 'test-code',
          SIGNING_KEY: 'test-signing-key',
          STATS_KEY: 'test-stats-key',
          ALLOWED_ORIGINS: 'http://localhost:5173',
          OPENROUTER_URL: 'http://mock.invalid/api/v1/chat/completions',
        },
      },
    }),
  ],
});

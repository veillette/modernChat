import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves the site at /<repo>/. Override with BASE_PATH if the repo name differs.
  base: process.env.BASE_PATH ?? '/modernChat/',
  server: { fs: { allow: ['..'] } },
});

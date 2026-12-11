import { defineConfig, loadEnv, type Plugin } from 'vite';

/**
 * Content Security Policy for the built page: scripts only from this site,
 * network requests only to the tutor Worker. Not applied in dev (Vite's HMR needs more).
 */
function csp(workerUrl: string): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'", // KaTeX sets inline styles
    "font-src 'self'",
    "img-src 'self' data:",
    `connect-src ${new URL(workerUrl).origin}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    // GitHub Pages serves the site at /<repo>/. Override with BASE_PATH if the repo name differs.
    base: process.env.BASE_PATH ?? '/modernChat/',
    server: { fs: { allow: ['..'] } },
    plugins: [csp(process.env.VITE_WORKER_URL ?? env.VITE_WORKER_URL ?? 'http://localhost:8787')],
  };
});

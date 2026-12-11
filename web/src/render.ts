import DOMPurify from 'dompurify';
import katex from 'katex';
import { marked } from 'marked';

marked.setOptions({ gfm: true, breaks: true });

// $$...$$, \[...\], $...$ and \(...\). Display forms come first so they win.
const MATH = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^\n$]+?)\$|\\\(([\s\S]+?)\\\)/g;

/**
 * Markdown + LaTeX to safe HTML. The math is pulled out before markdown parsing,
 * so that `_` and `\` inside it are not mangled, and put back after sanitizing.
 */
export function renderMarkdown(source: string): string {
  const math: string[] = [];
  const withPlaceholders = source.replace(MATH, (_m, d1, d2, i1, i2) => {
    const display = d1 !== undefined || d2 !== undefined;
    const tex = (d1 ?? d2 ?? i1 ?? i2) as string;
    math.push(
      katex.renderToString(tex.trim(), { displayMode: display, throwOnError: false, trust: false }),
    );
    return `KXMATH${math.length - 1}XK`;
  });

  const html = DOMPurify.sanitize(marked.parse(withPlaceholders, { async: false }) as string);
  return html.replace(/KXMATH(\d+)XK/g, (_m, i) => math[Number(i)] ?? '');
}

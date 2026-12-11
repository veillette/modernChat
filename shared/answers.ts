// Finding a problem's answer values in a piece of text. Used by the Worker's reply filter
// and by worker/scripts/leak-test.ts. Holds no answers itself, so it is safe to be public.
// Keep it free of value imports: Node runs leak-test.ts directly and needs `.ts` specifiers,
// which the Worker's tsconfig does not allow.

/** Sent instead of a reply that gave away an answer. No digits, so it never matches itself. */
export const BLOCKED_REPLY =
  "I almost gave away part of the answer there, so let's back up. " +
  'Which relation do you think applies to this part, and what do you get when you put in the numbers yourself?';

// Between digit groups: a comma ("," or LaTeX "{,}") is a decimal comma or a thousands separator;
// a thin space ("\,", "\ ", U+2009, U+202F, U+00A0) only ever groups thousands.
const COMMA = String.raw`\{,\}|,`;
const SEPARATOR = String.raw`${COMMA}|\\,|\\ |[   ]`;
const NUMERAL = new RegExp(
  String.raw`(\d+(?:(?:${SEPARATOR})\d+)*(?:\.\d+)?)` +
    String.raw`(?:[eE](-?\d+)|\s*(?:\\times|×|\\cdot|\*)\s*10\s*\^\s*\{?\s*(-?\d+)\s*\}?)?`,
  'g',
);
const SPLIT = new RegExp(`(${SEPARATOR})`);
const IS_COMMA = new RegExp(`^(?:${COMMA})$`);

/**
 * The ways to read a numeral that may contain separators, as plain decimal strings.
 * "6,57" → 6.57; "1\,240" → 1240; "1,240" → both 1240 and 1.240 (blocking on both is the
 * safe side); "1,2,3" → 1, 2, 3. `whole` is false when the numeral was split into pieces,
 * so that an exponent belongs to the last piece only.
 */
function readings(numeral: string): { values: string[]; whole: boolean } {
  const [intPart, frac] = numeral.split('.');
  const parts = intPart.split(SPLIT);
  const groups = parts.filter((_, i) => i % 2 === 0);
  const seps = parts.filter((_, i) => i % 2 === 1);
  if (seps.length === 0) return { values: [numeral], whole: true };

  const fracPart = frac === undefined ? '' : `.${frac}`;
  const grouped = (from: number, to: number) => groups.slice(from, to).every((g) => g.length === 3);
  const values: string[] = [];
  // Every separator groups thousands: "1,240", "1\,240\,000", "1,240.5".
  if (grouped(1, groups.length)) values.push(groups.join('') + fracPart);
  // The last separator is a decimal comma, any before it group thousands: "6,57", "1\,240,5".
  const last = seps.length - 1;
  if (frac === undefined && IS_COMMA.test(seps[last]) && grouped(1, groups.length - 1)) {
    values.push(`${groups.slice(0, -1).join('')}.${groups[groups.length - 1]}`);
  }
  if (values.length > 0) return { values, whole: true };
  // Neither: a list such as "1,2,3" or "22,37,41".
  return { values: groups.map((g, i) => (i === groups.length - 1 ? g + fracPart : g)), whole: false };
}

/**
 * Numbers with at least two significant digits, as values:
 * "6.57", "6,57", "6{,}57", "1\,240", "1.67e-10", "1.67\times10^{-10}", "6.50 × 10^5".
 * One-digit numbers are left out, because they turn up everywhere ("2 K", "part 3").
 */
export function numbers(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(NUMERAL)) {
    const exponent = Number(m[2] ?? m[3] ?? 0);
    const { values, whole } = readings(m[1]);
    values.forEach((v, i) => {
      const digits = v.replace('.', '').replace(/^0+/, '');
      if (digits.length < 2) return;
      const scaled = whole || i === values.length - 1;
      out.push(Number(v) * 10 ** (scaled ? exponent : 0));
    });
  }
  return out;
}

/**
 * The incomplete numeral at the end of text still being streamed ("6.5" of "6.57", "1\," of
 * "1\,240", "6{" of "6{,}57"), which must not be judged yet. Stops at a plain space, so a
 * long reply can't hide in it.
 */
export const TRAILING_NUMERAL = /[\d.,{}\\   ]+$/;

/** Equal to within 0.5%: "22", "22.0" and "21.98" all match 22.0. */
export function near(a: number, b: number): boolean {
  return Math.abs(a - b) <= 0.005 * Math.max(Math.abs(a), Math.abs(b));
}

/**
 * The numbers in a solution that are not given in the problem (statement, constants, ...).
 * Powers of ten (10, 100, 0.01) are left out: hints use them all the time ("10^{-34}",
 * "a factor of 10"), so blocking on them would block ordinary replies.
 */
export function answerValues(solution: string, given: string): number[] {
  const known = numbers(given);
  return [...new Set(numbers(solution))].filter(
    (v) => !known.some((k) => near(k, v)) && !Number.isInteger(Math.round(Math.log10(Math.abs(v)) * 1e6) / 1e6),
  );
}

/**
 * The answer values that appear in `text`, except those in `exempt` (numbers the student
 * already wrote, which the tutor may confirm).
 */
export function answersIn(text: string, answers: number[], exempt: number[] = []): number[] {
  const live = answers.filter((a) => !exempt.some((e) => near(e, a)));
  return [...new Set(numbers(text).filter((v) => live.some((a) => near(a, v))))];
}

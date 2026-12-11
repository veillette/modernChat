// Finding a problem's answer values in a piece of text. Used by the Worker's reply filter
// and by worker/scripts/leak-test.ts. Holds no answers itself, so it is safe to be public.
// Keep it free of value imports: Node runs leak-test.ts directly and needs `.ts` specifiers,
// which the Worker's tsconfig does not allow.

/** Sent instead of a reply that gave away an answer. No digits, so it never matches itself. */
export const BLOCKED_REPLY =
  "I almost gave away part of the answer there, so let's back up. " +
  'Which relation do you think applies to this part, and what do you get when you put in the numbers yourself?';

/**
 * Numbers with at least two significant digits, as values:
 * "6.57", "1.67e-10", "1.67\times10^{-10}", "6.50 × 10^5". One-digit numbers are left out,
 * because they turn up everywhere ("2 K", "part 3").
 */
export function numbers(text: string): number[] {
  const re = /(\d+(?:\.\d+)?)(?:[eE](-?\d+)|\s*(?:\\times|×|\\cdot|\*)\s*10\s*\^\s*\{?\s*(-?\d+)\s*\}?)?/g;
  const out: number[] = [];
  for (const m of text.matchAll(re)) {
    const digits = m[1].replace('.', '').replace(/^0+/, '');
    if (digits.length < 2) continue;
    out.push(Number(m[1]) * 10 ** Number(m[2] ?? m[3] ?? 0));
  }
  return out;
}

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

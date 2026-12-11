import { describe, expect, it } from 'vitest';
import { BLOCKED_REPLY, answerValues, answersIn, near, numbers } from '../../shared/answers';

describe('numbers', () => {
  it('reads decimals, e-notation and LaTeX scientific notation', () => {
    const got = numbers('6.57 km, 1.67e-10 m, $6.50 \\times 10^{5}$ m/s, 3.2 × 10^-19');
    const want = [6.57, 1.67e-10, 650000, 3.2e-19];
    expect(got).toHaveLength(want.length);
    got.forEach((v, i) => expect(near(v, want[i])).toBe(true));
  });
  it('skips one-digit numbers', () => {
    expect(numbers('part 3, factor 2, 0.5')).toEqual([]);
  });
  it('does not read a product as an exponent', () => {
    expect(numbers('22 \\cdot 37')).toEqual([22, 37]);
  });
});

describe('answerValues', () => {
  const solution = '(a) gamma = 10.0 (b) tau = 22.0 us (c) 6.57 km, 656 m (d) 1.50 km';
  const given = 'v = 0.995c, tau0 = 2.20 us, 15.0 km';
  it('keeps the numbers the problem does not give, and drops powers of ten', () => {
    expect(answerValues(solution, given).sort((a, b) => a - b)).toEqual([1.5, 6.57, 22, 656]);
  });
  it('drops numbers given in the problem', () => {
    expect(answerValues('2.20 and 15.0 and 4.44', given)).toEqual([4.44]);
  });
});

describe('answersIn', () => {
  const answers = [22, 6.57];
  it('finds answers within 0.5%, in any notation', () => {
    expect(answersIn('about 21.98 microseconds and $6.57\\ \\text{km}$', answers)).toEqual([21.98, 6.57]);
  });
  it('lets the tutor repeat a number the student wrote', () => {
    expect(answersIn('Yes, 22.0 μs is right.', answers, [22])).toEqual([]);
  });
  it('never matches the blocked reply', () => {
    expect(numbers(BLOCKED_REPLY)).toEqual([]);
  });
});

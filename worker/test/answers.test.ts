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
  it('reads a decimal comma, plain or LaTeX', () => {
    expect(numbers('6,57 km et $6{,}57\\ \\text{km}$')).toEqual([6.57, 6.57]);
    expect(numbers('2,5 × 10^{-3}')).toEqual([0.0025]);
  });
  it('reads thin spaces as thousands separators', () => {
    expect(numbers('1\\,240 eV, 1 240 eV, 1 240,5 eV')).toEqual([1240, 1240, 1240.5]);
  });
  it('reads "1,240" both ways, and a comma before a decimal point as grouping', () => {
    expect(numbers('1,240')).toEqual([1240, 1.24]);
    expect(numbers('1{,}240.5')).toEqual([1240.5]);
  });
  it('reads a list without spaces as separate numbers', () => {
    expect(numbers('22,37,41')).toEqual([22, 37, 41]);
    expect(numbers('the values 22, 37')).toEqual([22, 37]);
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
  it('finds an answer written with a decimal comma', () => {
    expect(answersIn('Le muon parcourt $6{,}57\\ \\text{km}$.', answers)).toEqual([6.57]);
  });
  it('exempts a number the student wrote with a decimal comma', () => {
    expect(answersIn('Yes, 6.57 km is right.', answers, numbers("J'ai trouvé 6,57 km"))).toEqual([]);
  });
  it('never matches the blocked reply', () => {
    expect(numbers(BLOCKED_REPLY)).toEqual([]);
  });
});

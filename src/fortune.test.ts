import { describe, expect, it } from 'vitest';
import { computeSaju } from './saju';
import { fortuneNumbers } from './fortune';

const me = computeSaju({ calendar: 'solar', year: 2000, month: 1, day: 1, hour: 12, minute: 30 });
const other = computeSaju({ calendar: 'solar', year: 1985, month: 3, day: 15, hour: 7, minute: 0 });

describe('이번 주 운명 번호', () => {
  it('1~45 사이 서로 다른 6개를 작은 순으로 준다', () => {
    const f = fortuneNumbers(me, 1253);
    expect(f.numbers).toHaveLength(6);
    expect(new Set(f.numbers).size).toBe(6);
    expect(f.numbers.every((n) => n >= 1 && n <= 45)).toBe(true);
    expect([...f.numbers].sort((a, b) => a - b)).toEqual(f.numbers);
  });

  it('같은 사주, 같은 회차면 언제 불러도 같은 번호', () => {
    expect(fortuneNumbers(me, 1253).numbers).toEqual(fortuneNumbers(me, 1253).numbers);
  });

  it('회차가 바뀌면 번호도 바뀐다', () => {
    const rounds = [1253, 1254, 1255, 1256].map((r) => fortuneNumbers(me, r).numbers.join());
    expect(new Set(rounds).size).toBeGreaterThan(1);
  });

  it('사주가 다르면 같은 회차라도 번호가 다르다', () => {
    expect(fortuneNumbers(me, 1253).numbers).not.toEqual(fortuneNumbers(other, 1253).numbers);
  });

  it('번호마다 오행을 알려 준다', () => {
    const f = fortuneNumbers(me, 1253);
    const total = Object.values(f.elements).reduce((a, b) => a + b, 0);
    expect(total).toBe(6);
  });
});

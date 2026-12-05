import { describe, expect, it } from 'vitest';
import { computeSaju } from './saju';
import { fortuneNumbers } from './fortune';
import type { Draw } from './draws';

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

// 사주와 통계를 섞는다: 내가 정한 비율·통계 방식을 운명 번호에도 똑같이 쓴다
describe('운명 번호에 통계 섞기', () => {
  // 1~6번이 매 회차 나온 기록 (많이 나온 번호가 뚜렷한 가짜 기록)
  const draws: Draw[] = Array.from({ length: 60 }, (_, i) => ({ round: i + 1, numbers: [1, 2, 3, 4, 5, 6], bonus: 7, date: '2026-01-01' }));
  const rounds = Array.from({ length: 80 }, (_, i) => 2000 + i);
  const hits = (mix: { sajuRatio: number; statMode: 'hot' | 'balanced' | 'cold' }) =>
    rounds.reduce((sum, r) => sum + fortuneNumbers(me, r, { draws, ...mix }).numbers.filter((n) => n <= 6).length, 0) / rounds.length;

  it('통계 100% + 많이 나온: 자주 나온 번호(1~6)가 눈에 띄게 많이 들어간다', () => {
    // 아무 기준 없이 고르면 한 세트에 평균 0.8개(6×6/45)
    expect(hits({ sajuRatio: 0, statMode: 'hot' })).toBeGreaterThan(1.1);
  });

  it('통계 100% + 덜 나온: 자주 나온 번호가 줄어든다', () => {
    expect(hits({ sajuRatio: 0, statMode: 'cold' })).toBeLessThan(hits({ sajuRatio: 0, statMode: 'hot' }));
  });

  it('사주 비중이 높을수록 통계 영향이 줄어든다', () => {
    expect(hits({ sajuRatio: 1, statMode: 'hot' })).toBeLessThan(hits({ sajuRatio: 0, statMode: 'hot' }));
  });

  it('같은 사주·회차·비율이면 언제 불러도 같은 번호', () => {
    const mix = { draws, sajuRatio: 0.6, statMode: 'hot' as const };
    expect(fortuneNumbers(me, 2001, mix).numbers).toEqual(fortuneNumbers(me, 2001, mix).numbers);
  });

  it('사주 100%면 당첨 기록이 있든 없든 같은 번호 (통계를 안 쓰는 셈)', () => {
    const a = fortuneNumbers(me, 2001, { draws, sajuRatio: 1, statMode: 'hot' });
    const b = fortuneNumbers(me, 2001, { draws: [], sajuRatio: 1, statMode: 'hot' });
    expect(a.numbers).toEqual(b.numbers);
  });

  it('섞는 정보를 안 주면 사주만 쓰고 번호는 늘 같다', () => {
    expect(fortuneNumbers(me, 1253).numbers).toEqual(fortuneNumbers(me, 1253).numbers);
  });
});

import { describe, expect, it } from 'vitest';
import { SUM_MODES, sumRangeOf, sumShare, type SumMode } from './sums';
import { recommend } from './recommend';
import type { Draw } from './draws';

const draw = (round: number, numbers: number[]): Draw => ({ round, numbers, bonus: 45, date: '2026-01-01' });
// 합계 21, 114, 135, 240 인 네 회차
const draws = [draw(1, [1, 2, 3, 4, 5, 6]), draw(2, [10, 15, 19, 21, 22, 27]), draw(3, [5, 12, 23, 28, 30, 37]), draw(4, [35, 38, 40, 41, 42, 44])];

describe('번호 합계 범위', () => {
  it('선택지: 무관 · 보통(100~175) · 좁게(111~160) · 아주 좁게(121~150)', () => {
    expect(SUM_MODES.map((m) => m.key)).toEqual(['any', 'normal', 'narrow', 'tight']);
    expect(sumRangeOf('any')).toBeUndefined();
    expect(sumRangeOf('normal')).toEqual([100, 175]);
    expect(sumRangeOf('narrow')).toEqual([111, 160]);
    expect(sumRangeOf('tight')).toEqual([121, 150]);
  });

  it('예전에 저장된 값이나 모르는 값은 무관/보통으로 안전하게 읽는다', () => {
    expect(sumRangeOf('normal' as SumMode)).toEqual([100, 175]);
    expect(sumRangeOf('이상한값' as SumMode)).toBeUndefined();
  });

  it('지금까지 당첨번호 중 그 범위에 든 비율', () => {
    expect(sumShare(draws, [100, 175])).toBeCloseTo(0.5, 10); // 114, 135
    expect(sumShare(draws, [121, 150])).toBeCloseTo(0.25, 10); // 135
    expect(sumShare(draws, undefined)).toBe(1); // 무관은 전부
  });

  it('기록이 없으면 비율은 0', () => {
    expect(sumShare([], [100, 175])).toBe(0);
  });

  it('고른 범위는 추천 결과에 실제로 지켜진다', () => {
    for (const key of ['normal', 'narrow', 'tight'] as const) {
      const [lo, hi] = sumRangeOf(key)!;
      const sets = recommend({ sajuRatio: 0, statMode: 'balanced', fixed: [], excluded: [], oddEven: 'any', sumRange: [lo, hi], sets: 10 }, [], { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 });
      for (const s of sets) expect(s.sum >= lo && s.sum <= hi).toBe(true);
    }
  });
});

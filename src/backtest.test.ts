import { describe, expect, it } from 'vitest';
import { backtest, THEORY } from './backtest';
import { seededRng, type RecommendOptions } from './recommend';
import type { Draw } from './draws';

const draw = (round: number, numbers: number[]): Draw => ({ round, numbers, bonus: 45, date: '2026-01-01' });
const opts: RecommendOptions = { sajuRatio: 0.5, statMode: 'balanced', fixed: [], excluded: [], oddEven: 'any', sets: 5 };
const counts = { 목: 2, 화: 2, 토: 2, 금: 1, 수: 1 };

describe('THEORY (6/45 이론 확률)', () => {
  it('5등 이상 확률은 194,130 / 8,145,060 ≈ 2.38%, 한 장 평균 0.8개 맞음', () => {
    expect(THEORY.total).toBe(8145060);
    expect(THEORY.rankProb[1]).toBeCloseTo(1 / 8145060, 12);
    expect(THEORY.anyWin).toBeCloseTo(0.023834, 5);
    expect(THEORY.avgMatched).toBeCloseTo(0.8, 10);
  });

  it('한 번에 N세트를 살 때 5등 이상이 하나라도 나올 확률 (N=3이면 약 7%)', () => {
    expect(THEORY.weekWin(1)).toBeCloseTo(THEORY.anyWin, 10);
    expect(THEORY.weekWin(3)).toBeCloseTo(0.0698, 3); // 1 - (1 - 0.023834)^3
    expect(THEORY.weekWin(5)).toBeGreaterThan(THEORY.weekWin(3));
  });
});

describe('backtest', () => {
  const draws = Array.from({ length: 60 }, (_, i) => draw(i + 1, [1, 2, 3, 4, 5, 6].map((n) => ((n * 7 + i * 11) % 45) + 1).sort((a, b) => a - b)));

  it('최근 N회차마다 세트를 만들어 맞춰 보고, 장수와 등수를 센다', () => {
    const r = backtest({ draws, lastRounds: 20, options: opts, elementCount: counts, rng: seededRng(1) });
    expect(r.rounds).toBe(20);
    expect(r.mine.tickets).toBe(100);
    expect(r.random.tickets).toBe(100);
    const sum = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0);
    expect(sum(r.mine.matchCounts)).toBe(100);
  });

  it('추첨 결과를 미리 알 수 없다: 각 회차는 그 이전 기록만으로 추천한다', () => {
    // 1~59회는 모두 [1..6], 60회만 [40..45]. 통계 100%·많이 나온 방식이면
    // 미리 보지 않는 한 40~45를 고를 이유가 없다.
    const ds = Array.from({ length: 59 }, (_, i) => draw(i + 1, [1, 2, 3, 4, 5, 6])).concat([draw(60, [40, 41, 42, 43, 44, 45])]);
    const r = backtest({ draws: ds, lastRounds: 1, options: { ...opts, sajuRatio: 0, statMode: 'hot', sets: 50 }, elementCount: counts, rng: seededRng(2) });
    expect(r.mine.avgMatched).toBeLessThan(0.3);
  });

  it('가장 많이 맞힌 회차를 알려 준다', () => {
    const ds = Array.from({ length: 30 }, (_, i) => draw(i + 1, [1, 2, 3, 4, 5, 6]));
    const r = backtest({ draws: ds, lastRounds: 5, options: { ...opts, fixed: [1, 2, 3, 4, 5, 6], sets: 1 }, elementCount: counts, rng: seededRng(3) });
    expect(r.mine.best).toMatchObject({ matched: 6, rank: 1 });
    expect(r.mine.rankCounts[1]).toBe(5);
  });

  it('통계 범위(최근 N회)를 주면 각 회차 직전 N회만 본다', () => {
    const r = backtest({ draws, lastRounds: 10, statRange: 5, options: opts, elementCount: counts, rng: seededRng(4) });
    expect(r.mine.tickets).toBe(50);
  });

  // 사용자가 사는 단위는 '한 주에 N세트'다. 그 주에 5등 이상이 하나라도 나온 주가 몇 번인지 센다.
  it('주 단위로 센다: 그 주 세트 중 하나라도 5등 이상이면 당첨 주 1번', () => {
    // 모든 회차 [1..6], 세트에 1~6 고정 → 매주 1등 → 당첨 주는 시험한 회차 수와 같다
    const ds = Array.from({ length: 30 }, (_, i) => draw(i + 1, [1, 2, 3, 4, 5, 6]));
    const r = backtest({ draws: ds, lastRounds: 5, options: { ...opts, fixed: [1, 2, 3, 4, 5, 6], sets: 3 }, elementCount: counts, rng: seededRng(3) });
    expect(r.mine.tickets).toBe(15); // 5주 × 3세트
    expect(r.sets).toBe(3); // 결과에 그때 산 세트 수가 담긴다 (나중에 화면의 세트 수를 바꿔도 안 어긋나게)
    expect(r.mine.winRounds).toBe(5); // 장수는 15장 당첨이어도 주로는 5번
    expect(r.mine.rankCounts[1]).toBe(15);
  });

  it('당첨 주 수는 시험한 회차 수를 넘지 않고, 5등 이상 장수보다 많을 수 없다', () => {
    const r = backtest({ draws, lastRounds: 40, options: { ...opts, sets: 3 }, elementCount: counts, rng: seededRng(7) });
    for (const t of [r.mine, r.random]) {
      const wins = Object.values(t.rankCounts).reduce((a, b) => a + b, 0);
      expect(t.winRounds).toBeLessThanOrEqual(r.rounds);
      expect(t.winRounds).toBeLessThanOrEqual(wins);
    }
  });
});

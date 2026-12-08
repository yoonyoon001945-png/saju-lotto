import { describe, expect, it } from 'vitest';
import type { Draw } from './draws';
import { summarizeMine } from './myResult';

const draw: Draw = { round: 10, numbers: [1, 2, 3, 4, 5, 6], bonus: 7, date: '2026-01-01' };

describe('이번 회차 내 결과 요약', () => {
  it('맞춰 볼 번호가 없으면 null', () => {
    expect(summarizeMine(draw, [], [])).toBeNull();
  });

  it('이 회차에 저장한 번호와 직접 등록한 번호를 함께 본다', () => {
    const r = summarizeMine(draw, [{ round: 10, sets: [[1, 2, 3, 40, 41, 42], [10, 11, 12, 13, 14, 15]] }], [{ numbers: [1, 2, 3, 4, 41, 42] }]);
    expect(r).toEqual({ tickets: 3, wins: 2, bestRank: 4, bestMatched: 4 });
  });

  it('다른 회차에 저장한 번호는 세지 않는다', () => {
    expect(summarizeMine(draw, [{ round: 11, sets: [[1, 2, 3, 4, 5, 6]] }], [])).toBeNull();
  });

  it('모두 낙첨이면 가장 많이 맞은 개수를 알려 준다', () => {
    const r = summarizeMine(draw, [], [{ numbers: [1, 2, 30, 31, 32, 33] }]);
    expect(r).toEqual({ tickets: 1, wins: 0, bestRank: null, bestMatched: 2 });
  });
});

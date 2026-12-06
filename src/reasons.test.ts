import { describe, expect, it } from 'vitest';
import type { Draw } from './draws';
import { explainSet, mixSummary } from './reasons';
import { NO_SAJU } from './guest';
import type { Element } from './saju';

const draw = (round: number, numbers: number[]): Draw => ({ round, numbers, bonus: 45, date: '2026-01-01' });
// 7은 3번 모두 나옴, 1은 첫 회차에만 나옴
const DRAWS = [draw(1, [1, 7, 10, 20, 30, 40]), draw(2, [7, 11, 21, 31, 41, 42]), draw(3, [7, 12, 22, 32, 43, 44])];
// 목이 많고 화가 0 → 화(끝자리 2·7)가 부족
const SAJU: Record<Element, number> = { 목: 4, 화: 0, 토: 2, 금: 1, 수: 1 };

const base = { sajuRatio: 0.6, statMode: 'hot' as const, fixed: [] as number[], draws: DRAWS, elementCount: SAJU };

describe('번호별 근거', () => {
  it('고정수는 "직접 고른 번호"라고만 말한다', () => {
    const r = explainSet([5, 7, 10, 20, 30, 40], { ...base, fixed: [5] });
    expect(r[0].number).toBe(5);
    expect(r[0].lines).toEqual(['직접 고른 번호']);
  });

  it('사주에서 부족한 오행의 번호는 부족하다고 알려 준다', () => {
    const r = explainSet([7], { ...base });
    expect(r[0].lines.some((l) => l.includes('화') && l.includes('부족'))).toBe(true);
  });

  it('사주에서 가장 많은 오행의 번호는 많다고 알려 준다', () => {
    // 3 → 목(끝자리 3·8)
    const r = explainSet([3], { ...base });
    expect(r[0].lines.some((l) => l.includes('목') && l.includes('많'))).toBe(true);
  });

  it('통계 많이 나온 방식: 출현 횟수를 적는다', () => {
    const r = explainSet([7], { ...base });
    expect(r[0].lines.some((l) => l.includes('3회') && l.includes('3회차 중'))).toBe(true);
  });

  it('덜 나온 방식: 마지막 출현 이후 몇 회차인지 적는다', () => {
    const r = explainSet([1], { ...base, statMode: 'cold' });
    expect(r[0].lines.some((l) => l.includes('2회차') && l.includes('안 나왔'))).toBe(true);
  });

  it('한 번도 안 나온 번호는 그렇게 적는다', () => {
    const r = explainSet([2], { ...base, statMode: 'cold' });
    expect(r[0].lines.some((l) => l.includes('한 번도'))).toBe(true);
  });

  it('통계를 안 쓰면 통계 줄이 없다', () => {
    const r = explainSet([7], { ...base, statMode: 'balanced' });
    expect(r[0].lines.every((l) => !l.includes('회'))).toBe(true);
  });

  it('사주 비중이 0이면 사주 줄이 없다', () => {
    const r = explainSet([7], { ...base, sajuRatio: 0 });
    expect(r[0].lines.every((l) => !l.includes('부족') && !l.includes('많'))).toBe(true);
  });

  it('사주가 없으면(사주 없이) 사주 줄이 없다', () => {
    const r = explainSet([7], { ...base, elementCount: NO_SAJU });
    expect(r[0].lines.every((l) => !l.includes('부족') && !l.includes('많'))).toBe(true);
  });

  it('줄이 하나도 없는 번호는 "무작위로 뽑힘"을 적는다', () => {
    const r = explainSet([2], { ...base, statMode: 'balanced', sajuRatio: 0 });
    expect(r[0].lines).toEqual(['조건 안에서 무작위로 뽑혔어요']);
  });
});

describe('섞기 요약', () => {
  it('사주+통계 섞음', () => {
    expect(mixSummary(0.6, 'hot', true)).toContain('사주 60%');
    expect(mixSummary(0.6, 'hot', true)).toContain('통계 40%');
  });
  it('사주 없이 + 통계 안 씀', () => {
    expect(mixSummary(0, 'balanced', false)).toContain('무작위');
  });
});

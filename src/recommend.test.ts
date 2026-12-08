import { describe, expect, it } from 'vitest';
import { recommend, numberElement, checkTicket, seededRng, type RecommendOptions } from './recommend';
import type { Draw } from './draws';
import type { Element } from './saju';

const even: Record<Element, number> = { 목: 2, 화: 2, 토: 2, 금: 1, 수: 1 };
const draw = (round: number, numbers: number[], bonus = 45): Draw => ({ round, numbers, bonus, date: '2026-01-01' });
const someDraws: Draw[] = Array.from({ length: 30 }, (_, i) => draw(i + 1, [1 + (i % 7), 10 + (i % 5), 20 + (i % 3), 30, 35 + (i % 2), 40]));
const base: RecommendOptions = { sajuRatio: 0.5, statMode: 'balanced', fixed: [], excluded: [], oddEven: 'any', sets: 5 };

describe('numberElement (하도 수리: 끝자리 1·6 수, 2·7 화, 3·8 목, 4·9 금, 5·0 토)', () => {
  it('끝자리로 오행을 정한다', () => {
    expect([1, 16, 2, 27, 3, 38, 4, 19, 5, 40].map(numberElement)).toEqual(['수', '수', '화', '화', '목', '목', '금', '금', '토', '토']);
  });
});

describe('recommend', () => {
  it('요청한 세트 수만큼, 1~45의 서로 다른 번호 6개를 오름차순으로', () => {
    const r = recommend({ ...base, sets: 7 }, someDraws, even, seededRng(1));
    expect(r).toHaveLength(7);
    for (const s of r) {
      expect(s.numbers).toHaveLength(6);
      expect(new Set(s.numbers).size).toBe(6);
      expect([...s.numbers].sort((a, b) => a - b)).toEqual(s.numbers);
      expect(s.numbers.every((n) => n >= 1 && n <= 45)).toBe(true);
    }
  });

  it('합계 조건 때문에 시도가 많이 걸려도 세트가 서로 겹치지 않는다 (겹침 허용 카운터는 따로)', () => {
    // 고정 1·2·3·4 + 나머지 둘의 합 11~13 → 가능한 조합은 (5,6)(5,7)(5,8)(6,7) 4개뿐이라 시도 대부분이 버려진다
    for (const seed of [11, 12, 13, 14, 15]) {
      const r = recommend({ ...base, fixed: [1, 2, 3, 4], sumRange: [21, 23], sets: 4 }, someDraws, even, seededRng(seed));
      expect(new Set(r.map((s) => s.numbers.join(','))).size).toBe(4);
    }
  });

  it('고정수는 항상 들어가고 제외수는 절대 안 들어간다', () => {
    const r = recommend({ ...base, fixed: [7, 33], excluded: [1, 2, 3, 4, 5, 6, 8, 9, 10], sets: 50 }, someDraws, even, seededRng(2));
    for (const s of r) {
      expect(s.numbers).toEqual(expect.arrayContaining([7, 33]));
      expect(s.numbers.some((n) => [1, 2, 3, 4, 5, 6, 8, 9, 10].includes(n))).toBe(false);
    }
  });

  it('홀짝 3:3 을 고르면 모든 세트가 홀수 3개', () => {
    const r = recommend({ ...base, oddEven: '3:3', sets: 30 }, someDraws, even, seededRng(3));
    expect(r.every((s) => s.numbers.filter((n) => n % 2).length === 3)).toBe(true);
  });

  it('합계 범위를 지킨다', () => {
    const r = recommend({ ...base, sumRange: [100, 140], sets: 30 }, someDraws, even, seededRng(4));
    expect(r.every((s) => s.sum >= 100 && s.sum <= 140)).toBe(true);
  });

  it('사주 100%면 사주에 부족한 오행의 번호가 넘치는 오행보다 훨씬 자주 나온다', () => {
    const counts: Record<Element, number> = { 목: 4, 화: 1, 토: 3, 금: 0, 수: 0 };
    const r = recommend({ ...base, sajuRatio: 1, sets: 400 }, someDraws, counts, seededRng(5));
    const picks = r.flatMap((s) => s.numbers);
    const share = (e: Element) => picks.filter((n) => numberElement(n) === e).length / picks.length;
    expect(share('금')).toBeGreaterThan(share('목') * 2);
  });

  it('통계 "많이 나온" 방식, 통계 100%면 매번 나온 번호가 거의 항상 뽑힌다', () => {
    const draws = Array.from({ length: 50 }, (_, i) => draw(i + 1, [7, 11 + (i % 30), 12, 13, 14, 15].map((n, j) => (j > 0 ? ((n + i * j) % 45) + 1 : n))));
    const r = recommend({ ...base, sajuRatio: 0, statMode: 'hot', sets: 100 }, draws, even, seededRng(6));
    expect(r.filter((s) => s.numbers.includes(7)).length).toBeGreaterThan(30);
  });

  it('통계 "덜 나온" 방식이면 최근 회차 번호보다 오래 안 나온 번호가 자주 뽑힌다', () => {
    // 1~40은 계속 나오고 41~45는 한 번도 안 나옴
    const draws = Array.from({ length: 40 }, (_, i) => draw(i + 1, [1, 2, 3, 4, 5, 6].map((n) => ((n * 7 + i * 6) % 40) + 1).filter((v, k, a) => a.indexOf(v) === k).concat([40]).slice(0, 6)));
    const r = recommend({ ...base, sajuRatio: 0, statMode: 'cold', sets: 200 }, draws, even, seededRng(7));
    const picks = r.flatMap((s) => s.numbers);
    const coldShare = picks.filter((n) => n >= 41).length / picks.length;
    expect(coldShare).toBeGreaterThan(5 / 45 * 2);
  });

  it('세트마다 설명용 정보(오행 분포, 홀짝, 합계)를 붙인다', () => {
    const [s] = recommend({ ...base, fixed: [4, 9, 14, 19, 24, 29], sets: 1 }, someDraws, even, seededRng(8));
    expect(s.numbers).toEqual([4, 9, 14, 19, 24, 29]);
    expect(s.sum).toBe(99);
    expect(s.odd).toBe(3);
    expect(s.elements.금).toBe(6);
  });

  it('조건을 만족할 수 없으면 이유를 담은 오류', () => {
    expect(() => recommend({ ...base, fixed: [1, 2, 3, 4, 5, 6, 7] }, someDraws, even)).toThrow(/고정수/);
    expect(() => recommend({ ...base, excluded: Array.from({ length: 40 }, (_, i) => i + 1) }, someDraws, even)).toThrow(/번호가 부족/);
    expect(() => recommend({ ...base, fixed: [1, 3, 5, 7], oddEven: '3:3' }, someDraws, even)).toThrow(/홀짝/);
  });
});

describe('checkTicket', () => {
  const d = draw(1, [10, 23, 29, 33, 37, 40], 16);
  it.each([
    [[10, 23, 29, 33, 37, 40], 1],
    [[10, 23, 29, 33, 37, 16], 2],
    [[10, 23, 29, 33, 37, 1], 3],
    [[10, 23, 29, 33, 1, 2], 4],
    [[10, 23, 29, 1, 2, 3], 5],
    [[10, 23, 1, 2, 3, 16], null],
  ])('%j → %s등', (nums, rank) => {
    expect(checkTicket(nums, d).rank).toBe(rank);
  });
  it('맞힌 번호 목록도 돌려준다', () => {
    expect(checkTicket([10, 23, 1, 2, 3, 16], d)).toEqual({ rank: null, matched: [10, 23], bonusMatched: true });
  });
});

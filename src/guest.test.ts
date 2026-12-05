import { describe, expect, it } from 'vitest';
import { GUEST, NO_SAJU } from './guest';
import { recommend, sajuWeights } from './recommend';
import { fortuneNumbers } from './fortune';
import { createStore, type KV } from './store';
import type { Draw } from './draws';

function memoryKV(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}
// 1~6번이 매 회차 나온 기록
const draws: Draw[] = Array.from({ length: 60 }, (_, i) => ({ round: i + 1, numbers: [1, 2, 3, 4, 5, 6], bonus: 7, date: '2026-01-01' }));

describe('사주 없이 쓰기', () => {
  it('사주 정보가 없으면 모든 번호의 사주 가중치가 똑같다 (한쪽으로 쏠리지 않음)', () => {
    const w = sajuWeights(NO_SAJU);
    expect(new Set(w).size).toBe(1);
    expect(w.every((x) => Number.isFinite(x) && x > 0)).toBe(true);
  });

  it('통계 방식 "통계 안 씀"이면 사주도 통계도 없이 조건에 맞는 무작위 번호를 준다', () => {
    const sets = recommend({ sajuRatio: 0, statMode: 'balanced', fixed: [10], excluded: [20], oddEven: '3:3', sets: 5 }, [], NO_SAJU);
    expect(sets).toHaveLength(5);
    for (const s of sets) {
      expect(new Set(s.numbers).size).toBe(6);
      expect(s.numbers).toContain(10);
      expect(s.numbers).not.toContain(20);
      expect(s.odd).toBe(3);
    }
  });

  it('통계만 쓰면 많이 나온 번호가 더 자주 들어간다', () => {
    let hit = 0;
    for (let i = 0; i < 200; i++)
      hit += recommend({ sajuRatio: 0, statMode: 'hot', fixed: [], excluded: [], oddEven: 'any', sets: 1 }, draws, NO_SAJU)[0].numbers.filter((n) => n <= 6).length;
    expect(hit / 200).toBeGreaterThan(1.1); // 아무 기준 없이 고르면 평균 0.8개
  });

  it('운명 번호: 사주가 없어도 6개를 주고, 같은 조건이면 언제 열어도 같다', () => {
    const mix = { draws, sajuRatio: 0, statMode: 'hot' as const };
    const a = fortuneNumbers(null, 1253, mix);
    expect(a.numbers).toHaveLength(6);
    expect(new Set(a.numbers).size).toBe(6);
    expect(fortuneNumbers(null, 1253, mix).numbers).toEqual(a.numbers);
  });

  it('운명 번호: 회차가 바뀌면 번호도 바뀐다', () => {
    const mix = { draws, sajuRatio: 0, statMode: 'hot' as const };
    const list = [1253, 1254, 1255, 1256, 1257].map((r) => fortuneNumbers(null, r, mix).numbers.join());
    expect(new Set(list).size).toBeGreaterThan(1);
  });

  it('보관함: 설정·기록·내 번호가 "사주 없이" 이름으로 따로 저장된다', () => {
    const s = createStore(memoryKV());
    const p = s.saveProfile({ name: '나', birth: { calendar: 'solar', year: 2000, month: 1, day: 1 } });
    s.addHistory({ profileId: GUEST.id, profileName: GUEST.name, round: 1253, sets: [[1, 2, 3, 4, 5, 6]] });
    s.addHistory({ profileId: p.id, profileName: p.name, round: 1253, sets: [[7, 8, 9, 10, 11, 12]] });
    expect(s.history(GUEST).map((h) => h.sets[0][0])).toEqual([1]);
    expect(s.history(p).map((h) => h.sets[0][0])).toEqual([7]);
    s.addMyNumber(GUEST.id, { label: '생일', numbers: [1, 2, 3, 4, 5, 6] });
    expect(s.myNumbers(GUEST.id)).toHaveLength(1);
    expect(s.myNumbers(p.id)).toHaveLength(0);
  });
});

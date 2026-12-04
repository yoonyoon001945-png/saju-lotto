import { describe, expect, it } from 'vitest';
import { expectedLatestRound, syncMissing } from './sync';
import type { Draw } from './draws';

const d1252: Draw = { round: 1252, numbers: [9, 19, 23, 28, 33, 44], bonus: 43, date: '2026-11-28' };
const kst = (s: string) => new Date(s + '+09:00');

describe('expectedLatestRound (매주 토요일 밤 9시 이후 결과가 나온다고 본다)', () => {
  it('다음 토요일 밤 9시 전이면 그대로', () => {
    expect(expectedLatestRound(d1252, kst('2026-12-05T20:59:00'))).toBe(1252);
  });
  it('다음 토요일 밤 9시가 지나면 한 회차 늘어난다', () => {
    expect(expectedLatestRound(d1252, kst('2026-12-05T21:00:00'))).toBe(1253);
  });
  it('몇 주 동안 앱을 안 켰으면 그만큼 늘어난다', () => {
    expect(expectedLatestRound(d1252, kst('2026-12-27T10:00:00'))).toBe(1256);
  });
});

describe('syncMissing', () => {
  const fake = (rounds: number[]) => async (r: number) => {
    if (!rounds.includes(r)) throw new Error('아직 없음');
    return { ...d1252, round: r };
  };

  it('빠진 회차를 차례로 받아 돌려준다', async () => {
    const got = await syncMissing(d1252, kst('2026-12-20T22:00:00'), fake([1253, 1254, 1255]));
    expect(got.map((d) => d.round)).toEqual([1253, 1254, 1255]);
  });

  it('받을 때가 안 됐으면 아무것도 부르지 않는다', async () => {
    let called = 0;
    const got = await syncMissing(d1252, kst('2026-12-01T10:00:00'), async () => { called++; return d1252; });
    expect(got).toEqual([]);
    expect(called).toBe(0);
  });

  it('중간에 실패하면 그 앞까지 받은 것만 돌려준다 (추첨 결과가 늦게 올라온 경우 등)', async () => {
    const got = await syncMissing(d1252, kst('2026-12-20T22:00:00'), fake([1253]));
    expect(got.map((d) => d.round)).toEqual([1253]);
  });
});

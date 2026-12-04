import { describe, expect, it } from 'vitest';
import { expectedLatestRound } from './sync';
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

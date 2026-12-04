import { describe, expect, it } from 'vitest';
import { BRANCH_SLOTS, parseDate, parseTime, wallTimeForBranch } from './birthText';
import { computeSaju } from './saju';

describe('생년월일 한 줄 읽기', () => {
  it.each([
    ['19850315', { year: 1985, month: 3, day: 15 }],
    ['1985.3.15', { year: 1985, month: 3, day: 15 }],
    ['1985-03-15', { year: 1985, month: 3, day: 15 }],
    ['1985/3/15', { year: 1985, month: 3, day: 15 }],
    ['1985 3 15', { year: 1985, month: 3, day: 15 }],
    ['1985년 3월 15일', { year: 1985, month: 3, day: 15 }],
    [' 2000.1.1. ', { year: 2000, month: 1, day: 1 }],
  ])('%s', (text, want) => {
    expect(parseDate(text, 2026)).toEqual(want);
  });

  it('두 자리 연도: 올해보다 뒤면 1900년대, 아니면 2000년대', () => {
    expect(parseDate('850315', 2026)).toEqual({ year: 1985, month: 3, day: 15 });
    expect(parseDate('100505', 2026)).toEqual({ year: 2010, month: 5, day: 5 });
    expect(parseDate('85.3.15', 2026)).toEqual({ year: 1985, month: 3, day: 15 });
  });

  it('잘못된 날짜는 null', () => {
    expect(parseDate('', 2026)).toBeNull();
    expect(parseDate('1985', 2026)).toBeNull();
    expect(parseDate('19851345', 2026)).toBeNull();
    expect(parseDate('1985.2.30', 2026)).toBeNull();
    expect(parseDate('abc', 2026)).toBeNull();
  });

  it('음력은 30일까지 날짜 검사를 느슨하게 한다 (2월 30일 가능)', () => {
    expect(parseDate('1985.2.30', 2026, 'lunar')).toEqual({ year: 1985, month: 2, day: 30 });
    expect(parseDate('1985.2.31', 2026, 'lunar')).toBeNull();
  });
});

describe('태어난 시간 한 줄 읽기', () => {
  it.each([
    ['0930', { hour: 9, minute: 30 }],
    ['930', { hour: 9, minute: 30 }],
    ['9:30', { hour: 9, minute: 30 }],
    ['09시 30분', { hour: 9, minute: 30 }],
    ['15', { hour: 15, minute: 0 }],
    ['15시', { hour: 15, minute: 0 }],
    ['오후 3시 20분', { hour: 15, minute: 20 }],
    ['오후 12시', { hour: 12, minute: 0 }],
    ['오전 12시 10분', { hour: 0, minute: 10 }],
    ['pm 3:05', { hour: 15, minute: 5 }],
  ])('%s', (text, want) => {
    expect(parseTime(text)).toEqual(want);
  });

  it('잘못된 시간은 null', () => {
    expect(parseTime('')).toBeNull();
    expect(parseTime('25:00')).toBeNull();
    expect(parseTime('9:75')).toBeNull();
    expect(parseTime('아침')).toBeNull();
  });
});

describe('띠 시간(자시~해시)으로 고르기', () => {
  it('12개 시간대', () => {
    expect(BRANCH_SLOTS.map((s) => s.name)).toEqual(['자시', '축시', '인시', '묘시', '진시', '사시', '오시', '미시', '신시', '유시', '술시', '해시']);
  });

  it.each([
    ['서울 평범한 날', { calendar: 'solar', year: 1985, month: 3, day: 15, place: 'seoul' }],
    ['부산', { calendar: 'solar', year: 1985, month: 3, day: 15, place: 'busan' }],
    ['서머타임 때', { calendar: 'solar', year: 1988, month: 7, day: 1, place: 'seoul' }],
  ] as const)('고른 시간대가 그대로 시주가 된다: %s', (_, base) => {
    BRANCH_SLOTS.forEach((slot, i) => {
      const t = wallTimeForBranch(i, base);
      const s = computeSaju({ ...base, ...t });
      expect(s.pillars[3].branch).toBe(slot.hanja);
    });
  });
});

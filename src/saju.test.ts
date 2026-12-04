import { describe, expect, it } from 'vitest';
import { computeSaju } from './saju';

const gz = (s: ReturnType<typeof computeSaju>) => s.pillars.map((p) => p.stem + p.branch);

describe('computeSaju', () => {
  it('2000년 1월 1일 낮 12시 30분(한국 시각)은 己卯년 丙子월 戊午일 戊午시', () => {
    const s = computeSaju({ calendar: 'solar', year: 2000, month: 1, day: 1, hour: 12, minute: 30 });
    expect(gz(s)).toEqual(['己卯', '丙子', '戊午', '戊午']);
  });

  it('오행 개수는 여덟 글자의 천간·지지를 센다', () => {
    const s = computeSaju({ calendar: 'solar', year: 2000, month: 1, day: 1, hour: 12, minute: 30 });
    // 己토 卯목 丙화 子수 戊토 午화 戊토 午화
    expect(s.elementCount).toEqual({ 목: 1, 화: 3, 토: 3, 금: 0, 수: 1 });
    expect(s.dayMaster).toEqual({ stem: '戊', element: '토' });
  });

  it('해는 설날이 아니라 입춘(2025-02-03 23:10)에 바뀐다', () => {
    expect(gz(computeSaju({ calendar: 'solar', year: 2025, month: 2, day: 3 }))[0]).toBe('甲辰');
    expect(gz(computeSaju({ calendar: 'solar', year: 2025, month: 2, day: 4 }))[0]).toBe('乙巳');
  });

  it('음력 1985년 1월 24일은 양력 1985년 3월 15일과 같은 사주', () => {
    const lunar = computeSaju({ calendar: 'lunar', year: 1985, month: 1, day: 24, hour: 9, minute: 30 });
    const solar = computeSaju({ calendar: 'solar', year: 1985, month: 3, day: 15, hour: 9, minute: 30 });
    expect(gz(lunar)).toEqual(gz(solar));
  });

  it('출생 시간을 모르면 기둥 3개, 오행 6글자만 쓴다', () => {
    const s = computeSaju({ calendar: 'solar', year: 1985, month: 3, day: 15 });
    expect(s.pillars).toHaveLength(3);
    expect(Object.values(s.elementCount).reduce((a, b) => a + b, 0)).toBe(6);
  });

  describe('시간 보정', () => {
    const hourBranch = (b: Parameters<typeof computeSaju>[0]) => computeSaju(b).pillars[3].branch;

    it('1988년 서머타임 기간의 오전 10시 30분은 실제 태양 시각 8시 58분이라 진시(辰)', () => {
      // 서머타임(UTC+10)이 없었다면 9시 58분 → 사시(巳)
      expect(hourBranch({ calendar: 'solar', year: 1988, month: 7, day: 1, hour: 10, minute: 30 })).toBe('辰');
    });

    it('1958년(표준시 UTC+8:30 시절) 오후 1시 10분은 태양 시각 1시 8분이라 미시(未)', () => {
      // 지금 표준시처럼 32분 빼면 12시 38분 → 오시(午)
      expect(hourBranch({ calendar: 'solar', year: 1958, month: 1, day: 15, hour: 13, minute: 10 })).toBe('未');
    });

    it('부산(동경 129.1도)은 서울보다 보정이 8분 적다: 오후 1시 28분은 부산 미시, 서울 오시', () => {
      const b = { calendar: 'solar' as const, year: 2000, month: 1, day: 1, hour: 13, minute: 28 };
      expect(hourBranch({ ...b, place: 'busan' })).toBe('未');
      expect(hourBranch({ ...b, place: 'seoul' })).toBe('午');
    });

    it('밤 11시 넘어 태어나면 기본은 다음 날 일주, "그날로 보기"를 고르면 그날 일주', () => {
      const b = { calendar: 'solar' as const, year: 2000, month: 1, day: 1, hour: 23, minute: 50 };
      expect(computeSaju(b).pillars[2].stem + computeSaju(b).pillars[2].branch).toBe('己未');
      const same = computeSaju({ ...b, ziSect: 'same' });
      expect(same.pillars[2].stem + same.pillars[2].branch).toBe('戊午');
    });

    it('보정 내용을 설명용으로 알려 준다', () => {
      expect(computeSaju({ calendar: 'solar', year: 1988, month: 7, day: 1, hour: 10, minute: 30 }).correction).toEqual({ minutes: -92, dst: true, place: '서울' });
      expect(computeSaju({ calendar: 'solar', year: 2000, month: 1, day: 1, hour: 10, place: 'busan' }).correction).toEqual({ minutes: -24, dst: false, place: '부산' });
    });
  });
});

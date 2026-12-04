import { describe, expect, it } from 'vitest';
import { findPlace, REGIONS } from './places';
import { computeSaju } from './saju';

describe('태어난 곳 (전국 시·군)', () => {
  it('17개 시·도가 모두 있다', () => {
    expect(REGIONS.map((r) => r.name)).toEqual([
      '서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종',
      '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주',
    ]);
  });

  it('작은 군도 고를 수 있다 (울릉·단양·진도)', () => {
    expect(findPlace('경북 울릉').name).toBe('울릉');
    expect(findPlace('충북 단양').name).toBe('단양');
    expect(findPlace('전남 진도').name).toBe('진도');
  });

  it('예전에 저장한 값(busan, suwon …)도 그대로 읽힌다', () => {
    expect(findPlace('busan')).toMatchObject({ id: '부산', name: '부산' });
    expect(findPlace('suwon')).toMatchObject({ id: '경기 수원', name: '수원' });
    expect(findPlace('mokpo').id).toBe('전남 목포');
  });

  it('모르는 값이나 빈 값은 서울로 본다', () => {
    expect(findPlace(undefined).id).toBe('서울');
    expect(findPlace('없는곳').id).toBe('서울');
  });

  it('경도가 다르면 시간 보정이 달라진다: 울릉은 서울보다 약 16분 이르다', () => {
    const base = { calendar: 'solar' as const, year: 2000, month: 1, day: 1, hour: 10 };
    const seoul = computeSaju({ ...base, place: '서울' }).correction!;
    const ulleung = computeSaju({ ...base, place: '경북 울릉' }).correction!;
    expect(ulleung.place).toBe('울릉');
    expect(ulleung.minutes - seoul.minutes).toBe(16);
  });
});

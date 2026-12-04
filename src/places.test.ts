import { describe, expect, it } from 'vitest';
import { findPlace, placeLabel, REGIONS, searchPlaces } from './places';
import { computeSaju } from './saju';

describe('태어난 곳 (전국 시·군)', () => {
  it('17개 시·도와 북한이 있다', () => {
    expect(REGIONS.map((r) => r.name)).toEqual([
      '서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종',
      '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주', '북한',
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
    expect(ulleung.place).toBe('경북 울릉');
    expect(ulleung.minutes - seoul.minutes).toBe(16);
  });

  it('이름이 같은 곳은 시·도를 붙여 구분한다', () => {
    expect(placeLabel(findPlace('강원 고성'))).toBe('강원 고성');
    expect(placeLabel(findPlace('부산'))).toBe('부산');
    expect(placeLabel(findPlace('제주'))).toBe('제주');
  });

  it('북한 출생: 평양 시계(2015~2018년 UTC+8:30)로 읽는다', () => {
    // 2016-06-01 10:00 평양 시계 = 01:30 세계시 → 태양 시각 09:53 (경도 125.75°)
    const c = computeSaju({ calendar: 'solar', year: 2016, month: 6, day: 1, hour: 10, place: '북한 평양' }).correction!;
    expect(c.minutes).toBe(-7);
    expect(c.place).toBe('북한 평양');
  });
});

describe('글자로 출생지 찾기', () => {
  it('시·군 이름 일부로 찾는다', () => {
    expect(searchPlaces('울릉').map(placeLabel)).toEqual(['경북 울릉']);
  });

  it('같은 이름이 여러 곳이면 모두 보여 준다', () => {
    expect(searchPlaces('고성').map(placeLabel)).toEqual(['강원 고성', '경남 고성']);
    expect(searchPlaces('광주').map(placeLabel)).toEqual(['광주', '경기 광주']);
  });

  it('시·도 이름과 띄어 써도 찾는다', () => {
    expect(searchPlaces('경남고성').map(placeLabel)).toEqual(['경남 고성']);
    expect(searchPlaces('전남 진도').map(placeLabel)).toEqual(['전남 진도']);
  });

  it('빈 글자는 아무것도 찾지 않는다', () => {
    expect(searchPlaces('  ')).toEqual([]);
  });
});

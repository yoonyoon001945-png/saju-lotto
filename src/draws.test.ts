import { describe, expect, it } from 'vitest';
import { parseDrawResponse, nextDrawInfo, isValidDraw, validDraws, type Draw } from './draws';

// 동행복권 실제 응답(1회차)에서 필요한 부분
const item = { ltEpsd: 1, tm1WnNo: 10, tm2WnNo: 23, tm3WnNo: 29, tm4WnNo: 33, tm5WnNo: 37, tm6WnNo: 40, bnsWnNo: 16, ltRflYmd: '20021207' };
const wrap = (o: Record<string, unknown>) => ({ data: { list: [{ ...item, ...o }] } });

describe('parseDrawResponse', () => {
  it('동행복권 응답을 회차·번호·보너스·날짜로 바꾼다', () => {
    expect(parseDrawResponse(wrap({}))).toEqual({ round: 1, numbers: [10, 23, 29, 33, 37, 40], bonus: 16, date: '2002-12-07' });
  });
  it('목록이 비어 있으면 null', () => {
    expect(parseDrawResponse({ data: { list: [] } })).toBeNull();
  });
  it('번호가 섞여 와도 오름차순으로 정리', () => {
    expect(parseDrawResponse(wrap({ tm1WnNo: 40, tm6WnNo: 10 }))?.numbers).toEqual([10, 23, 29, 33, 37, 40]);
  });
  it.each([
    ['회차 0', { ltEpsd: 0 }],
    ['회차 소수', { ltEpsd: 1.5 }],
    ['회차 문자열', { ltEpsd: '1' }],
    ['번호 null', { tm3WnNo: null }],
    ['번호 문자열', { tm3WnNo: '29' }],
    ['번호 0', { tm3WnNo: 0 }],
    ['번호 46', { tm3WnNo: 46 }],
    ['번호 소수', { tm3WnNo: 29.5 }],
    ['번호 중복', { tm2WnNo: 10 }],
    ['보너스 범위 밖', { bnsWnNo: 99 }],
    ['보너스가 번호와 겹침', { bnsWnNo: 10 }],
    ['날짜 짧음', { ltRflYmd: '2002127' }],
    ['날짜 문자 섞임', { ltRflYmd: '2002120a' }],
    ['없는 날짜', { ltRflYmd: '20021345' }],
    ['날짜 숫자형', { ltRflYmd: 20021207 }],
    ['번호에 HTML', { tm1WnNo: '<img src=x onerror=alert(1)>' }],
  ])('하나라도 틀리면 null: %s', (_n, o) => {
    expect(parseDrawResponse(wrap(o))).toBeNull();
  });
  it('엉뚱한 모양이면 null', () => {
    expect(parseDrawResponse(null)).toBeNull();
    expect(parseDrawResponse('x')).toBeNull();
    expect(parseDrawResponse({ data: { list: 'x' } })).toBeNull();
  });
});

describe('isValidDraw / validDraws (저장된 값 검사)', () => {
  const ok: Draw = { round: 5, numbers: [1, 2, 3, 4, 5, 6], bonus: 7, date: '2003-01-04' };
  it('올바른 회차는 통과', () => { expect(isValidDraw(ok)).toBe(true); });
  it.each([
    [{ ...ok, round: -1 }], [{ ...ok, numbers: [1, 2, 3, 4, 5] }], [{ ...ok, numbers: [1, 2, 3, 4, 5, '6'] }],
    [{ ...ok, bonus: 3 }], [{ ...ok, date: '20030104' }], [{ ...ok, date: '2003-13-04' }], [null], ['x'],
  ])('틀린 것은 거른다 %#', (d) => { expect(isValidDraw(d)).toBe(false); });
  it('목록에서 틀린 것은 버리고 중복 회차는 하나만, 회차순으로', () => {
    const b: Draw = { ...ok, round: 3 };
    expect(validDraws([ok, { ...ok, bonus: 99 }, b, ok, 'x'])).toEqual([b, ok]);
    expect(validDraws('nope')).toEqual([]);
  });
});

describe('nextDrawInfo (한국 시각, 토요일 20:00 판매 마감)', () => {
  const l: Draw = { round: 1252, numbers: [9, 19, 23, 28, 33, 44], bonus: 43, date: '2026-11-28' };
  const kst = (s: string) => new Date(s + '+09:00');
  it('마감 전이면 최신 다음 회차, 날짜는 7일 뒤 토요일', () => {
    expect(nextDrawInfo(l, kst('2026-12-05T19:59:00'))).toEqual({ round: 1253, date: '2026-12-05' });
  });
  it('토요일 20:00 이후엔 한 회차 건너뛴다', () => {
    expect(nextDrawInfo(l, kst('2026-12-05T20:00:00'))).toEqual({ round: 1254, date: '2026-12-12' });
  });
  it('몇 주 지나면 그만큼 건너뛴다', () => {
    expect(nextDrawInfo(l, kst('2026-12-27T10:00:00'))).toEqual({ round: 1256, date: '2027-01-02' });
  });
  it('UTC 로는 아직 같은 날이어도 한국 시각으로 판단', () => {
    // 2026-12-05T11:30Z = 한국 20:30
    expect(nextDrawInfo(l, new Date('2026-12-05T11:30:00Z')).round).toBe(1254);
  });
});

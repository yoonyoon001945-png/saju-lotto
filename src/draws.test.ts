import { describe, expect, it } from 'vitest';
import { parseDrawResponse, nextDrawInfo } from './draws';

// 동행복권 실제 응답(1회차)에서 필요한 부분
const sample = {
  data: { list: [{ ltEpsd: 1, tm1WnNo: 10, tm2WnNo: 23, tm3WnNo: 29, tm4WnNo: 33, tm5WnNo: 37, tm6WnNo: 40, bnsWnNo: 16, ltRflYmd: '20021207' }] },
};

describe('parseDrawResponse', () => {
  it('동행복권 응답을 회차·번호·보너스·날짜로 바꾼다', () => {
    expect(parseDrawResponse(sample)).toEqual({ round: 1, numbers: [10, 23, 29, 33, 37, 40], bonus: 16, date: '2002-12-07' });
  });
  it('목록이 비어 있으면 null', () => {
    expect(parseDrawResponse({ data: { list: [] } })).toBeNull();
  });
});

describe('nextDrawInfo', () => {
  it('최신 회차 다음 회차는 7일 뒤 토요일', () => {
    expect(nextDrawInfo({ round: 1252, numbers: [9, 19, 23, 28, 33, 44], bonus: 43, date: '2026-11-28' })).toEqual({ round: 1253, date: '2026-12-05' });
  });
});

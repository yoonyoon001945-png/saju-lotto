import { describe, expect, it } from 'vitest';
import {
  addDraws, expectedLatestRound, fetchNewer, fetchRoundChecked, hasHoles, isStale, shouldAutoSync, syncErrorMessage, withTimeout, SyncError,
} from './sync';
import type { Draw } from './draws';

const d1252: Draw = { round: 1252, numbers: [9, 19, 23, 28, 33, 44], bonus: 43, date: '2026-11-28' };
const kst = (s: string) => new Date(s + '+09:00');
const mk = (round: number): Draw => ({ round, numbers: [1, 2, 3, 4, 5, 6], bonus: 7, date: '2026-11-28' });
const raw = (round: number) => ({ data: { list: [{ ltEpsd: round, tm1WnNo: 1, tm2WnNo: 2, tm3WnNo: 3, tm4WnNo: 4, tm5WnNo: 5, tm6WnNo: 6, bnsWnNo: 7, ltRflYmd: '20261128' }] } });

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

describe('isStale / shouldAutoSync / hasHoles', () => {
  it('발표 시각이 지났는데 기록이 그대로면 오래된 것', () => {
    expect(isStale(d1252, kst('2026-12-05T20:30:00'))).toBe(false);
    expect(isStale(d1252, kst('2026-12-05T21:30:00'))).toBe(true);
  });
  it('구멍 찾기', () => {
    expect(hasHoles([mk(1), mk(2), mk(3)])).toBe(false);
    expect(hasHoles([mk(1), mk(3)])).toBe(true);
    expect(hasHoles([])).toBe(false);
  });
  it('이미 받는 중이거나 최신이면 자동으로 받지 않는다, 구멍이 있으면 받는다', () => {
    expect(shouldAutoSync([d1252], kst('2026-12-01T10:00:00'), false)).toBe(false);
    expect(shouldAutoSync([d1252], kst('2026-12-06T10:00:00'), false)).toBe(true);
    expect(shouldAutoSync([d1252], kst('2026-12-06T10:00:00'), true)).toBe(false);
    expect(shouldAutoSync([mk(1), mk(3)], kst('2026-11-29T10:00:00'), false)).toBe(true);
    expect(shouldAutoSync([], kst('2026-12-06T10:00:00'), false)).toBe(false);
  });
});

describe('fetchRoundChecked (받은 회차가 요청한 회차인지 확인)', () => {
  it('요청한 회차면 통과', async () => {
    expect((await fetchRoundChecked(async () => raw(7), 7)).round).toBe(7);
  });
  it('다른 회차가 오면 오류 (엉뚱한 회차 저장 방지)', async () => {
    await expect(fetchRoundChecked(async () => raw(9), 7)).rejects.toMatchObject({ kind: 'bad-response' });
  });
  it('요청보다 작은 회차이거나 목록이 비면 아직 발표 전', async () => {
    await expect(fetchRoundChecked(async () => raw(6), 7)).rejects.toMatchObject({ kind: 'not-yet' });
    await expect(fetchRoundChecked(async () => ({ data: { list: [] } }), 7)).rejects.toMatchObject({ kind: 'not-yet' });
  });
  it('형식이 틀리면 사이트 응답 이상', async () => {
    const bad = raw(7);
    (bad.data.list[0] as Record<string, unknown>).tm1WnNo = null;
    await expect(fetchRoundChecked(async () => bad, 7)).rejects.toMatchObject({ kind: 'bad-response' });
  });
  it('통신 자체가 실패하면 인터넷 없음, SyncError 는 그대로', async () => {
    await expect(fetchRoundChecked(async () => { throw new TypeError('Failed to fetch'); }, 7)).rejects.toMatchObject({ kind: 'offline' });
    await expect(fetchRoundChecked(async () => { throw new SyncError('bad-response', 'x'); }, 7)).rejects.toMatchObject({ kind: 'bad-response' });
  });
  it('회차 없이 최신을 받을 때는 어느 회차든 통과', async () => {
    expect((await fetchRoundChecked(async () => raw(1300))).round).toBe(1300);
  });
});

describe('fetchNewer (빠진 회차 받기)', () => {
  it('최신까지 빠진 회차를 순서대로 받는다', async () => {
    const r = await fetchNewer(async (n) => raw(n ?? 5), [mk(1), mk(2)]);
    expect(r.added.map((d) => d.round)).toEqual([3, 4, 5]);
    expect(r.error).toBeUndefined();
  });
  it('중간에 실패하면 받은 데까지 돌려주고 오류도 알린다', async () => {
    const f = async (n?: number) => { if (n === 4) throw new SyncError('offline', 'x'); return raw(n ?? 5); };
    const r = await fetchNewer(f, [mk(1), mk(2)]);
    expect(r.added.map((d) => d.round)).toEqual([3]);
    expect(r.error?.kind).toBe('offline');
  });
  it('최신 확인 자체가 실패하면 아무것도 없고 오류', async () => {
    const r = await fetchNewer(async () => { throw new SyncError('bad-response', 'x'); }, [mk(1)]);
    expect(r.added).toEqual([]);
    expect(r.error?.kind).toBe('bad-response');
  });
  it('이미 최신이면 아무것도 받지 않는다', async () => {
    const r = await fetchNewer(async (n) => raw(n ?? 2), [mk(1), mk(2)]);
    expect(r.added).toEqual([]);
  });
  it('가운데 구멍도 다시 받는다 (저장값에서 버려진 회차)', async () => {
    const r = await fetchNewer(async (n) => raw(n ?? 4), [mk(1), mk(3), mk(4)]);
    expect(r.added.map((d) => d.round)).toEqual([2]);
  });
});

describe('addDraws (저장할 것만 고르기)', () => {
  it('이미 있는 회차·틀린 회차는 빼고 새 것만', () => {
    const bad = { ...mk(9), bonus: 1 };
    expect(addDraws([mk(1), mk(2)], [mk(2), mk(3), bad, mk(3)]).map((d) => d.round)).toEqual([3]);
  });
});

describe('withTimeout (시간 제한)', () => {
  it('시간 안에 끝나면 결과', async () => {
    expect(await withTimeout(async () => 'ok', 100)).toBe('ok');
  });
  it('시간이 지나면 신호를 보내고 오류(offline)로 끝낸다', async () => {
    let aborted = false;
    const p = withTimeout((signal) => new Promise<string>((res) => { signal.addEventListener('abort', () => { aborted = true; }); setTimeout(() => res('late'), 500); }), 30);
    await expect(p).rejects.toMatchObject({ kind: 'offline' });
    expect(aborted).toBe(true);
  });
});

describe('syncErrorMessage', () => {
  it('종류별 안내가 다르다', () => {
    const m = (['offline', 'bad-response', 'not-yet'] as const).map(syncErrorMessage);
    expect(new Set(m).size).toBe(3);
    expect(m[0]).toContain('인터넷');
    expect(m[2]).toContain('발표');
  });
});

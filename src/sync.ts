import { isValidDraw, parseDrawResponse, type Draw } from './draws';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** 로또는 매주 토요일 저녁 8시 35분쯤 추첨한다. 결과가 올라오는 밤 9시 이후를 기준으로 본다. */
export function expectedLatestRound(latest: Draw, now: Date): number {
  const published = new Date(`${latest.date}T21:00:00+09:00`).getTime();
  return latest.round + Math.max(0, Math.floor((now.getTime() - published) / WEEK));
}

/** 발표 시각이 지났는데 기록이 아직 그 회차까지 없으면 오래된 것 (번호 저장을 막는다) */
export const isStale = (latest: Draw, now: Date) => expectedLatestRound(latest, now) > latest.round;

/** 회차순으로 정렬된 목록 가운데 빠진 회차가 있는지 */
export function hasHoles(sorted: Draw[]): boolean {
  return sorted.length > 0 && sorted[sorted.length - 1].round - sorted[0].round + 1 !== sorted.length;
}

/** 앱을 켤 때·화면으로 돌아올 때 자동으로 새 회차를 받을지 */
export function shouldAutoSync(draws: Draw[], now: Date, syncing: boolean): boolean {
  const l = draws[draws.length - 1];
  if (syncing || !l) return false;
  return isStale(l, now) || hasHoles(draws);
}

// ───────── 오류 종류 ─────────
export type SyncErrorKind = 'offline' | 'bad-response' | 'not-yet';
export class SyncError extends Error {
  constructor(public kind: SyncErrorKind, message: string = kind) { super(message); this.name = 'SyncError'; }
}
export const toSyncError = (e: unknown): SyncError => (e instanceof SyncError ? e : new SyncError('offline', (e as Error)?.message ?? String(e)));

const MESSAGES: Record<SyncErrorKind, string> = {
  offline: '인터넷에 연결되어 있지 않거나 응답이 없어요. 연결을 확인하고 다시 눌러 주세요.',
  'bad-response': '동행복권 사이트의 응답이 평소와 달라요. 잠시 뒤 다시 해 보세요.',
  'not-yet': '아직 발표 전이에요. 토요일 밤 9시쯤 이후에 다시 확인해 주세요.',
};
export const syncErrorMessage = (k: SyncErrorKind) => MESSAGES[k];

/** 시간이 지나면 신호(AbortSignal)를 보내고 offline 오류로 끝낸다. 신호를 무시하는 통신이어도 끝난다 */
export function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { ctl.abort(); reject(new SyncError('offline', '응답 시간 초과')); }, ms);
  });
  return Promise.race([run(ctl.signal), timeout]).finally(() => clearTimeout(timer));
}

// ───────── 받기 ─────────
export type GetJson = (round?: number) => Promise<unknown>;

/** 한 회차(없으면 최신)를 받아 검사한다. 요청한 회차와 다른 회차가 오면 버린다 */
export async function fetchRoundChecked(get: GetJson, round?: number): Promise<Draw> {
  let json: unknown;
  try { json = await get(round); } catch (e) { throw toSyncError(e); }
  const list = (json as { data?: { list?: unknown } } | null)?.data?.list;
  if (Array.isArray(list) && list.length === 0) throw new SyncError('not-yet', '아직 없는 회차');
  const d = parseDrawResponse(json);
  if (!d) throw new SyncError('bad-response', '응답 형식 이상');
  if (round !== undefined && d.round !== round) {
    throw new SyncError(d.round < round ? 'not-yet' : 'bad-response', `요청 ${round}회, 응답 ${d.round}회`);
  }
  return d;
}

/**
 * 최신 회차를 확인하고, 가진 기록에서 빠진 회차(맨 뒤와 가운데 구멍)를 받는다.
 * 도중에 실패해도 그때까지 받은 것은 돌려주고, 오류는 함께 알린다 (받은 데까지 저장하기 위해).
 */
export async function fetchNewer(get: GetJson, have: Draw[]): Promise<{ added: Draw[]; error?: SyncError }> {
  const added: Draw[] = [];
  try {
    const newest = await fetchRoundChecked(get);
    const known = new Set(have.map((d) => d.round));
    const first = have.length ? have[0].round : newest.round;
    for (let r = first; r < newest.round; r++) {
      if (known.has(r)) continue;
      added.push(await fetchRoundChecked(get, r));
    }
    if (!known.has(newest.round)) added.push(newest);
    return { added };
  } catch (e) {
    return { added, error: toSyncError(e) };
  }
}

/** 저장·화면에 더해도 되는 것만: 검사를 통과하고 이미 있는 회차가 아닌 것 */
export function addDraws(have: Draw[], added: Draw[]): Draw[] {
  const seen = new Set(have.map((d) => d.round));
  const out: Draw[] = [];
  for (const d of added) {
    if (!isValidDraw(d) || seen.has(d.round)) continue;
    seen.add(d.round);
    out.push(d);
  }
  return out;
}

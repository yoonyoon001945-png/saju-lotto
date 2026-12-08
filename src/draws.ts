export interface Draw {
  round: number;
  /** 오름차순 당첨번호 6개 */
  numbers: number[];
  bonus: number;
  /** YYYY-MM-DD */
  date: string;
}

const isBall = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 45;

/** YYYY-MM-DD 가 실제 있는 날짜인지 */
function isRealDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s;
}

/** 회차·번호 6개(1~45, 겹침 없음)·보너스(번호와 겹치지 않음)·날짜가 모두 맞는지. 화면(innerHTML)에는 이 검사를 통과한 정수만 들어간다 */
export function isValidDraw(d: unknown): d is Draw {
  if (typeof d !== 'object' || d === null) return false;
  const { round, numbers, bonus, date } = d as Record<string, unknown>;
  if (typeof round !== 'number' || !Number.isInteger(round) || round < 1) return false;
  if (!Array.isArray(numbers) || numbers.length !== 6 || !numbers.every(isBall)) return false;
  if (!isBall(bonus) || new Set([...numbers, bonus]).size !== 7) return false;
  return isRealDate(date);
}

/** 저장된 목록에서 맞는 것만 골라 회차순으로 (같은 회차는 앞의 것만) */
export function validDraws(list: unknown): Draw[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<number>();
  const out: Draw[] = [];
  for (const d of list) {
    if (!isValidDraw(d) || seen.has(d.round)) continue;
    seen.add(d.round);
    out.push({ round: d.round, numbers: [...d.numbers].sort((a, b) => a - b), bonus: d.bonus, date: d.date });
  }
  return out.sort((a, b) => a.round - b.round);
}

/** 동행복권 `lt645/selectPstLt645Info.do` 응답 → Draw. 하나라도 틀리면 null */
export function parseDrawResponse(json: unknown): Draw | null {
  const list = (json as { data?: { list?: unknown } } | null)?.data?.list;
  if (!Array.isArray(list)) return null;
  const item = list[0] as Record<string, unknown> | undefined;
  if (typeof item !== 'object' || item === null) return null;
  const d = item.ltRflYmd;
  if (typeof d !== 'string' || !/^\d{8}$/.test(d)) return null;
  const draw = {
    round: item.ltEpsd,
    numbers: [item.tm1WnNo, item.tm2WnNo, item.tm3WnNo, item.tm4WnNo, item.tm5WnNo, item.tm6WnNo],
    bonus: item.bnsWnNo,
    date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
  };
  if (!isValidDraw(draw)) return null;
  return { ...draw, numbers: [...draw.numbers].sort((a, b) => a - b) };
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * 지금 살 수 있는(아직 마감 전인) 다음 회차. 한국 시각 기준, 추첨 당일 토요일 20:00 에 판매가 끝난다.
 * 마지막 기록이 오래됐으면 계산한 회차가 최신+1 보다 커진다 (이때 저장은 막아야 한다: sync.ts 의 isStale).
 */
export function nextDrawInfo(latest: Draw, now: Date = new Date()): { round: number; date: string } {
  const base = new Date(latest.date + 'T00:00:00Z');
  for (let k = 1; ; k++) {
    const t = new Date(base.getTime() + 7 * k * DAY);
    const date = t.toISOString().slice(0, 10);
    const close = new Date(`${date}T20:00:00+09:00`).getTime();
    if (now.getTime() < close) return { round: latest.round + k, date };
  }
}

export const drawUrl = (base: string, round?: number) =>
  `${base}/lt645/selectPstLt645Info.do${round ? `?srchLtEpsd=${round}` : ''}`;

export interface Draw {
  round: number;
  /** 오름차순 당첨번호 6개 */
  numbers: number[];
  bonus: number;
  /** YYYY-MM-DD */
  date: string;
}

interface RawItem {
  ltEpsd: number;
  tm1WnNo: number; tm2WnNo: number; tm3WnNo: number; tm4WnNo: number; tm5WnNo: number; tm6WnNo: number;
  bnsWnNo: number;
  ltRflYmd: string;
}

/** 동행복권 `lt645/selectPstLt645Info.do` 응답 → Draw */
export function parseDrawResponse(json: unknown): Draw | null {
  const item = (json as { data?: { list?: RawItem[] } })?.data?.list?.[0];
  if (!item) return null;
  const numbers = [item.tm1WnNo, item.tm2WnNo, item.tm3WnNo, item.tm4WnNo, item.tm5WnNo, item.tm6WnNo].sort((a, b) => a - b);
  const d = item.ltRflYmd;
  return { round: item.ltEpsd, numbers, bonus: item.bnsWnNo, date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` };
}

export function nextDrawInfo(latest: Draw): { round: number; date: string } {
  const t = new Date(latest.date + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + 7);
  return { round: latest.round + 1, date: t.toISOString().slice(0, 10) };
}

export const drawUrl = (base: string, round?: number) =>
  `${base}/lt645/selectPstLt645Info.do${round ? `?srchLtEpsd=${round}` : ''}`;

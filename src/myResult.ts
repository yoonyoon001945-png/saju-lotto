import type { Draw } from './draws';
import { checkTicket } from './recommend';

export interface MineSummary {
  tickets: number;
  /** 5등 이상인 장수 */
  wins: number;
  bestRank: number | null;
  bestMatched: number;
}

/** 한 회차에 대한 내 번호 결과: 그 회차에 저장한 추천 번호 + 직접 등록한 번호 */
export function summarizeMine(draw: Draw, history: { round: number; sets: number[][] }[], mine: { numbers: number[] }[]): MineSummary | null {
  const tickets = [...history.filter((h) => h.round === draw.round).flatMap((h) => h.sets), ...mine.map((m) => m.numbers)];
  if (!tickets.length) return null;
  const results = tickets.map((t) => checkTicket(t, draw));
  const ranks = results.flatMap((r) => (r.rank ? [r.rank] : []));
  return {
    tickets: tickets.length,
    wins: ranks.length,
    bestRank: ranks.length ? Math.min(...ranks) : null,
    bestMatched: Math.max(...results.map((r) => r.matched.length)),
  };
}

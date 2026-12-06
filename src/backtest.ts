import type { Draw } from './draws';
import type { Element } from './saju';
import { checkTicket, recommend, type RecommendOptions, type Rng } from './recommend';

const C = (n: number, k: number): number => (k === 0 ? 1 : (C(n - 1, k - 1) * n) / k);

/** 로또 6/45 이론 확률 (어떤 번호를 고르든 똑같다) */
export const THEORY = (() => {
  const total = C(45, 6); // 8,145,060
  const ways = { 1: 1, 2: 6, 3: C(6, 5) * 38, 4: C(6, 4) * C(39, 2), 5: C(6, 3) * C(39, 3) } as Record<1 | 2 | 3 | 4 | 5, number>;
  const rankProb = Object.fromEntries(Object.entries(ways).map(([k, v]) => [k, v / total])) as Record<1 | 2 | 3 | 4 | 5, number>;
  const anyWin = Object.values(rankProb).reduce((a, b) => a + b, 0);
  /** 한 주에 n세트를 살 때 5등 이상이 하나라도 나올 확률 */
  const weekWin = (n: number) => 1 - (1 - anyWin) ** n;
  return { total, rankProb, anyWin, weekWin, avgMatched: (6 * 6) / 45 };
})();

export interface Tally {
  tickets: number;
  /** 맞힌 개수(0~6) → 장수 */
  matchCounts: Record<number, number>;
  rankCounts: Record<1 | 2 | 3 | 4 | 5, number>;
  avgMatched: number;
  /** 5등 이상 비율 (한 장당) */
  winRate: number;
  /** 5등 이상이 하나라도 나온 주(회차) 수. 한 주에 여러 세트를 사는 사람 눈높이의 숫자 */
  winRounds: number;
  best: { round: number; numbers: number[]; matched: number; rank: number | null } | null;
}

export interface BacktestResult {
  /** 한 주에 산 세트 수 */
  sets: number;
  rounds: number;
  fromRound: number;
  toRound: number;
  mine: Tally;
  /** 같은 장수를 완전 무작위로 골랐을 때 */
  random: Tally;
}

export interface BacktestInput {
  draws: Draw[];
  /** 최근 몇 회차를 시험할지 */
  lastRounds: number;
  /** 각 회차 직전 몇 회만 통계로 볼지 (없으면 그 이전 전체) */
  statRange?: number;
  options: RecommendOptions;
  elementCount: Record<Element, number>;
  rng?: Rng;
}

function newTally(): Tally {
  return { tickets: 0, matchCounts: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }, rankCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, avgMatched: 0, winRate: 0, winRounds: 0, best: null };
}

/** 한 장을 맞춰 보고 5등 이상이면 true */
function add(t: Tally, numbers: number[], d: Draw): boolean {
  const r = checkTicket(numbers, d);
  const m = r.matched.length;
  t.tickets++;
  t.matchCounts[m]++;
  if (r.rank) t.rankCounts[r.rank]++;
  const score = (x: { matched: number; rank: number | null }) => x.matched * 10 + (x.rank === 2 ? 5 : 0);
  if (!t.best || score({ matched: m, rank: r.rank }) > score(t.best)) t.best = { round: d.round, numbers, matched: m, rank: r.rank };
  return r.rank !== null;
}

function finish(t: Tally) {
  const total = Object.entries(t.matchCounts).reduce((a, [k, v]) => a + Number(k) * v, 0);
  t.avgMatched = t.tickets ? total / t.tickets : 0;
  t.winRate = t.tickets ? Object.values(t.rankCounts).reduce((a, b) => a + b, 0) / t.tickets : 0;
}

function randomTicket(rng: Rng): number[] {
  const pool = Array.from({ length: 45 }, (_, i) => i + 1);
  for (let i = 0; i < 6; i++) {
    const j = i + Math.floor(rng() * (45 - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 6).sort((a, b) => a - b);
}

/**
 * 지난 회차마다 "그 회차 추첨 전에 이 프로그램을 썼다면" 무엇을 추천했을지 만들어 실제 당첨번호와 맞춰 본다.
 * 각 회차는 그 이전 기록만 보고 추천한다 (미래를 미리 보지 않음).
 */
export function backtest(input: BacktestInput): BacktestResult {
  const rng = input.rng ?? Math.random;
  const sorted = [...input.draws].sort((a, b) => a.round - b.round);
  const start = Math.max(1, sorted.length - input.lastRounds);
  const mine = newTally();
  const random = newTally();
  for (let i = start; i < sorted.length; i++) {
    const target = sorted[i];
    const history = input.statRange ? sorted.slice(Math.max(0, i - input.statRange), i) : sorted.slice(0, i);
    // 한 주에 산 세트들 중 하나라도 5등 이상이면 그 주는 당첨 주
    let mineWon = false, randomWon = false;
    for (const s of recommend(input.options, history, input.elementCount, rng)) mineWon = add(mine, s.numbers, target) || mineWon;
    for (let k = 0; k < input.options.sets; k++) randomWon = add(random, randomTicket(rng), target) || randomWon;
    if (mineWon) mine.winRounds++;
    if (randomWon) random.winRounds++;
  }
  finish(mine);
  finish(random);
  return { sets: input.options.sets, rounds: sorted.length - start, fromRound: sorted[start]?.round ?? 0, toRound: sorted[sorted.length - 1]?.round ?? 0, mine, random };
}

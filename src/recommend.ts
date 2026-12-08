import type { Draw } from './draws';
import { seededRng, type Rng } from './seed';
import { tarotWeights } from './tarot';
import { ELEMENTS, type Element } from './saju';

export type StatMode = 'hot' | 'balanced' | 'cold';
export type OddEven = 'any' | '3:3' | '4:2' | '2:4';

export interface RecommendOptions {
  /** 사주 비중 0~1. 사주·타로를 뺀 나머지가 통계 비중 */
  sajuRatio: number;
  /** 타로 비중 0~1 (오늘 고른 카드가 있을 때만) */
  tarotRatio?: number;
  tarotCards?: number[];
  statMode: StatMode;
  fixed: number[];
  excluded: number[];
  /** 홀:짝 */
  oddEven: OddEven;
  sumRange?: [number, number];
  sets: number;
}

export interface TicketSet {
  numbers: number[];
  sum: number;
  odd: number;
  elements: Record<Element, number>;
}

export { seededRng, type Rng };

/** 하도(河圖) 수리: 끝자리 1·6 수, 2·7 화, 3·8 목, 4·9 금, 5·0 토 */
export function numberElement(n: number): Element {
  return (['토', '수', '화', '목', '금'] as Element[])[n % 5];
}

const ALL = Array.from({ length: 45 }, (_, i) => i + 1);

/** 사주에 부족한 오행일수록 무겁게 */
export function sajuWeights(elementCount: Record<Element, number>): number[] {
  const max = Math.max(...ELEMENTS.map((e) => elementCount[e]));
  return normalize(ALL.map((n) => max + 1 - elementCount[numberElement(n)]));
}

export function statWeights(draws: Draw[], mode: StatMode): number[] {
  if (mode === 'balanced' || draws.length === 0) return ALL.map(() => 1);
  if (mode === 'hot') {
    const freq = ALL.map(() => 0);
    for (const d of draws) for (const n of d.numbers) freq[n - 1]++;
    return normalize(freq.map((f) => f + 1));
  }
  // cold: 마지막으로 나온 뒤 몇 회차가 지났는지
  const latest = Math.max(...draws.map((d) => d.round));
  const first = Math.min(...draws.map((d) => d.round));
  const lastSeen = ALL.map(() => first - 1);
  for (const d of draws) for (const n of d.numbers) lastSeen[n - 1] = Math.max(lastSeen[n - 1], d.round);
  return normalize(lastSeen.map((r) => latest - r + 1));
}

function normalize(ws: number[]): number[] {
  const mean = ws.reduce((a, b) => a + b, 0) / ws.length;
  return ws.map((w) => w / mean);
}

export function recommend(opts: RecommendOptions, draws: Draw[], elementCount: Record<Element, number>, rng: Rng = Math.random): TicketSet[] {
  const fixed = [...new Set(opts.fixed)];
  const excluded = new Set(opts.excluded.filter((n) => !fixed.includes(n)));
  if (fixed.length > 6) throw new Error('고정수는 6개까지만 고를 수 있어요.');

  const pool = ALL.filter((n) => !fixed.includes(n) && !excluded.has(n));
  if (pool.length < 6 - fixed.length) throw new Error('제외수가 너무 많아서 고를 번호가 부족해요.');

  // 홀짝 조건이면 홀수 칸과 짝수 칸을 따로 채운다
  let needOdd: number | null = null;
  if (opts.oddEven !== 'any') {
    const targetOdd = Number(opts.oddEven.split(':')[0]);
    const fixedOdd = fixed.filter((n) => n % 2).length;
    needOdd = targetOdd - fixedOdd;
    const needEven = 6 - targetOdd - (fixed.length - fixedOdd);
    if (needOdd < 0 || needEven < 0) throw new Error(`고정수의 홀짝이 ${opts.oddEven} 조건과 맞지 않아요.`);
    if (pool.filter((n) => n % 2).length < needOdd || pool.filter((n) => n % 2 === 0).length < needEven)
      throw new Error(`제외수 때문에 홀짝 ${opts.oddEven} 를 만들 수 없어요.`);
  }

  const sw = sajuWeights(elementCount);
  const tw = statWeights(draws, opts.statMode);
  const r = Math.min(1, Math.max(0, opts.sajuRatio));
  const cards = opts.tarotCards ?? [];
  const t = cards.length ? Math.min(1 - r, Math.max(0, opts.tarotRatio ?? 0)) : 0;
  const cw = tarotWeights(cards);
  const weight = (n: number) => r * sw[n - 1] + t * cw[n - 1] + Math.max(0, 1 - r - t) * tw[n - 1];

  const one = (): number[] => {
    const rest = 6 - fixed.length;
    if (needOdd === null) return [...fixed, ...weightedPick(pool, rest, weight, rng)];
    return [
      ...fixed,
      ...weightedPick(pool.filter((n) => n % 2), needOdd, weight, rng),
      ...weightedPick(pool.filter((n) => n % 2 === 0), rest - needOdd, weight, rng),
    ];
  };

  const out: TicketSet[] = [];
  const seen = new Set<string>();
  let tries = 0;
  let dupSkips = 0; // 같은 세트가 또 나와서 버린 횟수 (합계 조건으로 버린 시도와 따로 센다)
  while (out.length < opts.sets) {
    if (++tries > 20000) throw new Error('조건이 너무 까다로워서 번호를 만들 수 없어요. 합계 범위나 제외수를 줄여 보세요.');
    const nums = one().sort((a, b) => a - b);
    const sum = nums.reduce((a, b) => a + b, 0);
    if (opts.sumRange && (sum < opts.sumRange[0] || sum > opts.sumRange[1])) continue;
    const key = nums.join(',');
    // 같은 세트가 겹치지 않게 (고정수 6개처럼 어쩔 수 없을 때는 허용)
    if (seen.has(key) && dupSkips < 2000) { dupSkips++; continue; }
    seen.add(key);
    out.push(describe(nums));
  }
  return out;
}

function describe(numbers: number[]): TicketSet {
  const elements = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 } as Record<Element, number>;
  for (const n of numbers) elements[numberElement(n)]++;
  return { numbers, sum: numbers.reduce((a, b) => a + b, 0), odd: numbers.filter((n) => n % 2).length, elements };
}

function weightedPick(pool: number[], k: number, weight: (n: number) => number, rng: Rng): number[] {
  const left = [...pool];
  const picked: number[] = [];
  for (let i = 0; i < k; i++) {
    const total = left.reduce((a, n) => a + weight(n), 0);
    let x = rng() * total;
    let idx = left.length - 1;
    for (let j = 0; j < left.length; j++) {
      x -= weight(left[j]);
      if (x <= 0) { idx = j; break; }
    }
    picked.push(left.splice(idx, 1)[0]);
  }
  return picked;
}

export interface CheckResult {
  rank: 1 | 2 | 3 | 4 | 5 | null;
  matched: number[];
  bonusMatched: boolean;
}

export function checkTicket(numbers: number[], draw: Draw): CheckResult {
  const matched = numbers.filter((n) => draw.numbers.includes(n));
  const bonusMatched = numbers.includes(draw.bonus);
  const m = matched.length;
  const rank = m === 6 ? 1 : m === 5 && bonusMatched ? 2 : m === 5 ? 3 : m === 4 ? 4 : m === 3 ? 5 : null;
  return { rank, matched, bonusMatched };
}

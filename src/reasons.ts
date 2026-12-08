import type { Draw } from './draws';
import { numberElement, type StatMode } from './recommend';
import { mixLabel, type Shares } from './mix';
import { CARDS, cardOfNumber } from './tarot';
import { ELEMENTS, type Element } from './saju';

export interface ReasonContext {
  sajuRatio: number;
  tarotRatio?: number;
  tarotCards?: number[];
  statMode: StatMode;
  fixed: number[];
  draws: Draw[];
  elementCount: Record<Element, number>;
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * 뽑힌 세트 전체를 한눈에 보는 분석 줄들. 세트가 몇 개든 줄 수는 거의 늘지 않는다.
 * 추천 엔진이 쓰는 기준(사주 부족 기운, 출현 횟수, 안 나온 회차)과 같은 잣대로만 설명한다.
 */
export function analyzeSets(sets: number[][], ctx: ReasonContext): string[] {
  const all = sets.flat();
  const lines: string[] = [];

  const fixedCount = new Set(all.filter((n) => ctx.fixed.includes(n))).size;
  const free = all.filter((n) => !ctx.fixed.includes(n));
  if (fixedCount) lines.push(`직접 고른 번호 ${fixedCount}개는 아래 사주·통계 계산에서 뺐어요`);

  // 사주: 부족한 기운에 해당하는 번호가 얼마나 들었는지
  const counts = ELEMENTS.map((e) => ctx.elementCount[e]);
  const min = Math.min(...counts);
  if (free.length && ctx.sajuRatio > 0 && Math.max(...counts) > min) {
    const weak = ELEMENTS.filter((e) => ctx.elementCount[e] === min);
    const hit = free.filter((n) => weak.includes(numberElement(n))).length;
    lines.push(`사주에 부족한 ${weak.join('·')} 기운 번호가 ${free.length}개 중 ${hit}개예요 (무작위라면 약 ${weak.length * 20}%)`);
  }

  // 타로: 오늘 고른 카드에 해당하는 번호가 얼마나 들었는지
  const tarot = ctx.tarotRatio ?? 0;
  const cards = ctx.tarotCards ?? [];
  if (free.length && tarot > 0 && cards.length) {
    const hit = free.filter((n) => cards.includes(cardOfNumber(n))).length;
    const base = Array.from({ length: 45 }, (_, i) => i + 1).filter((n) => cards.includes(cardOfNumber(n))).length;
    lines.push(`타로 카드(${cards.map((c) => CARDS[c].name).join('·')}) 번호가 ${free.length}개 중 ${hit}개예요 (무작위라면 약 ${Math.round((base / 45) * 100)}%)`);
  }

  // 통계: 뽑힌 번호가 전체 평균과 얼마나 다른지
  const total = ctx.draws.length;
  if (free.length && total > 0 && 1 - ctx.sajuRatio - tarot > 0.001 && ctx.statMode !== 'balanced') {
    if (ctx.statMode === 'hot') {
      const freq = new Map<number, number>();
      for (const d of ctx.draws) for (const n of d.numbers) freq.set(n, (freq.get(n) ?? 0) + 1);
      lines.push(`뽑힌 번호는 평균 ${avg(free.map((n) => freq.get(n) ?? 0)).toFixed(1)}회 출현한 번호예요 (전체 평균 ${((total * 6) / 45).toFixed(1)}회)`);
    } else {
      const last = new Map<number, number>();
      for (const d of ctx.draws) for (const n of d.numbers) last.set(n, Math.max(last.get(n) ?? 0, d.round));
      const latest = Math.max(...ctx.draws.map((d) => d.round));
      const gap = (n: number) => latest - (last.get(n) ?? 0);
      const everyone = Array.from({ length: 45 }, (_, i) => gap(i + 1));
      lines.push(`뽑힌 번호는 평균 ${avg(free.map(gap)).toFixed(1)}회차째 안 나온 번호예요 (전체 평균 ${avg(everyone).toFixed(1)}회차)`);
    }
  }

  // 홀짝·합계
  const odd = all.filter((n) => n % 2).length;
  const sums = sets.map((s) => s.reduce((a, b) => a + b, 0));
  const range = Math.min(...sums) === Math.max(...sums) ? `${sums[0]}` : `${Math.min(...sums)}~${Math.max(...sums)}`;
  lines.push(`홀수 ${odd}개 · 짝수 ${all.length - odd}개 · 세트 합계 ${range} (평균 ${Math.round(avg(sums))})`);

  // 세트끼리 겹친 번호
  if (sets.length > 1) {
    const times = new Map<number, number>();
    for (const n of all) times.set(n, (times.get(n) ?? 0) + 1);
    const dup = [...times].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 5);
    if (dup.length) lines.push(`여러 세트에 겹친 번호: ${dup.map(([n, c]) => `${n}(${c}번)`).join(', ')}`);
  }
  return lines;
}

/** 어떤 비율로 섞었는지 한 줄 */
export function mixSummary(shares: Shares, statMode: StatMode): string {
  const label = mixLabel(shares, statMode);
  return label === '무작위' ? '사주·타로·통계 없이 조건 안에서 무작위로 뽑았어요' : `${label}를 반영해 뽑았어요`;
}

export const REASON_NOTE = '이 분석은 번호가 뽑힐 "가중치"를 설명할 뿐이에요. 로또는 매번 독립적인 무작위라 당첨 확률은 달라지지 않아요.';

import type { Draw } from './draws';
import { numberElement, type StatMode } from './recommend';
import { ELEMENTS, type Element } from './saju';

export interface NumberReason {
  number: number;
  lines: string[];
}

export interface ReasonContext {
  sajuRatio: number;
  statMode: StatMode;
  fixed: number[];
  draws: Draw[];
  elementCount: Record<Element, number>;
}

const DIGITS: Record<Element, string> = { 수: '1·6', 화: '2·7', 목: '3·8', 금: '4·9', 토: '5·0' };

/** 번호마다 "왜 그 번호가 뽑힐 만했는지" 한두 줄. 추천 엔진이 쓰는 가중치와 같은 기준으로만 설명한다. */
export function explainSet(numbers: number[], ctx: ReasonContext): NumberReason[] {
  const counts = ELEMENTS.map((e) => ctx.elementCount[e]);
  const min = Math.min(...counts);
  const max = Math.max(...counts);
  const hasSaju = ctx.sajuRatio > 0 && max > min;

  const total = ctx.draws.length;
  const freq = new Map<number, number>();
  const lastSeen = new Map<number, number>();
  for (const d of ctx.draws) {
    for (const n of d.numbers) {
      freq.set(n, (freq.get(n) ?? 0) + 1);
      lastSeen.set(n, Math.max(lastSeen.get(n) ?? 0, d.round));
    }
  }
  const latest = total ? Math.max(...ctx.draws.map((d) => d.round)) : 0;
  const useStat = ctx.sajuRatio < 1 && total > 0;

  return numbers.map((n) => {
    if (ctx.fixed.includes(n)) return { number: n, lines: ['직접 고른 번호'] };
    const lines: string[] = [];

    if (hasSaju) {
      const e = numberElement(n);
      const c = ctx.elementCount[e];
      if (c === min) lines.push(`사주에 ${e} 기운이 부족해서 끝자리 ${DIGITS[e]}에 가중치를 더 줬어요`);
      else if (c === max) lines.push(`사주에 ${e} 기운이 많은 편이라 끝자리 ${DIGITS[e]}는 가중치를 덜 줬어요`);
    }

    if (useStat && ctx.statMode === 'hot') {
      lines.push(`지금까지 ${total}회차 중 ${freq.get(n) ?? 0}회 나왔어요 (평균 ${((total * 6) / 45).toFixed(1)}회)`);
    } else if (useStat && ctx.statMode === 'cold') {
      const last = lastSeen.get(n);
      lines.push(last === undefined ? '지금까지 한 번도 나온 적이 없어요' : `마지막으로 나온 뒤 ${latest - last}회차 동안 안 나왔어요`);
    }

    return { number: n, lines: lines.length ? lines : ['조건 안에서 무작위로 뽑혔어요'] };
  });
}

/** 세트 전체에 붙는 한 줄: 어떤 비율로 섞었는지 */
export function mixSummary(sajuRatio: number, statMode: StatMode, hasSaju: boolean): string {
  const statName = statMode === 'hot' ? '많이 나온 번호' : '덜 나온 번호';
  if (!hasSaju || sajuRatio <= 0) {
    return statMode === 'balanced' ? '사주도 통계도 안 쓰고 조건 안에서 무작위로 뽑았어요' : `통계 100%(${statName} 쪽)로 뽑았어요`;
  }
  const s = Math.round(sajuRatio * 100);
  if (statMode === 'balanced') return `사주 ${s}%만 반영하고 통계는 안 썼어요`;
  if (s === 100) return '사주 100%로 뽑았어요';
  return `사주 ${s}% + 통계 ${100 - s}%(${statName} 쪽)를 섞어 뽑았어요`;
}

export const REASON_NOTE = '이 근거는 번호가 뽑힐 "가중치"를 설명할 뿐이에요. 로또는 매번 독립적인 무작위라 당첨 확률은 달라지지 않아요.';

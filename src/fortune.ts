import type { Element, Saju } from './saju';
import { NO_SAJU } from './guest';
import { recommend, seededRng, type StatMode } from './recommend';
import type { Draw } from './draws';

export interface Fortune {
  numbers: number[];
  elements: Record<Element, number>;
}

/** 문자열 → 32비트 씨앗 (FNV-1a) */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 사주와 섞을 통계. 번호 뽑기 탭에서 고른 비율·통계 방식과 같은 값을 넣는다 */
export interface FortuneMix {
  draws: Draw[];
  /** 0~1. 1이면 사주만 */
  sajuRatio: number;
  statMode: StatMode;
}

/**
 * 이번 주 운명 번호: 사주 여덟 글자·회차·내가 정한 섞는 비율로 정해지는 1세트.
 * 같은 조건이면 몇 번을 눌러도 같은 번호가 나온다. mix 를 주면 번호 뽑기와 똑같이
 * 사주 기운과 당첨 기록 통계를 그 비율로 섞고, 안 주면 사주 기운만 쓴다.
 * saju 가 null 이면(사주 없이 쓰기) 사주 기운 없이 통계(또는 무작위)만으로 뽑는다.
 */
export function fortuneNumbers(saju: Saju | null, round: number, mix?: FortuneMix): Fortune {
  const m = mix ?? { draws: [], sajuRatio: 1, statMode: 'balanced' as const };
  // 섞는 방식이 달라지면 번호도 달라지게 씨앗에 넣는다 (사주만 쓸 땐 예전 번호 그대로)
  const key = (saju ? saju.pillars.map((p) => p.stem + p.branch).join('') : 'guest') + '|' + round + (mix ? `|${m.sajuRatio}|${m.statMode}` : '');
  const [set] = recommend(
    { sajuRatio: m.sajuRatio, statMode: m.statMode, fixed: [], excluded: [], oddEven: 'any', sets: 1 },
    m.draws,
    saju?.elementCount ?? NO_SAJU,
    seededRng(hash(key)),
  );
  return { numbers: set.numbers, elements: set.elements };
}

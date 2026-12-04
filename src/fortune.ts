import type { Element, Saju } from './saju';
import { recommend, seededRng } from './recommend';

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

/**
 * 이번 주 운명 번호: 사주 여덟 글자와 회차 번호만으로 정해지는 1세트.
 * 같은 사람이 같은 회차에 몇 번을 눌러도 같은 번호가 나온다. 통계는 쓰지 않고 사주 기운만 반영한다.
 */
export function fortuneNumbers(saju: Saju, round: number): Fortune {
  const key = saju.pillars.map((p) => p.stem + p.branch).join('') + '|' + round;
  const [set] = recommend(
    { sajuRatio: 1, statMode: 'balanced', fixed: [], excluded: [], oddEven: 'any', sets: 1 },
    [],
    saju.elementCount,
    seededRng(hash(key)),
  );
  return { numbers: set.numbers, elements: set.elements };
}

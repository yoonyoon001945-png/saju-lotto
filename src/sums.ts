import type { Draw } from './draws';

/** 번호 6개를 더한 값(합계)의 범위 선택지. 실제 당첨번호 합계는 평균 약 138 이고 대부분 100~175 에 든다 */
export type SumMode = 'any' | 'normal' | 'narrow' | 'tight';

export const SUM_MODES: { key: SumMode; label: string; range?: [number, number] }[] = [
  { key: 'any', label: '무관' },
  { key: 'normal', label: '보통', range: [100, 175] },
  { key: 'narrow', label: '좁게', range: [111, 160] },
  { key: 'tight', label: '아주 좁게', range: [121, 150] },
];

/** 선택지 → 합계 범위. 무관이거나 모르는 값이면 범위 없음 */
export const sumRangeOf = (mode: SumMode): [number, number] | undefined => SUM_MODES.find((m) => m.key === mode)?.range;

/** 지금까지 당첨번호 중 합계가 범위에 든 회차의 비율 (범위가 없으면 전부 = 1, 기록이 없으면 0) */
export function sumShare(draws: Draw[], range: [number, number] | undefined): number {
  if (!draws.length) return 0;
  if (!range) return 1;
  const inside = draws.filter((d) => {
    const s = d.numbers.reduce((a, b) => a + b, 0);
    return s >= range[0] && s <= range[1];
  }).length;
  return inside / draws.length;
}

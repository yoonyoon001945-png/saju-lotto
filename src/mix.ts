/** 번호를 뽑을 때 사주·타로·통계를 어떻게 섞을지 */
import type { StatMode } from './recommend';

export type MixKey = 'saju' | 'tarot' | 'stat';
export interface MixState {
  use: Record<MixKey, boolean>;
  /** 슬라이더 값 0~100. 켠 것끼리의 비율로 쓴다 */
  w: Record<MixKey, number>;
}
export type Shares = Record<MixKey, number>;

export const DEFAULT_MIX: MixState = { use: { saju: true, tarot: false, stat: true }, w: { saju: 60, tarot: 30, stat: 40 } };

/** 예전 설정(사주:통계 비중 하나 + '통계 안 씀') → 새 설정 */
export function mixFromLegacy(sajuRatio: number, statMode: StatMode): MixState {
  const stat = statMode !== 'balanced' && sajuRatio < 100;
  return { use: { saju: sajuRatio > 0, tarot: false, stat }, w: { saju: sajuRatio, tarot: DEFAULT_MIX.w.tarot, stat: 100 - sajuRatio } };
}

/**
 * 실제로 반영할 비율 (합 1, 아무것도 없으면 모두 0 = 무작위).
 * 사주가 없거나 오늘 타로를 안 뽑았으면 그 몫은 나머지가 나눠 갖는다.
 */
export function resolveMix(m: MixState, available: { saju: boolean; tarot: boolean }): Shares {
  const on = (['saju', 'tarot', 'stat'] as MixKey[]).filter((k) => m.use[k] && (k === 'stat' || available[k]));
  const sum = on.reduce((a, k) => a + m.w[k], 0);
  const out: Shares = { saju: 0, tarot: 0, stat: 0 };
  for (const k of on) out[k] = sum ? m.w[k] / sum : 1 / on.length;
  return out;
}

export interface MixRow {
  key: MixKey;
  checked: boolean;
  /** 켰지만 오늘의 카드를 아직 안 뽑아 반영되지 않는 상태 */
  waiting: boolean;
}

/** 화면에서 고를 수 있는 줄. 사주 정보가 없으면 사주는 건너뛴다 */
export function mixRows(m: MixState, available: { saju: boolean; tarot: boolean }): MixRow[] {
  return (['saju', 'tarot', 'stat'] as MixKey[])
    .filter((k) => k !== 'saju' || available.saju)
    .map((key) => ({ key, checked: m.use[key], waiting: key === 'tarot' && m.use.tarot && !available.tarot }));
}

export function mixLabel(s: Shares, statMode: StatMode): string {
  const p = (x: number) => `${Math.round(x * 100)}%`;
  const parts: string[] = [];
  if (s.saju) parts.push(`사주 ${p(s.saju)}`);
  if (s.tarot) parts.push(`타로 ${p(s.tarot)}`);
  if (s.stat) parts.push(`통계 ${p(s.stat)}(${statMode === 'cold' ? '덜' : '많이'} 나온 번호)`);
  return parts.join(' + ') || '무작위';
}

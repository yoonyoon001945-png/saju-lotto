import { describe, expect, it } from 'vitest';
import type { Draw } from './draws';
import { analyzeSets, mixSummary } from './reasons';
import { NO_SAJU } from './guest';
import type { Element } from './saju';
import type { StatMode } from './recommend';

const draw = (round: number, numbers: number[]): Draw => ({ round, numbers, bonus: 45, date: '2026-01-01' });
// 7은 3번 모두 나옴, 1은 첫 회차에만 나옴
const DRAWS = [draw(1, [1, 7, 10, 20, 30, 40]), draw(2, [7, 11, 21, 31, 41, 42]), draw(3, [7, 12, 22, 32, 43, 44])];
// 목이 많고 화가 0 → 화(끝자리 2·7)가 부족
const SAJU: Record<Element, number> = { 목: 4, 화: 0, 토: 2, 금: 1, 수: 1 };
const base = { sajuRatio: 0.6, statMode: 'hot' as StatMode, fixed: [] as number[], draws: DRAWS, elementCount: SAJU };
const text = (sets: number[][], ctx = base) => analyzeSets(sets, ctx).join('\n');

describe('전체 분석 요약', () => {
  it('사주: 부족한 기운 번호가 몇 개인지와 무작위 기준을 알려 준다', () => {
    // 화(끝자리 2·7): 7, 12 → 6개 중 2개
    const t = text([[7, 12, 3, 5, 15, 25]]);
    expect(t).toContain('화');
    expect(t).toContain('6개 중 2개');
    expect(t).toContain('20%');
  });

  it('통계 많이 나온 방식: 뽑힌 번호의 평균 출현 횟수를 전체 평균과 견준다', () => {
    // 7:3회, 1:1회 → 평균 2.0회
    const t = text([[1, 7]]);
    expect(t).toContain('평균 2.0회');
  });

  it('덜 나온 방식: 안 나온 회차 평균을 적는다', () => {
    // 1은 마지막 출현 1회차 → 2회차째, 7은 3회차 → 0회차 → 평균 1.0
    const t = text([[1, 7]], { ...base, statMode: 'cold' });
    expect(t).toContain('평균 1.0회차');
  });

  it('통계를 안 쓰면 통계 줄이 없다', () => {
    expect(text([[1, 7]], { ...base, statMode: 'balanced' })).not.toContain('출현');
  });

  it('사주 비중이 0이거나 사주가 없으면 사주 줄이 없다', () => {
    expect(text([[7]], { ...base, sajuRatio: 0 })).not.toContain('부족');
    expect(text([[7]], { ...base, elementCount: NO_SAJU })).not.toContain('부족');
  });

  it('고정수는 사주·통계 계산에서 빼고 따로 알려 준다', () => {
    const t = text([[7, 12]], { ...base, fixed: [7] });
    expect(t).toContain('직접 고른 번호 1개');
    expect(t).toContain('1개 중 1개'); // 12만 계산
  });

  it('홀짝과 합계를 요약한다', () => {
    const t = text([[1, 2, 3, 4, 5, 6], [10, 11, 12, 13, 14, 15]]);
    expect(t).toContain('홀수 6개');
    expect(t).toContain('짝수 6개');
    expect(t).toContain('21~75');
  });

  it('여러 세트에 겹친 번호를 알려 준다', () => {
    const t = text([[1, 2, 3], [3, 4, 5]]);
    expect(t).toContain('3(2번)');
  });

  it('세트가 하나면 겹침 줄이 없다', () => {
    expect(text([[1, 2, 3, 4, 5, 6]])).not.toContain('겹');
  });

  it('세트 수가 많아도 줄 수가 늘지 않는다', () => {
    const many = Array.from({ length: 10 }, (_, i) => [1 + i, 11 + i, 21 + i, 31 + i, 41 + (i % 5), 5]);
    expect(analyzeSets(many, base).length).toBeLessThanOrEqual(6);
  });
});

describe('타로 줄', () => {
  it('타로를 반영하면 카드 번호가 몇 개인지 알려 준다', () => {
    const t = text([[7, 29, 3]], { ...base, tarotRatio: 0.4, tarotCards: [7] } as typeof base);
    expect(t).toContain('전차');
    expect(t).toContain('3개 중 2개');
  });
});

describe('섞기 요약', () => {
  it('사주+통계 섞음', () => {
    const t = mixSummary({ saju: 0.6, tarot: 0, stat: 0.4 }, 'hot');
    expect(t).toContain('사주 60%');
    expect(t).toContain('통계 40%');
  });
  it('아무것도 안 켜면 무작위', () => {
    expect(mixSummary({ saju: 0, tarot: 0, stat: 0 }, 'hot')).toContain('무작위');
  });
});

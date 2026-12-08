import { describe, expect, it } from 'vitest';
import { DEFAULT_MIX, mixFromLegacy, mixLabel, mixRows, resolveMix, type MixState } from './mix';

const all = { saju: true, tarot: true };
const state = (use: Partial<MixState['use']>, w: Partial<MixState['w']> = {}): MixState => ({
  use: { saju: false, tarot: false, stat: false, ...use },
  w: { saju: 50, tarot: 30, stat: 20, ...w },
});

describe('사주·타로·통계 섞기', () => {
  it('켠 것끼리 슬라이더 값의 비율로 나눈다', () => {
    const r = resolveMix(state({ saju: true, tarot: true, stat: true }), all);
    expect(r).toEqual({ saju: 0.5, tarot: 0.3, stat: 0.2 });
  });

  it('하나만 켜면 그것이 100%', () => {
    expect(resolveMix(state({ tarot: true }), all)).toEqual({ saju: 0, tarot: 1, stat: 0 });
  });

  it('둘만 켜면 그 둘끼리 나눈다', () => {
    const r = resolveMix(state({ saju: true, stat: true }, { saju: 60, stat: 40 }), all);
    expect(r).toEqual({ saju: 0.6, tarot: 0, stat: 0.4 });
  });

  it('사주가 없거나 오늘 카드를 안 뽑았으면 그 몫은 빠진다', () => {
    const r = resolveMix(state({ saju: true, tarot: true, stat: true }), { saju: false, tarot: false });
    expect(r).toEqual({ saju: 0, tarot: 0, stat: 1 });
  });

  it('켠 것의 값이 모두 0이면 똑같이 나눈다', () => {
    const r = resolveMix(state({ saju: true, stat: true }, { saju: 0, stat: 0 }), all);
    expect(r).toEqual({ saju: 0.5, tarot: 0, stat: 0.5 });
  });

  it('아무것도 안 켜면 모두 0 (무작위)', () => {
    expect(resolveMix(state({}), all)).toEqual({ saju: 0, tarot: 0, stat: 0 });
  });

  it('처음 값은 사주 60 + 통계 40, 타로는 꺼짐', () => {
    expect(resolveMix(DEFAULT_MIX, all)).toEqual({ saju: 0.6, tarot: 0, stat: 0.4 });
  });
});

describe('고를 수 있는 섞기 줄', () => {
  const on = state({ saju: true, tarot: true, stat: true });

  it('사주 정보가 있으면 세 가지 모두 고를 수 있다', () => {
    expect(mixRows(on, all)).toEqual([
      { key: 'saju', checked: true, waiting: false },
      { key: 'tarot', checked: true, waiting: false },
      { key: 'stat', checked: true, waiting: false },
    ]);
  });

  it('사주 정보가 없으면 사주 줄은 건너뛴다', () => {
    expect(mixRows(on, { saju: false, tarot: true }).map((r) => r.key)).toEqual(['tarot', 'stat']);
  });

  it('카드를 안 뽑아도 타로는 켜 둘 수 있고, 카드를 기다리는 상태가 된다', () => {
    expect(mixRows(on, { saju: true, tarot: false })[1]).toEqual({ key: 'tarot', checked: true, waiting: true });
  });

  it('꺼 둔 타로는 기다리지 않는다', () => {
    expect(mixRows(state({ stat: true }), { saju: true, tarot: false })[1]).toEqual({ key: 'tarot', checked: false, waiting: false });
  });
});

describe('예전 설정 옮기기', () => {
  it('사주:통계 비중이 그대로 이어진다', () => {
    expect(resolveMix(mixFromLegacy(70, 'hot'), all)).toEqual({ saju: 0.7, tarot: 0, stat: 0.3 });
  });
  it("'통계 안 씀'은 통계를 끈다", () => {
    expect(mixFromLegacy(60, 'balanced').use.stat).toBe(false);
  });
  it('사주 0%였으면 사주를 끈다', () => {
    expect(mixFromLegacy(0, 'hot').use.saju).toBe(false);
  });
});

describe('섞는 방식 이름', () => {
  it('켠 것만 비율과 함께 적는다', () => {
    expect(mixLabel({ saju: 0.5, tarot: 0.3, stat: 0.2 }, 'hot')).toBe('사주 50% + 타로 30% + 통계 20%(많이 나온 번호)');
    expect(mixLabel({ saju: 0, tarot: 1, stat: 0 }, 'hot')).toBe('타로 100%');
    expect(mixLabel({ saju: 0, tarot: 0, stat: 0 }, 'hot')).toBe('무작위');
  });
});

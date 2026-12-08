import { describe, expect, it } from 'vitest';
import { CARDS, cardNumbers, cardOfNumber, dailyDeck, koreaDate, tarotWeights } from './tarot';
import { recommend, seededRng } from './recommend';
import { NO_SAJU } from './guest';

describe('타로 카드', () => {
  it('메이저 아르카나 22장이고, 장마다 총운·금전운·조언이 있다', () => {
    expect(CARDS).toHaveLength(22);
    expect(CARDS[0].name).toBe('바보');
    expect(CARDS[21].name).toBe('세계');
    for (const c of CARDS) for (const t of [c.name, c.general, c.money, c.advice]) expect(t.length).toBeGreaterThan(0);
  });

  it('번호를 22로 나눈 나머지가 카드 번호다: 1~45가 빠짐없이 연결된다', () => {
    expect(cardOfNumber(7)).toBe(7);
    expect(cardOfNumber(29)).toBe(7);
    expect(cardNumbers(7)).toEqual([7, 29]);
    expect(cardNumbers(1)).toEqual([1, 23, 45]);
    expect(cardNumbers(0)).toEqual([22, 44]);
    expect(CARDS.flatMap((_, i) => cardNumbers(i))).toHaveLength(45);
  });
});

describe('오늘의 카드 섞기', () => {
  it('같은 사람·같은 날이면 같은 순서, 22장이 한 번씩', () => {
    const a = dailyDeck('me', '2026-12-07');
    expect(dailyDeck('me', '2026-12-07')).toEqual(a);
    expect([...a].sort((x, y) => x - y)).toEqual(Array.from({ length: 22 }, (_, i) => i));
  });

  it('날이 바뀌거나 사람이 바뀌면 순서가 달라진다', () => {
    const a = dailyDeck('me', '2026-12-07');
    expect(dailyDeck('me', '2026-12-08')).not.toEqual(a);
    expect(dailyDeck('mom', '2026-12-07')).not.toEqual(a);
  });

  it('날짜는 한국 시각 기준이다', () => {
    expect(koreaDate(new Date('2026-12-06T15:30:00Z'))).toBe('2026-12-07');
    expect(koreaDate(new Date('2026-12-06T14:30:00Z'))).toBe('2026-12-06');
  });
});

describe('타로를 번호에 반영', () => {
  it('고른 카드의 번호가 더 무겁고, 나머지는 서로 같다', () => {
    const w = tarotWeights([7]);
    expect(w[7 - 1]).toBeGreaterThan(w[8 - 1]);
    expect(w[29 - 1]).toBe(w[7 - 1]);
    expect(w[8 - 1]).toBe(w[9 - 1]);
  });

  it('타로 100%로 많이 뽑으면 카드 번호가 무작위보다 자주 나온다', () => {
    const sets = recommend(
      { sajuRatio: 0, tarotRatio: 1, tarotCards: [1, 7, 10], statMode: 'balanced', fixed: [], excluded: [], oddEven: 'any', sets: 200 },
      [], NO_SAJU, seededRng(1),
    );
    const mine = new Set([1, 7, 10].flatMap(cardNumbers)); // 7개
    const all = sets.flatMap((s) => s.numbers);
    const share = all.filter((n) => mine.has(n)).length / all.length;
    expect(share).toBeGreaterThan(0.3); // 무작위라면 약 7/45 = 0.16
  });
});

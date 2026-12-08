/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { backArt, faceArt, roman } from './tarotArt';
import { CARDS } from './tarot';

describe('타로 카드 그림', () => {
  it('카드 번호를 로마 숫자로 적는다 (바보는 0)', () => {
    expect([0, 1, 4, 9, 14, 19, 21].map(roman)).toEqual(['0', 'I', 'IV', 'IX', 'XIV', 'XIX', 'XXI']);
  });

  it('앞면에는 그 카드의 그림·이름·번호가 들어간다', () => {
    const svg = faceArt(14);
    expect(svg).toContain('tarot/14.webp');
    expect(svg).toContain(CARDS[14].name);
    expect(svg).toContain('XIV');
    expect(faceArt(3)).toContain('tarot/03.webp');
  });

  it('22장 모두 그림 파일이 있다', () => {
    const files = Object.keys(import.meta.glob('../public/tarot/*.webp')).map((p) => p.split('/').pop());
    expect(files.sort()).toEqual(CARDS.map((_, c) => `${String(c).padStart(2, '0')}.webp`));
  });

  it('뒷면은 어느 카드인지 알 수 없다', () => {
    for (const c of CARDS) expect(backArt()).not.toContain(c.name);
  });
});

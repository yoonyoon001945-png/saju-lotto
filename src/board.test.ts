import { describe, expect, it } from 'vitest';
import { MAX_FIXED, toggleBoard } from './board';

describe('번호판 고정수·제외수', () => {
  it('고르는 중인 종류로 표시하고, 다시 누르면 해제', () => {
    let b = toggleBoard({}, 7, 'fix').board;
    expect(b).toEqual({ 7: 'fix' });
    b = toggleBoard(b, 7, 'fix').board;
    expect(b).toEqual({});
  });

  it('고정수였던 번호를 제외수 모드에서 누르면 제외수로 바뀐다', () => {
    expect(toggleBoard({ 7: 'fix' }, 7, 'ex').board).toEqual({ 7: 'ex' });
  });

  it('고정수는 5개까지만, 넘치면 그대로 두고 안내', () => {
    expect(MAX_FIXED).toBe(5);
    const full = { 1: 'fix', 2: 'fix', 3: 'fix', 4: 'fix', 5: 'fix' } as const;
    const r = toggleBoard(full, 6, 'fix');
    expect(r.board).toEqual(full);
    expect(r.error).toContain('5개');
  });

  it('원래 상태를 바꾸지 않는다', () => {
    const before = { 3: 'ex' as const };
    toggleBoard(before, 9, 'fix');
    expect(before).toEqual({ 3: 'ex' });
  });

  it('제외수는 39개까지 (6개는 남겨야 뽑을 수 있다)', () => {
    const b = Object.fromEntries(Array.from({ length: 39 }, (_, i) => [i + 1, 'ex'])) as Record<number, 'ex'>;
    const r = toggleBoard(b, 40, 'ex');
    expect(r.board[40]).toBeUndefined();
    expect(r.error).toBeTruthy();
  });
});

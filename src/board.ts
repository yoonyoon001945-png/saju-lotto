export type Mark = 'fix' | 'ex';
export type Board = Record<number, Mark>;

/** 고정수 최대 개수 (6개를 다 고정하면 추천할 것이 없다) */
export const MAX_FIXED = 5;
const MAX_EXCLUDED = 39;

/** 번호판에서 n 을 눌렀을 때. mode 는 지금 고르는 종류(고정수/제외수) */
export function toggleBoard(board: Board, n: number, mode: Mark): { board: Board; error?: string } {
  const next = { ...board };
  if (next[n] === mode) {
    delete next[n];
    return { board: next };
  }
  const count = Object.values(next).filter((m) => m === mode).length;
  if (mode === 'fix' && count >= MAX_FIXED) return { board, error: `고정수는 ${MAX_FIXED}개까지 고를 수 있어요.` };
  if (mode === 'ex' && count >= MAX_EXCLUDED) return { board, error: '번호가 6개는 남아야 뽑을 수 있어요.' };
  next[n] = mode;
  return { board: next };
}

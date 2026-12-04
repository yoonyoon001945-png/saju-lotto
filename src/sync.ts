import type { Draw } from './draws';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** 로또는 매주 토요일 저녁 8시 35분쯤 추첨한다. 결과가 올라오는 밤 9시 이후를 기준으로 본다. */
export function expectedLatestRound(latest: Draw, now: Date): number {
  const published = new Date(`${latest.date}T21:00:00+09:00`).getTime();
  return latest.round + Math.max(0, Math.floor((now.getTime() - published) / WEEK));
}

/** 빠진 회차를 순서대로 받는다. 하나라도 실패하면 거기서 멈추고 받은 것까지만 돌려준다. */
export async function syncMissing(latest: Draw, now: Date, fetchRound: (round: number) => Promise<Draw>): Promise<Draw[]> {
  const target = expectedLatestRound(latest, now);
  const got: Draw[] = [];
  for (let r = latest.round + 1; r <= target; r++) {
    try {
      got.push(await fetchRound(r));
    } catch {
      break;
    }
  }
  return got;
}

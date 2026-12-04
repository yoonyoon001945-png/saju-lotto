import type { Draw } from './draws';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** 로또는 매주 토요일 저녁 8시 35분쯤 추첨한다. 결과가 올라오는 밤 9시 이후를 기준으로 본다. */
export function expectedLatestRound(latest: Draw, now: Date): number {
  const published = new Date(`${latest.date}T21:00:00+09:00`).getTime();
  return latest.round + Math.max(0, Math.floor((now.getTime() - published) / WEEK));
}

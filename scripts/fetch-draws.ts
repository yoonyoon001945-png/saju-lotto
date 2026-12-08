// 1회차부터 최신 회차까지 당첨번호를 받아 public/draws.json 에 저장한다.
// 이미 받은 회차는 건너뛰므로 매주 다시 실행하면 새 회차만 추가된다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseDrawResponse, validDraws, drawUrl, type Draw } from '../src/draws.ts';

const OUT = new URL('../public/draws.json', import.meta.url);
const BASE = 'https://www.dhlottery.co.kr';
const HEADERS = { 'User-Agent': 'Mozilla/5.0', 'X-Requested-With': 'XMLHttpRequest' };

async function get(round?: number): Promise<Draw> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(drawUrl(BASE, round), { headers: HEADERS, signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = parseDrawResponse(await res.json());
      if (!d) throw new Error('빈 응답 또는 형식 이상');
      if (round !== undefined && d.round !== round) throw new Error(`요청 ${round}회인데 ${d.round}회가 옴`);
      return d;
    } catch (e) {
      if (attempt >= 4) throw new Error(`${round ?? '최신'}회 받기 실패: ${(e as Error).message}`);
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

// 이미 있는 파일도 같은 검사를 거친다. 틀린 회차는 버리고 아래에서 다시 받는다.
const have: Draw[] = existsSync(OUT) ? validDraws(JSON.parse(readFileSync(OUT, 'utf8'))) : [];
const byRound = new Map(have.map((d) => [d.round, d]));
const latest = await get();
byRound.set(latest.round, latest);

const missing: number[] = [];
for (let r = 1; r < latest.round; r++) if (!byRound.has(r)) missing.push(r);
console.log(`최신 ${latest.round}회 (${latest.date}). 새로 받을 회차 ${missing.length}개`);

const CONCURRENCY = 4;
let done = 0;
async function worker() {
  while (missing.length) {
    const r = missing.shift()!;
    byRound.set(r, await get(r));
    if (++done % 100 === 0) console.log(`  ${done}개 받음`);
    await new Promise((res) => setTimeout(res, 50));
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const all = [...byRound.values()].sort((a, b) => a.round - b.round);
writeFileSync(OUT, JSON.stringify(all));
console.log(`저장 완료: ${all.length}회차 → public/draws.json`);

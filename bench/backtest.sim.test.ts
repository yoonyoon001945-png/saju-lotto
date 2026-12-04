// 실제 데이터로 시뮬레이션 속도와 결과 확인: npx vitest run bench
import { it } from 'vitest';
import draws from '../public/draws.json';
import { backtest, THEORY } from '../src/backtest';
it('bench', () => {
  for (const statMode of ['hot', 'balanced', 'cold'] as const) {
    const t = performance.now();
    const r = backtest({ draws, lastRounds: 1251, options: { sajuRatio: 0.6, statMode, fixed: [], excluded: [], oddEven: '3:3', sumRange: [100, 175], sets: 5 }, elementCount: { 목: 2, 화: 1, 토: 4, 금: 0, 수: 1 } });
    console.log(statMode, `${(performance.now() - t).toFixed(0)}ms`, `${r.mine.tickets}장`, '평균', r.mine.avgMatched.toFixed(3), '5등이상', (r.mine.winRate * 100).toFixed(2) + '%', '| 무작위', r.random.avgMatched.toFixed(3), (r.random.winRate * 100).toFixed(2) + '%', '| 이론', THEORY.avgMatched, (THEORY.anyWin * 100).toFixed(2) + '%', JSON.stringify(r.mine.rankCounts));
  }
}, 120000);

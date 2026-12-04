import { defineConfig } from 'vitest/config';

// 평소 테스트는 src 만. 실제 데이터 측정은 `npm run bench`
export default defineConfig({ test: { include: ['src/**/*.test.ts', 'bench/**/*.test.ts'], exclude: ['**/node_modules/**'] } });

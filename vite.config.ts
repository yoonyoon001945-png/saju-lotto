import { defineConfig } from 'vite';

// 동행복권은 브라우저에서 직접 부르면 CORS에 막히므로 개발 서버가 대신 받아 준다.
export default defineConfig({
  // 설치판(PC·안드로이드)은 파일을 직접 열므로 상대 경로로 만든다
  base: './',
  server: {
    proxy: {
      '/dh': {
        target: 'https://www.dhlottery.co.kr',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/dh/, ''),
        headers: { 'User-Agent': 'Mozilla/5.0', 'X-Requested-With': 'XMLHttpRequest' },
      },
    },
  },
});

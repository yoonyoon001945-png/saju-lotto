/**
 * 동행복권 당첨번호 받기.
 * - 개발 중(npm run dev): 개발 서버 대리 주소(/dh)
 * - PC 설치판(Tauri): 앱 전용 통신 기능(plugin-http)으로 직접
 * - 안드로이드 설치판(Capacitor): 앱 설정에서 fetch 가 기기 통신으로 바뀌어 직접
 * 셋 다 GitHub 등 다른 서버를 거치지 않는다.
 */
export const DRAW_BASE = import.meta.env.DEV ? '/dh' : 'https://www.dhlottery.co.kr';

const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export async function fetchJson(url: string): Promise<unknown> {
  if (isTauri()) {
    const { fetch: tauriFetch } = await import('@tauri-apps/plugin-http');
    return (await tauriFetch(url)).json();
  }
  return (await fetch(url)).json();
}

import { SyncError, withTimeout } from './sync';

/**
 * 동행복권 당첨번호 받기.
 * - 개발 중(npm run dev): 개발 서버 대리 주소(/dh)
 * - PC 설치판(Tauri): 앱 전용 통신 기능(plugin-http)으로 직접
 * - 안드로이드 설치판(Capacitor): 앱 설정에서 fetch 가 기기 통신으로 바뀌어 직접
 * 셋 다 GitHub 등 다른 서버를 거치지 않는다.
 */
export const DRAW_BASE = import.meta.env.DEV ? '/dh' : 'https://www.dhlottery.co.kr';

/** 응답이 이 시간 안에 안 오면 포기한다 */
export const FETCH_TIMEOUT_MS = 12_000;

const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** 통신 실패 → SyncError('offline'), HTTP 오류·JSON 아님 → SyncError('bad-response') */
export async function fetchJson(url: string): Promise<unknown> {
  return withTimeout(async (signal) => {
    let res: Response;
    try {
      if (isTauri()) {
        const { fetch: tauriFetch } = await import('@tauri-apps/plugin-http');
        res = await tauriFetch(url, { signal });
      } else {
        res = await fetch(url, { signal });
      }
    } catch (e) {
      throw new SyncError('offline', (e as Error)?.message);
    }
    if (!res.ok) throw new SyncError('bad-response', `HTTP ${res.status}`);
    try {
      return await res.json();
    } catch {
      throw new SyncError('bad-response', 'JSON 아님');
    }
  }, FETCH_TIMEOUT_MS);
}

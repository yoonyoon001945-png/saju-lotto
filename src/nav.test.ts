import { describe, expect, it } from 'vitest';
import { historyStep } from './nav';

// 뒤로 가기 규칙: 다른 탭에서 누르면 '오늘'로, '오늘'에서 누르면 앱 종료.
// 그래서 방문 기록은 [오늘] 또는 [오늘, 다른 탭 하나] 두 칸만 쓴다.
describe('탭 이동과 방문 기록', () => {
  it('오늘 → 다른 탭: 한 칸 쌓는다 (뒤로 가면 오늘)', () => {
    expect(historyStep('today', 'pick', false)).toBe('push');
  });

  it('다른 탭 → 다른 탭: 바꿔 끼운다 (기록이 길어지지 않음)', () => {
    expect(historyStep('pick', 'history', true)).toBe('replace');
  });

  it('다른 탭 → 오늘: 쌓아 둔 칸이 있으면 뒤로 간다', () => {
    expect(historyStep('pick', 'today', true)).toBe('back');
  });

  it('주소로 바로 다른 탭을 연 경우(쌓은 칸 없음) → 오늘: 바꿔 끼운다', () => {
    expect(historyStep('pick', 'today', false)).toBe('replace');
  });

  it('같은 탭이면 아무것도 안 한다', () => {
    expect(historyStep('pick', 'pick', true)).toBe('none');
  });
});

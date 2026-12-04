/**
 * 탭을 옮길 때 브라우저 방문 기록을 어떻게 바꿀지.
 * 안드로이드 뒤로 가기 버튼은 이 기록을 따라가므로
 * 다른 탭 → '오늘' → 앱 종료 순서가 되도록 기록을 최대 두 칸만 쓴다.
 * @param pushed '오늘' 위에 한 칸을 쌓아 둔 상태인지
 */
export function historyStep(from: string, to: string, pushed: boolean): 'push' | 'replace' | 'back' | 'none' {
  if (from === to) return 'none';
  if (to === 'today') return pushed ? 'back' : 'replace';
  return from === 'today' && !pushed ? 'push' : 'replace';
}

// apps/web/src/lib/game/keyboard-guard.ts
//
// 아케이드 게임 전역 keydown 단축키의 공통 차단 판정(T-0480).
// 숫자·Enter 단축키가 답을 고르거나 채점하는 게임에서, 다음 키는 게임 입력이 아니다:
//   · Ctrl / Meta(Cmd) / Alt 조합 — 브라우저·OS 단축키(탭 전환 등)를 누르다 답이 기록되면 되돌릴 수 없다
//   · IME 조합 중(isComposing · keyCode 229) — 한글 조합 확정 Enter 를 제출로 삼지 않는다
//   · 길게 눌러 생기는 자동 반복 — 한 번 누름이 다음 문항까지 답하지 않게. 화살표 이동만 반복을 허용한다
// Shift 는 막지 않는다(게임이 Shift+Enter 등을 의도적으로 쓴다).

export interface GameKeyLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  repeat: boolean
  isComposing?: boolean
  keyCode?: number
}

export function isGameKeyIgnorable(e: GameKeyLike): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return true
  if (e.isComposing || e.keyCode === 229) return true
  if (e.repeat && !e.key.startsWith('Arrow')) return true
  return false
}

// apps/web/src/lib/library/vocab/pending-toast.ts
//
// 담기 성공 토스트를 **컴포넌트 밖**에 잠깐 기억한다.
//
// 왜 (실측 2026-11-11 · 헤드 Chromium · /library/vocab 선반 담기): subscribeSet 서버 액션이 revalidatePath 로 서가를 다시
// 그리면서 VocabSetGrid 가 통째로 리마운트됐다 — 토스트가 769ms 에 떠서 1088ms 에 선반 DOM 과 함께 사라졌다(0.3초).
// 토스트 상태가 리마운트되는 컴포넌트 안에만 있으면 학습자는 「담겼다」는 유일한 확인을 못 본다. 그래서 성공 직후 값을
// 모듈 변수에 두고, 새로 마운트된 그리드가 그 값을 집어 다시 띄운다(5초 타이머는 새 마운트에서 다시 돈다).
//
// - 수명 상한(FRESH_MS)을 둔다 — 다른 화면에 갔다가 한참 뒤 돌아와 옛 토스트가 뜨지 않게.
// - 닫기(사용자 · 타이머)는 기억도 지운다 — 같은 떠남/복귀에서 두 번 뜨지 않게.
// - 시각은 주입한다(테스트 고정 시각).

import type { SubscribeToastData } from '@/components/library/vocab/SubscribeSuccessToast'

const FRESH_MS = 8_000

let pending: { data: SubscribeToastData; at: number } | null = null

/** 담기 성공 직후 — 리마운트를 넘겨 살릴 값. */
export function rememberSubscribeToast(data: SubscribeToastData, now: () => number = Date.now): void {
  pending = { data, at: now() }
}

/** 마운트 때 — 아직 신선한(FRESH_MS 안) 토스트가 있으면 돌려준다. 돌려줘도 지우지 않는다(두 번째 리마운트도 살린다). */
export function takeSubscribeToast(now: () => number = Date.now): SubscribeToastData | null {
  if (!pending) return null
  if (now() - pending.at > FRESH_MS) {
    pending = null
    return null
  }
  return pending.data
}

/** 닫힘(사용자 · 타이머) — 기억을 지운다. */
export function clearSubscribeToast(): void {
  pending = null
}

// apps/web/src/components/lineart/panel-cursor.ts
// 작업 L — 패널이 보여 줄 줄(순수). 재생 상태만 구독한다:
//   · 들어온 문장 id(브라우저 음성 · 따라읽기)가 있으면 그 문장 → 줄. 멈추면(null) 마지막 문장을 붙든다 — 그림이 첫 장면으로 튀지 않는다.
//   · 원어민 성우(문장 id 없음) · 재생 전에는 패널의 ◀ ▶ 로 직접 넘긴다. 새 문장 id 가 오면 직접 넘긴 값은 버리고 문장을 따른다.
import { lineForSentence } from '@/lib/lineart/resolve'

export type PanelCursor = { held: number | null; manual: number | null }
export type PanelCursorAction =
  | { type: 'sentence'; id: number | null }
  | { type: 'step'; delta: 1 | -1; lineStarts: ReadonlyArray<number> }

export const INITIAL_CURSOR: PanelCursor = { held: null, manual: null }

export function panelCursorReducer(s: PanelCursor, a: PanelCursorAction): PanelCursor {
  if (a.type === 'sentence') {
    if (a.id === null || a.id === s.held) return s // 멈춤 · 같은 문장 — 그대로(직접 넘긴 값도 유지)
    return { held: a.id, manual: null }
  }
  const n = a.lineStarts.length
  if (n === 0) return s
  const cur = currentLine(s, a.lineStarts)
  const next = Math.max(0, Math.min(n - 1, cur + a.delta))
  return next === cur ? s : { ...s, manual: next }
}

export function currentLine(s: PanelCursor, lineStarts: ReadonlyArray<number>): number {
  if (s.manual !== null) return s.manual
  if (s.held === null || lineStarts.length === 0) return 0
  return lineForSentence(lineStarts, s.held)
}

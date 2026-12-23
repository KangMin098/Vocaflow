// apps/web/src/components/csat/bundle/scene-verdict.ts
//
// 일치 · 계산 장면의 끝 박자 한마디 — 「일치하는 것」을 찾는 발문에서는 정답이 같은 줄이다.
// (실측 2026-12-24: 모두 같은 선지가 답인데 「성분 하나가 어긋난다」로 나왔다)

/** 자료의 content 앞에 「선지 내용 —」 이 이미 붙어 있으면 뗀다 — 화면이 같은 머리말을 달아 두 번 나왔다 */
export const plainContent = (content: string): string => content.replace(/^선지 내용\s*[—–-]\s*/, '')

/** 「일치하는 것」을 찾는 발문인가 — 그때 정답은 어긋난 줄이 아니라 **같은** 줄이다 */
export const asksMatch = (pick: string): boolean => /일치하는 것/.test(pick)

/** 끝 박자 한마디의 머리 — 발문 방향과 어긋난 줄 수에 맞춘다 */
export function factVerdict(pick: string, off: string[], rows: number): string {
  if (!off.length) return '성분이 모두 같다'
  if (asksMatch(pick) && off.length === rows - 1) return `선지 ${off.length}개는 어긋나고 하나만 모두 같다`
  return off.length === 1 ? `${off[0]} 하나가 어긋난다` : `${off.length}곳이 어긋난다`
}

/** 계산 장면(도표 · 안내문)의 끝 박자 머리 */
export function calcVerdict(pick: string, source: 'chart' | 'notice', off: string[], rows: number): string {
  if (asksMatch(pick) && off.length === rows - 1) return `선지 ${off.length}개는 어긋나고 하나만 ${source === 'chart' ? '도표와' : '안내문과'} 맞는다`
  return `${off.join(' · ') || '범주'}에서 계산이 어긋난다`
}

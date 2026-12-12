// apps/web/src/lib/csat/method/fit-out.ts
//
// 「조건 밖」 문항 지도(PROCESS_V2 §3) — fit = 조건 밖인 문항의 유형 · 돌아갈 뿌리만 담은 작은 공개 지도.
//   · 원천: `scripts/csat/method/m5/fit-all.json` 의 fit 판정(124문항). 정답 · 근거 위치 · 조건 문장은 싣지 않는다.
//   · 조건 밖이라는 사실 자체가 풀이 단서라 화면은 **제출(공개) 뒤**에만 띠를 보인다.
import raw from './fit-out.json'

export type RootId = 'R1' | 'R2' | 'R3' | 'R4'

/** 뿌리 이름 — M2 뿌리 표(R1~R4)의 손 동작 이름 */
export const ROOT_LABEL: Record<RootId, string> = {
  R1: '글의 축 먼저 잡기',
  R2: '방향 먼저 정하기',
  R3: '받는 말로 고리 잇기',
  R4: '하나씩 맞대기',
}

export interface FitOut {
  itemId: string
  typeId: string
  root: RootId
  rootLabel: string
}

const items = (raw as { items: Record<string, { type?: unknown; root?: unknown }> }).items ?? {}
const isRoot = (v: unknown): v is RootId => v === 'R1' || v === 'R2' || v === 'R3' || v === 'R4'

/** 문항 id(`2017#33`, 뒤에 붙은 꼬리 `#a` 등은 무시) → 조건 밖이면 유형 · 뿌리, 아니면 null */
export function fitOutOf(itemId: string | null | undefined): FitOut | null {
  if (!itemId) return null
  const [exam, no] = itemId.split('#')
  const key = no != null ? `${exam}#${no}` : itemId
  const v = items[key]
  if (!v || typeof v.type !== 'string' || !isRoot(v.root)) return null
  return { itemId: key, typeId: v.type, root: v.root, rootLabel: ROOT_LABEL[v.root] }
}

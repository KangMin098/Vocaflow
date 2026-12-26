// apps/web/src/lib/csat/imprint/roots.ts
//
// **각인 층의 뼈대 — 뿌리 넷 · 유형 26 · 유형 이름표**(seq 12 · CSAT_LEARNER_TASK_12_IMPRINT §1 원칙 1 · 4).
//   · 뿌리 이름 · 동작 문장(act) · 소속(home)은 원장 빌드본 `method/ledger/roots.json` 에서 읽기만 한다 — 이 파일에 방법 문장을 쓰지 않는다.
//   · 유형 이름표(TYPE_NAME)는 방법 문장이 아니라 화면 꼬리표다. 원장 유형 키와 같은 26개(회귀가 대조).
//   · 판단 전에 보여도 되는 것만 싣는다: 뿌리 이름 · act. 한 줄 · 오답 갈래는 여기 없다.
//   · 클라이언트가 import 해도 된다(roots.json 은 정답 · 한 줄을 갖지 않는다).
import rootsJson from '../method/ledger/roots.json'

export type RootId = 'R1' | 'R2' | 'R3' | 'R4'
export const ROOT_IDS: readonly RootId[] = ['R1', 'R2', 'R3', 'R4']

export interface ImprintRoot {
  id: RootId
  /** 뿌리 이름 — 원장 roots[].name */
  name: string
  /** 동작 한 문장 — 원장 roots[].act */
  act: string
  /** 이 뿌리가 본 뿌리(home)인 유형 id — TYPE_ORDER 순 */
  types: string[]
}

/** 유형 꼬리표 — 화면에 쓰는 짧은 이름(폐지 · 개수 표기 없이). 키 = 원장 유형 id */
export const TYPE_NAME: Readonly<Record<string, string>> = {
  'R-BLANK': '빈칸 추론',
  'R-GIST': '요지',
  'R-TOPIC': '주제',
  'R-TITLE': '제목',
  'R-CLAIM': '필자 주장',
  'R-PURPOSE': '글의 목적',
  'R-IMPLY': '함축 의미',
  'R-SUMMARY': '요약문 완성',
  'R-MOOD': '심경 · 분위기',
  'R-IRRELEVANT': '무관한 문장',
  'X-BLANK': '장문 빈칸',
  'X-TITLE': '장문 제목',
  'R-VOCAB': '어휘',
  'R-BLANK2': '빈칸 두 개',
  'X-VOCAB': '장문 어휘',
  'X-BLANK2': '장문 빈칸 두 개',
  'R-ORDER': '글의 순서',
  'R-INSERT': '문장 삽입',
  'X-ORDER': '장문 순서',
  'R-NOTICE': '안내문 일치',
  'R-FACT': '내용 일치',
  'R-CHART': '도표',
  'R-GRAMMAR': '어법',
  'R-REFER': '지칭 추론',
  'X-FACT': '장문 내용 일치',
  'X-REFER': '장문 지칭',
}

/** 판 · 필름의 유형 차례 — TYPE_NAME 의 키 차례 */
export const TYPE_ORDER: readonly string[] = Object.keys(TYPE_NAME)

interface RootsFile {
  roots: { id: string; name: string; act: string }[]
  types: Record<string, { home: string; also?: string[] }>
}
const RAW = rootsJson as unknown as RootsFile
const isRoot = (v: string): v is RootId => (ROOT_IDS as readonly string[]).includes(v)

/** 원장 유형 → 본 뿌리 */
export const TYPE_ROOT: Readonly<Record<string, RootId>> = Object.fromEntries(
  Object.entries(RAW.types).flatMap(([t, v]) => (isRoot(v.home) ? [[t, v.home] as const] : [])),
)

/** 원장 유형 수 — 탭 제목 · 판 머리의 수는 이 값(손으로 26 을 쓰지 않는다) */
export const LEDGER_TYPE_COUNT = Object.keys(RAW.types).length

export const IMPRINT_ROOTS: readonly ImprintRoot[] = RAW.roots.flatMap((r) =>
  isRoot(r.id) ? [{ id: r.id, name: r.name, act: r.act, types: TYPE_ORDER.filter((t) => TYPE_ROOT[t] === r.id) }] : [],
)

export const rootOf = (typeId: string | null | undefined): RootId | null => (typeId ? (TYPE_ROOT[typeId] ?? null) : null)
export const rootById = (id: RootId): ImprintRoot | undefined => IMPRINT_ROOTS.find((r) => r.id === id)
export const typeName = (typeId: string): string => TYPE_NAME[typeId] ?? typeId

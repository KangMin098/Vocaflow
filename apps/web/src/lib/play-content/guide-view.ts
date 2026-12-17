// apps/web/src/lib/play-content/guide-view.ts
// 앱 쪽 어댑터: 이끎 꾸러미(lib/play-factory/guide-pack.ts — 계약, 읽기만) → 아이 화면 값.
// 정답(check.answer·쪽 주석의 group·order)은 화면 값에 싣지 않는다 — 판정은 서버(judgeGuideCheck)에서만.
// 계약 판 0 기준. 「계약 판 N에서 없앨 것」 주석이 붙은 부분은 어드민 판이 오면 지운다(PLAY_CONTRACT_HANDOFF 요청 칸).
import type { CheckMethod, GuideLoop, GuideMoment, LinkKind, LoopKind, LoopValue, PageNotes, PlayGuidePack } from '@/lib/play-factory/guide-pack'
import { LATER_LINE_TEMPLATES, pointPageText } from '@/lib/play-factory/guide-pack'
import { judgeDragGroup, judgeOrderScenes, judgePick, judgeTapCount, judgeTapFind } from '@/lib/play-factory/loop-check'
import { guideClipSrc } from './voice'

/** 앱이 이번 뼈대에서 그리는 고리(섬 1~3). why·compare_explain·investigate 는 단계 H. */
export const APP_LOOP_KINDS: readonly LoopKind[] = ['find_count', 'sort_pattern', 'compare_order']
/** 앱이 그리는 확인 방법(학습자 §4.2 여섯). rechoose·table_place 는 섬 4~6 — 단계 H. */
export const APP_CHECK_METHODS: readonly CheckMethod[] = ['tap_count', 'tap_find', 'drag_group', 'page_turn', 'side_by_side', 'order_scenes']

/** pipKo 는 아이에게 들려주지 않는다(핍 한국어 음성 없음 · 2026-12-15 사용자 결정) — 어른 띠의 「이렇게 말해 주세요」 보기로만 쓴다. */
export interface GuideMomentView { parentKo: string; parentTipKo: string; en: string; pipKo: string; clip: string | null }
export interface GuideCheckItemView { id: string; label: string; x: number; y: number }

export interface GuideView {
  bookId: string
  revision: number
  island: number
  kind: LoopKind
  learnKo: string
  questionEn: string
  /** 미리 답하기 보기 — 세기는 수, 나머지는 그림 쪽 번호 또는 낱말 */
  options: LoopValue[]
  /** 열기에 띄울 그림 쪽 — 근거 쪽이 아닌 쪽(표지 0 우선) */
  openPage: number
  evidencePage: number
  method: CheckMethod
  /** 근거 쪽 그림 위의 자리(라벨·좌표만, 묶음 이름·차례는 뺌). 대어 보기·차례 놓기는 라벨만 쓴다.
   *  세기(tap_count)는 비운다 — 자리 수가 곧 정답이다(N3). 아이는 그림 아무 데나 눌러 센다. */
  items: GuideCheckItemView[]
  /** 핍이 깜박여 보일 「셀 것·모을 것 하나」의 자리 — 하나뿐이라 수를 드러내지 않는다 */
  cue: { x: number; y: number } | null
  /** 끌어 모으기의 바구니 이름 — 정답 묶음이 무엇인지는 알리지 않는다(보기로 섞어 둠) */
  groups: string[]
  /** 세기 마무리 수 단추 — 미리 답할 보기(loop.options)의 수만. 쪽 주석에서 만들지 않는다(정답 누출 방지). */
  countChoices: number[]
  moments: { open: GuideMomentView | null; point: GuideMomentView | null; link: GuideMomentView | null }
  linkKind: LinkKind | null
  /** 준비물(같이 해 보기) — 보호자 화면에만 */
  materialsKo: string | null
  /** 이끎 소리가 하나도 없으면 참 — 핍 대사는 글로만(소리 요청은 어드민 세션 「요청」 칸) */
  silent: boolean
}

const momentView = (moment: GuideMoment | undefined, clip: string | null): GuideMomentView | null => moment
  ? { parentKo: moment.parentKo, parentTipKo: moment.parentTipKo, en: moment.en, pipKo: moment.pipKo, clip }
  : null

/** 섞되 결정적으로(같은 책은 같은 차례) — 순서로 답이 새지 않게 라벨 기준 정렬 */
const stable = <T,>(values: T[], key: (value: T) => string): T[] => [...values].sort((a, b) => key(a).localeCompare(key(b)))

/** 앱이 이 꾸러미로 흐름을 그릴 수 있는가 — 없으면 이끎 없이 지금처럼 읽는다. */
export function guideUsable(pack: PlayGuidePack | null | undefined): pack is PlayGuidePack & { loop: GuideLoop } {
  return !!pack?.loop && APP_LOOP_KINDS.includes(pack.loop.kind) && APP_CHECK_METHODS.includes(pack.loop.check.method) && pack.island >= 1 && pack.island <= 3
}

export function toGuideView(bookId: string, revision: number, pack: PlayGuidePack, pageCount: number): GuideView | null {
  if (!guideUsable(pack)) return null
  const loop = pack.loop
  const point = pack.moments?.point
  const notes: PageNotes | undefined = pack.page_notes && pack.page_notes.page === loop.evidence_page ? pack.page_notes : undefined
  const items = (notes?.items ?? []).map((item, i) => ({ id: `i${i}`, label: item.label, x: item.x, y: item.y }))
  const groups = [...new Set((notes?.items ?? []).map(item => item.group).filter((g): g is string => typeof g === 'string' && g.length > 0))]
  const counting = loop.check.method === 'tap_count'
  const numeric = loop.options.filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0)
  const countChoices = counting ? [...new Set(numeric)].sort((a, b) => a - b) : []
  // 깜박임은 세기에만 — 찾기·모으기에서 첫 항목을 깜박이면 정답 자리를 알려 줄 수 있다.
  const cue = counting && items[0] ? { x: items[0].x, y: items[0].y } : null
  const openPage = [0, 1, 2].find(page => page !== loop.evidence_page && page < pageCount) ?? 0
  // 이끎 소리: 계약 판 1 §3 — voice 칸이 비어 있으면 id 규칙(guide/<bookId>-<순간>)으로 색인에서 찾는다. 없으면 null(글자만).
  // 영어 한 문장만 찾는다. 핍 한국어 클립(pipOpen…)은 만들지 않으므로 찾지 않는다(색인에 없는 주소로 404 가 나지 않게).
  const clip = (filled: string | undefined, moment: string) => guideClipSrc(filled) ?? guideClipSrc(`guide/${bookId}-${moment}`)
  const voice = { open: clip(pack.voice?.open, 'open'), point: clip(pack.voice?.point, 'point'), link: clip(pack.voice?.link, 'link') }
  return {
    bookId, revision, island: pack.island, kind: loop.kind, learnKo: pack.learnKo, questionEn: loop.question_en,
    options: loop.options, openPage, evidencePage: loop.evidence_page, method: loop.check.method,
    items: counting ? [] : loop.check.method === 'order_scenes' ? stable(items, item => item.label) : items,
    cue,
    groups: stable(groups, g => g), countChoices,
    moments: {
      open: momentView(pack.moments?.open, voice.open),
      point: momentView(point && { ...point, parentKo: pointPageText(point.parentKo, loop.evidence_page) }, voice.point),
      link: momentView(pack.moments?.link, voice.link),
    },
    linkKind: pack.linkKind ?? null,
    materialsKo: pack.materialsKo ?? null,
    silent: !voice.open && !voice.point,
  }
}

// ── 판정(서버 전용) ─────────────────────────────────────────────────────────
// 계약 판 1 loop-check.ts 의 함수를 그대로 쓴다(어드민 미리보기와 같은 판정). 여기서는 아이 화면의 응답 인코딩만 풀어 준다.
const itemIndex = (id: string | undefined): number | null => {
  const n = typeof id === 'string' && /^i\d{1,3}$/.test(id) ? Number(id.slice(1)) : NaN
  return Number.isInteger(n) ? n : null
}

/** 아이의 첫 응답(문자열 배열) — 세기 ["7"], 찾기·넘기기·대어 보기 ["i3"], 모으기 바구니 id, 차례 놓은 id 차례 */
export function judgeGuideCheck(pack: PlayGuidePack, response: readonly string[]): boolean {
  if (!guideUsable(pack)) return false
  const { method, answer } = pack.loop.check
  const items = pack.page_notes?.items ?? []
  const labelOf = (id: string) => { const i = itemIndex(id); return i !== null ? items[i]?.label ?? null : null }
  switch (method) {
    case 'tap_count': {
      const n = response.length === 1 && /^\d{1,2}$/.test(response[0]) ? Number(response[0]) : -1
      return n >= 0 && judgeTapCount(answer, Array.from({ length: n }, (_, i) => i)).ok
    }
    case 'tap_find': return response.length === 1 && judgeTapFind(answer, items, itemIndex(response[0])).ok
    case 'page_turn':
    case 'side_by_side': return response.length === 1 && judgePick(answer, labelOf(response[0])).ok
    case 'drag_group': {
      const bin = response.map(itemIndex)
      return bin.every((i): i is number => i !== null) && new Set(bin).size === bin.length && judgeDragGroup(items, answer, bin).ok
    }
    case 'order_scenes': {
      const order = response.map(labelOf)
      return order.every((v): v is string => v !== null) && judgeOrderScenes(answer, order).ok
    }
    default: return false
  }
}

/** 나란히 보기의 「확인」 값 — 아이에게 보일 값(세기는 수, 그 밖은 정답 라벨). 확인이 끝난 뒤에만 서버가 돌려준다. */
export function checkedValue(pack: PlayGuidePack): string {
  if (!guideUsable(pack)) return ''
  const answer = pack.loop.check.answer
  return Array.isArray(answer) ? answer.join(' → ') : String(answer)
}

/** 부모에게 가는 한 줄 — 꾸러미 틀(없으면 계약의 유형 틀) + 아이 이름·실제 답. */
export function laterLine(pack: PlayGuidePack, name: string, estimate: string, checked: string): string {
  if (!guideUsable(pack)) return ''
  const template = pack.moments?.open?.laterLineKo || pack.moments?.point?.laterLineKo || LATER_LINE_TEMPLATES[pack.loop.kind]
  return withParticle(withParticle(template.replace(/○○/g, name), /\[(?:어림|처음)\]/, estimate), /\[(?:확인|바꾼 답)\]/, checked)
}

/** 끝소리 받침 — 한글은 글자로, 숫자는 읽는 소리로, 영어는 끝 자음 소리로 어림한다(tree→트리, cat→캣, nine→나인). */
export function hasFinalConsonant(word: string): boolean {
  const w = word.trim().toLowerCase()
  const last = w.at(-1) ?? ''
  const code = last.charCodeAt(0)
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0
  if (/[0-9]/.test(last)) return '0136780'.includes(last) || /10$/.test(w)
  const core = /[^aeiou]e$/.test(w) && w.length > 2 ? w.slice(0, -1) : w
  return /(ng|[lmnkpt]|ck)$/.test(core)
}

const PAIRS: Record<string, [string, string]> = { 이라고: ['이라고', '라고'], 라고: ['이라고', '라고'], 이었: ['이었', '였'], 였: ['이었', '였'], 이: ['이', '가'], 가: ['이', '가'], 은: ['은', '는'], 는: ['은', '는'], 을: ['을', '를'], 를: ['을', '를'], 과: ['과', '와'], 와: ['과', '와'] }

/** 칸을 값으로 바꾸며 바로 뒤 조사를 값의 받침에 맞춘다 */
function withParticle(text: string, slot: RegExp, value: string): string {
  const re = new RegExp(`${slot.source}(이라고|라고|이었|였|이|가|은|는|을|를|과|와)?`, 'g')
  return text.replace(re, (_m, particle?: string) => {
    if (!particle) return value
    const [withBatchim, without] = PAIRS[particle]
    return value + (hasFinalConsonant(value) ? withBatchim : without)
  })
}

/** 돌려줄 말 보기 셋 — 꾸러미에 없으면 기본 셋. */
export function replyChoices(pack: PlayGuidePack): string[] {
  const own = pack.moments?.point?.replies ?? pack.moments?.open?.replies
  return own && own.length >= 3 ? own.slice(0, 3) : ['직접 세어 봤구나!', '끝까지 알아냈네!', '다음 책도 같이 알아보자!']
}

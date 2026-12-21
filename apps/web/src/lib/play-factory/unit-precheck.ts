// apps/web/src/lib/play-factory/unit-precheck.ts
// 계약 판 8 — 들머리 확인(PLAY_METHOD_ALIGNMENT_DESIGN §3.5). 섬 2~3 유닛마다 처음 보는 규칙 낱말 다섯 문항.
// 정답(answer)과 듣고 고르기의 들을 낱말(word)은 서버 판정용이다 — 화면 값으로는 precheckForScreen 결과만 내려보낸다.
// 순수 함수만(쓰기·네트워크 없음). 발행된 섬 2 코스 꾸러미는 바꾸지 않고 따로 묶는다(PRECHECK_SCHEMA).

export const PRECHECK_SCHEMA = 'vocaflow/play-unit-precheck@1'
export const PRECHECK_KINDS = ['read_pick', 'listen_pick'] as const
export type PrecheckKind = (typeof PRECHECK_KINDS)[number]
export const PRECHECK_ITEMS = 5
export const PRECHECK_OPTIONS = 3

/**
 * 한 문항.
 * - read_pick: 화면에 word(글자)를 보이고, 보기 셋(낱말 그림 — 그림이 없으면 보기 소리 클립) 가운데 맞는 것을 고른다. 보기 글자는 화면에 싣지 않는다.
 * - listen_pick: word 의 낱말 클립을 듣고, 보기 셋(글자) 가운데 고른다. word 는 화면에 내려가지 않는다.
 * answer = options 안의 위치(0~2).
 */
export interface PrecheckItem {
  kind: PrecheckKind
  word: string
  options: [string, string, string]
  answer: 0 | 1 | 2
  /** 어드민 기록 — 발음 기호(IPA, shared_dictionary)와 규칙 맞음 근거. 앱은 읽지 않는다. */
  ipa?: string
}

export interface UnitPrecheck {
  unit_id: string
  items: PrecheckItem[]
}

/** 별도 묶음(파일) — 코스 꾸러미와 섞지 않는다. release 'dev' 는 개발에서만 읽힌다(dev-release.ts 규칙과 같다). */
export interface UnitPrecheckBundle {
  schema: typeof PRECHECK_SCHEMA
  revision: number
  release: 'dev' | 'prod'
  /** 발행된 코스 꾸러미 판(바꾸지 않은 대상) — 예: { id:'colors-race-01-release', revision:'1' } */
  course_bundle?: { id: string; revision: string }
  units: UnitPrecheck[]
  /** 두 AI 검수 기록(ai_review) — 사람 검수가 아니다 */
  reviews: { reviewer: string; ai_model: string; kind: 'ai_review'; at: string; verdict: 'approved' | 'changes'; unit_ids: string[] }[]
}

const WORD = /^[a-z]+$/

/** 모양 검사 — 문항 다섯 · 보기 셋 · 정답 하나 · 보기 겹침 없음 · 정답 보기 = (listen_pick: word, read_pick: word). */
export function checkUnitPrecheck(p: UnitPrecheck, taught: ReadonlySet<string> = new Set()): string[] {
  const out: string[] = []
  if (!p.unit_id) out.push('unit_id.missing')
  if (!Array.isArray(p.items) || p.items.length !== PRECHECK_ITEMS) out.push(`items.count:${p.items?.length ?? 0}`)
  const words = new Set<string>()
  ;(p.items ?? []).forEach((it, i) => {
    const at = `${i + 1}`
    if (!PRECHECK_KINDS.includes(it.kind)) out.push(`kind:${at}`)
    if (!WORD.test(it.word ?? '')) out.push(`word:${at}`)
    if (!Array.isArray(it.options) || it.options.length !== PRECHECK_OPTIONS) { out.push(`options.count:${at}`); return }
    if (new Set(it.options).size !== PRECHECK_OPTIONS) out.push(`options.duplicate:${at}`)
    if (!it.options.every((o) => WORD.test(o))) out.push(`options.word:${at}`)
    if (![0, 1, 2].includes(it.answer)) out.push(`answer:${at}`)
    else if (it.options[it.answer] !== it.word) out.push(`answer.not_word:${at}`)
    if (it.options.filter((o) => o === it.word).length !== 1) out.push(`answer.not_unique:${at}`)
    if (taught.has(it.word)) out.push(`word.taught:${at}:${it.word}`)
    if (words.has(it.word)) out.push(`word.repeat:${at}`)
    words.add(it.word)
  })
  return out
}

/** 보기 하나의 화면 꼴 — read_pick 은 낱말 글자를 싣지 않는다(글자 맞추기로 풀리지 않게). */
export interface PrecheckScreenOption {
  /** 보기 위치(0~2) — 앱은 이 값을 그대로 판정 요청에 보낸다. 정답 여부는 싣지 않는다. */
  i: number
  /** listen_pick — 글자 */
  text?: string
  /** read_pick — 그림(낱말이 드러나지 않는 주소·조각 위치) 또는 소리(불투명 주소) */
  picture?: { src: string; x: number; y: number; columns: number; rows: number }
  audio?: string
}

/** 화면 문항 — 정답 위치도, 듣고 고르기의 들을 낱말도 없다. */
export interface PrecheckScreenItem {
  n: number
  kind: PrecheckKind
  /** read_pick 만 — 읽을 글자 */
  text?: string
  /** listen_pick 만 — 들을 소리(불투명 주소: 낱말이 드러나지 않는 서버 경로) */
  audio?: string
  options: PrecheckScreenOption[]
}

export interface PrecheckMedia {
  /** listen_pick 문항 소리 — 낱말이 들어가지 않는 주소 */
  itemAudio(unitId: string, n: number): string | null
  /** read_pick 보기 그림·소리 — 낱말이 들어가지 않는 주소. 없으면 null */
  optionMedia(unitId: string, n: number, i: number, word: string): Pick<PrecheckScreenOption, 'picture' | 'audio'> | null
}

const leaks = (url: string | undefined, words: readonly string[]) => !!url && words.some((w) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`, 'i').test(url))

/**
 * 화면으로 내려보낼 꼴. 소리·그림이 하나라도 없거나 주소에 낱말이 드러나면 null — 앱은 그 유닛의 들머리 확인을 띄우지 않는다(다섯 문항 원칙).
 */
export function precheckForScreen(p: UnitPrecheck, media: PrecheckMedia): { unit_id: string; items: PrecheckScreenItem[] } | null {
  const items: PrecheckScreenItem[] = []
  for (const [k, it] of p.items.entries()) {
    const n = k + 1
    if (it.kind === 'listen_pick') {
      const audio = media.itemAudio(p.unit_id, n)
      if (!audio || leaks(audio, it.options)) return null
      items.push({ n, kind: it.kind, audio, options: it.options.map((o, i) => ({ i, text: o })) })
    } else {
      const options: PrecheckScreenOption[] = []
      for (const [i, o] of it.options.entries()) {
        const m = media.optionMedia(p.unit_id, n, i, o)
        if (!m || (!m.picture && !m.audio) || leaks(m.audio, it.options) || leaks(m.picture?.src, it.options)) return null
        options.push({ i, ...m })
      }
      items.push({ n, kind: it.kind, text: it.word, options })
    }
  }
  return { unit_id: p.unit_id, items }
}

/** 서버 판정 — 첫 응답만 쓴다(앱이 첫 응답만 보낸다). */
export function judgePrecheckItem(p: UnitPrecheck, n: number, pick: number): boolean {
  const it = p.items[n - 1]
  return !!it && Number.isInteger(pick) && pick === it.answer
}

/** 다섯 중 다섯을 첫 응답으로 맞혔는가(§3.5 「아는 유닛」). */
export function precheckPassed(p: UnitPrecheck, firstPicks: readonly number[]): boolean {
  return p.items.length === PRECHECK_ITEMS && firstPicks.length === PRECHECK_ITEMS && p.items.every((_, i) => judgePrecheckItem(p, i + 1, firstPicks[i]))
}

/** 묶음 읽기 — 깨졌으면 null. release 는 없거나 모르면 'prod'(dev-release.ts 와 같은 규칙). */
export function readUnitPrecheckBundle(v: unknown): UnitPrecheckBundle | null {
  const b = v as Partial<UnitPrecheckBundle> | null
  if (!b || b.schema !== PRECHECK_SCHEMA || !Array.isArray(b.units)) return null
  return { schema: PRECHECK_SCHEMA, revision: Number(b.revision) || 1, release: b.release === 'dev' ? 'dev' : 'prod', ...(b.course_bundle ? { course_bundle: b.course_bundle } : {}), units: b.units as UnitPrecheck[], reviews: Array.isArray(b.reviews) ? b.reviews : [] }
}

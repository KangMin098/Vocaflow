// apps/web/src/lib/play-factory/book-curation.ts
//
// **StoryWeaver 책 한 권을 Play 에 들일지 — 책 단위 큐레이션 판정(순수 함수).**
//
// 2026-12-13 실측: 은행 StoryWeaver 46권 = Pratham Books 21 + StoryWeaver Community 25.
// Community 25권은 전부 StoryWeaver 레벨 4, 대다수가 「Created by Children」이고 죽음·피·칼·총·위저보드
// 같은 내용이 본문에 있는데도 age_band=kids 로 들어와 있었다. 원천 레벨·출판사·분류·본문을 겹쳐 보지 않으면
// 「kids 라서 통과」가 된다. 이 함수가 그 겹침을 한 번에 계산한다 — 조회 때 계산, 저장 없음.
// 판정은 큐레이션에 시간을 쓸지의 권고다. age_band·발행 상태를 바꾸지 않고, 판 검사·검수 관문을 대신하지 않는다.
//
// 기준 정본: docs/vocaflow-2.0/STORYWEAVER_PLATFORM_PLAY_DESIGN.md §4.2 · §8.3 · §8.4.

import { playAdaptationAllowed } from '@vocaflow/library-pipeline/story'

import { BOOK_PLAN_LABEL, type BookPlan, type BookVerdict } from './book-curation-labels'

export { BOOK_PLAN_LABEL, BOOK_VERDICT_LABEL, type BookPlan, type BookVerdict } from './book-curation-labels'

export interface BookCurationInput {
  title: string
  license: string | null
  ageBand: string | null
  vLevel: number | null
  publisher: string | null
  /** StoryWeaver 레벨 문자열('1'~'4') — Emergent 는 emergent=true 로 따로 온다 */
  swLevel: string | null
  emergent: boolean
  categories: readonly string[]
  /** 쪽 글(원문 삽화 alt) — 쪽 순서 */
  pageTexts: readonly string[]
}


export interface BookCurationReview {
  verdict: BookVerdict
  /** 사람이 읽을 이유 — 판정에 쓰인 순서대로 */
  reasons: string[]
  /** 원천 레벨로 본 Play 쓰임 */
  plan: BookPlan
  planLabel: string
  /** 본문에서 찾은 아이 부적합 의심 낱말(중복 없음) */
  riskWords: string[]
  /** 책 속 학습 쪽(만들기·사실·해 보기·그려 보기) — 0부터 센 쪽 번호. 책 글이라 CC BY 로 쓸 수 있다 */
  learningPages: number[]
  communityBook: boolean
}


/** 아이 화면에 그대로 둘 수 없는 내용의 신호. 하나는 「확인」, 서로 다른 둘 이상은 「제외」. */
const RISK = /\b(guns?|kill(?:s|ed|ing)?|blood(?:y)?|dead|deaths?|die[ds]?|ouija|sacrifice[ds]?|murder(?:s|ed)?|knife|knives|weapons?|wars?|drunk|devils?|demons?|ghosts?|corpses?|suicide)\b/gi
/** 책 속 학습 쪽 — 만들기·사실 상자·해 보기·그려 보기. 이야기 문장과 구별되는 머리말 신호만 본다. */
const LEARNING = /(things to do|did you know|here[’']s how to|how to make|you will need|try this|fun facts?|meet the [a-z-]+|draw pictures|activity:|let[’']s (?:make|try|find out))/i
/** 커뮤니티 원고 가운데 기본 제외 분류(설계 §4.2). */
const EXCLUDE_CATEGORIES = ['Scary']
const COMMUNITY_EXCLUDE_CATEGORIES = ['Created by Children']

function normalizeRisk(word: string): string {
  const w = word.toLowerCase()
  if (/^kill/.test(w)) return 'kill'
  if (/^blood/.test(w)) return 'blood'
  if (/^(die|died|dies|dead|death|deaths)$/.test(w)) return 'death'
  if (/^gun/.test(w)) return 'gun'
  if (/^knive|^knife/.test(w)) return 'knife'
  if (/^war/.test(w)) return 'war'
  return w.replace(/s$/, '')
}

export function planFor(input: Pick<BookCurationInput, 'swLevel' | 'emergent' | 'vLevel'>): BookPlan {
  if (input.emergent) return 'original'
  if (input.swLevel === '1') return input.vLevel !== null && input.vLevel <= 1 ? 'original' : 'play_edition'
  if (input.swLevel === '2') return 'play_edition'
  return 'picture_walk'
}

export function reviewBookForPlay(input: BookCurationInput): BookCurationReview {
  const reasons: string[] = []
  let verdict: BookVerdict = 'proceed'
  const lower = (v: BookVerdict) => { if (v === 'exclude' || (v === 'check' && verdict === 'proceed')) verdict = v }

  const text = input.pageTexts.join(' ')
  const riskWords = [...new Set([...text.matchAll(RISK)].map(m => normalizeRisk(m[1])))].sort()
  const learningPages = input.pageTexts.flatMap((t, i) => (LEARNING.test(t) ? [i] : []))
  const communityBook = /community/i.test(input.publisher ?? '')
  const plan = planFor(input)

  const scary = input.categories.filter(c => EXCLUDE_CATEGORIES.includes(c))
  if (scary.length) { lower('exclude'); reasons.push(`분류 ${scary.join('·')} — 기본 제외`) }
  if (riskWords.length >= 2) { lower('exclude'); reasons.push(`본문 부적합 신호 ${riskWords.join(', ')}`) }
  else if (riskWords.length === 1) { lower('check'); reasons.push(`본문 「${riskWords[0]}」 — 문맥 확인`) }
  if (communityBook) {
    const byKids = input.categories.filter(c => COMMUNITY_EXCLUDE_CATEGORIES.includes(c))
    if (byKids.length) { lower('exclude'); reasons.push('커뮤니티 · Created by Children — 기본 제외') }
    else { lower('check'); reasons.push('커뮤니티 원고 — 출판사 편집 없음, 전 쪽 확인') }
  }
  if (input.ageBand !== 'kids') { lower('check'); reasons.push('아이 적합성(kids) 판정 전') }
  if (!playAdaptationAllowed(input.license)) {
    if (plan === 'original') reasons.push(`라이선스 ${input.license ?? '미상'} — 원문만, 판 금지`)
    else { lower('exclude'); reasons.push(`라이선스 ${input.license ?? '미상'} — 개작(판) 불가인데 원문 수준이 높음`) }
  }
  if (!input.emergent && (input.swLevel === '3' || input.swLevel === '4')) {
    reasons.push(`StoryWeaver 레벨 ${input.swLevel} — V0 아이에게는 그림 산책만`)
  }
  if (learningPages.length) reasons.push(`책 속 학습 쪽 ${learningPages.map(i => i + 1).join('·')}쪽 — 꾸러미 「해 보기」 재료`)
  if (verdict === 'proceed' && reasons.length === 0) reasons.push('권리·출판사·내용 신호 이상 없음')

  return { verdict, reasons, plan, planLabel: BOOK_PLAN_LABEL[plan], riskWords, learningPages, communityBook }
}

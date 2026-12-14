// apps/web/src/lib/library/storyweaver-teacher.ts
//
// StoryWeaver 「교육자용 주제 목록(Lists)」의 교사용 자료 큐레이션 — 판단부(순수 함수).
// 원천: 공개 목록 상세 API `GET https://storyweaver.org.in/api/v1/lists/<id>` 의
//   data.description(목록 지도 의도) · data.books[].usageInstructions.txt(책별 수업 활용 안내).
// 저장: library_seed_catalog.curation_meta.storyweaver_teacher (+ 은행 책 library_books.curation_metadata.teacher_guide).
// 권리: 책 본문은 CC BY 4.0 이지만 목록 설명·활용 안내문에는 별도 라이선스 표기가 없다 → 원문은 어드민 참고용으로만
//   보관하고(reference_only), 아이·보호자 화면에는 원문을 옮기지 않고 활동 유형·우리 말로 다시 쓴 안내만 쓴다.
//   낭독(Readalong)·영상은 CC BY-NC-ND 라 가져오지 않는다.

export const TEACHER_ACTIVITY_KINDS = [
  'discuss', // 이야기 나누기·질문
  'predict', // 예측·추론(표지·중간 멈춤)
  'draw', // 그리기·만들기
  'observe', // 관찰·기록
  'experiment', // 실험·탐구
  'move', // 몸으로 흉내·놀이
  'write', // 쓰기·문장 완성
  'research', // 조사·발표
] as const
export type TeacherActivityKind = (typeof TEACHER_ACTIVITY_KINDS)[number]

/** 활동 유형 판정 규칙 — 안내문 영어 낱말로. 하나도 안 맞으면 discuss. */
const KIND_RULES: ReadonlyArray<readonly [TeacherActivityKind, RegExp]> = [
  ['predict', /\b(predict\w*|guess\w*|what happens next|who they think|invite guesses|clues?)\b/i],
  ['draw', /\b(draw\w*|drawing|poster\w*|craft|make (?:a|an|their)|design\w*|colou?r\w*)\b/i],
  ['observe', /\b(observe\w*|notice\w*|nature walk|watch \w+ together|look (?:around|for))\b/i],
  ['experiment', /\b(experiment\w*|tinker\w*|test (?:it|this)|try out)\b/i],
  ['move', /\b(imitate|act (?:it )?out|role[- ]?play|move their bodies|dance|mime)\b/i],
  ['write', /\b(writ(?:e|ing)|complete this|list of|journal|scrapbook)\b/i],
  ['research', /\b(find out|research|collect information|present\w*|project)\b/i],
  ['discuss', /\b(discuss\w*|talk (?:to|about)|ask (?:the )?(?:children|them)|share|conversation\w*|questions?)\b/i],
]

export function teacherActivityKinds(text: string): TeacherActivityKind[] {
  const kinds = KIND_RULES.filter(([, re]) => re.test(text)).map(([kind]) => kind)
  kinds.sort((a, b) => TEACHER_ACTIVITY_KINDS.indexOf(a) - TEACHER_ACTIVITY_KINDS.indexOf(b))
  return kinds.length > 0 ? kinds : ['discuss']
}

export interface TeacherListRef {
  id: number
  title: string
  categories: string[]
  publisher: string | null
}

export interface TeacherBookGuide {
  /** 카탈로그 source_id 와 같은 StoryWeaver 슬러그. */
  slug: string
  title: string
  level: string | null
  lists: TeacherListRef[]
  /** 목록마다 다른 안내가 붙을 수 있다 — 같은 문장은 한 번만. 원문(reference_only). */
  usage_en: string[]
  kinds: TeacherActivityKind[]
}

export interface StoryweaverTeacherMeta {
  lists: TeacherListRef[]
  usage_en: string[]
  kinds: TeacherActivityKind[]
  rights: 'reference_only'
  synced_at: string
}

interface ApiBook {
  slug?: unknown
  title?: unknown
  level?: unknown
  language?: unknown
  usageInstructions?: { txt?: unknown } | null
}
interface ApiList {
  id?: unknown
  title?: unknown
  categories?: unknown
  publisher?: { name?: unknown } | null
  books?: unknown
}

const clean = (value: unknown): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')

/** 목록 상세 응답 하나 → 책별 안내(영어 책만 · 안내문 없는 책도 목록 소속은 남긴다). */
export function parseTeacherList(json: unknown): { list: TeacherListRef; books: TeacherBookGuide[] } | null {
  const data = (json as { data?: ApiList } | null)?.data
  if (!data || typeof data.id !== 'number') return null
  const list: TeacherListRef = {
    id: data.id,
    title: clean(data.title),
    categories: Array.isArray(data.categories) ? data.categories.map(clean).filter(Boolean) : [],
    publisher: clean(data.publisher?.name) || null,
  }
  const books: TeacherBookGuide[] = []
  for (const raw of Array.isArray(data.books) ? (data.books as ApiBook[]) : []) {
    const slug = clean(raw.slug)
    if (!slug || clean(raw.language) !== 'English') continue
    const usage = clean(raw.usageInstructions?.txt)
    books.push({
      slug,
      title: clean(raw.title),
      level: clean(raw.level) || null,
      lists: [list],
      usage_en: usage ? [usage] : [],
      kinds: usage ? teacherActivityKinds(usage) : [],
    })
  }
  return { list, books }
}

/** 여러 목록의 같은 책을 하나로 — 목록·안내·유형 합집합(순서 보존 · 중복 제거). */
export function mergeTeacherGuides(guides: readonly TeacherBookGuide[]): Map<string, TeacherBookGuide> {
  const out = new Map<string, TeacherBookGuide>()
  for (const g of guides) {
    const prev = out.get(g.slug)
    if (!prev) {
      out.set(g.slug, { ...g, lists: [...g.lists], usage_en: [...g.usage_en], kinds: [...g.kinds] })
      continue
    }
    for (const l of g.lists) if (!prev.lists.some((p) => p.id === l.id)) prev.lists.push(l)
    for (const u of g.usage_en) if (!prev.usage_en.includes(u)) prev.usage_en.push(u)
    for (const k of g.kinds) if (!prev.kinds.includes(k)) prev.kinds.push(k)
  }
  for (const g of out.values()) g.kinds.sort((a, b) => TEACHER_ACTIVITY_KINDS.indexOf(a) - TEACHER_ACTIVITY_KINDS.indexOf(b))
  return out
}

export function teacherMeta(guide: TeacherBookGuide, now: Date): StoryweaverTeacherMeta {
  return { lists: guide.lists, usage_en: guide.usage_en, kinds: guide.kinds, rights: 'reference_only', synced_at: now.toISOString() }
}

/** 기존 값과 내용이 같으면 null(쓰지 않음 — synced_at 만 다른 경우 포함). jsonb 키 순서에 기대지 않는다. */
export function teacherMetaChanged(prev: unknown, next: StoryweaverTeacherMeta): boolean {
  const p = prev as Partial<StoryweaverTeacherMeta> | null | undefined
  if (!p) return true
  const ids = (ls: TeacherListRef[] | undefined) => (ls ?? []).map((l) => `${l.id}:${l.title}:${(l.categories ?? []).join('|')}:${l.publisher ?? ''}`).join(',')
  return ids(p.lists) !== ids(next.lists) || (p.usage_en ?? []).join('\n') !== next.usage_en.join('\n') || (p.kinds ?? []).join(',') !== next.kinds.join(',')
}

/** 어드민·Play 공통 한국어 이름. */
export const TEACHER_ACTIVITY_LABELS: Readonly<Record<TeacherActivityKind, string>> = {
  discuss: '이야기 나누기',
  predict: '예측하기',
  draw: '그리기·만들기',
  observe: '관찰하기',
  experiment: '실험하기',
  move: '몸으로 하기',
  write: '쓰기',
  research: '조사·발표',
}

/**
 * Play 활용 설계 — 교사용 활동 유형이 Play 앱에서 무엇이 되는가(정본: docs/vocaflow-2.0/STORYWEAVER_TEACHER_RESOURCES.md).
 * scored = 사전 구축 정답이 있어 채점·숙달 근거가 될 수 있는가. 나머지는 자유 활동(참여 보상만, 숙달 산입 금지).
 * place = 책 읽기 중(reader) · 다 읽은 뒤 활동 카드(after) · 보호자·교사 안내(guide).
 */
export interface PlayTeacherUse {
  play: string
  skill: 'listening' | 'speaking' | 'reading' | 'writing'
  place: 'reader' | 'after' | 'guide'
  scored: boolean
}
export const PLAY_TEACHER_USE: Readonly<Record<TeacherActivityKind, PlayTeacherUse>> = {
  discuss: { play: '책 이야기 질문 — 그림 보고 문장 틀로 영어 한 마디', skill: 'speaking', place: 'after', scored: false },
  predict: { play: '다음 장면 맞히기 — 중간 쪽에서 멈추고 다음 쪽 그림 2~3장 중 고르기', skill: 'reading', place: 'reader', scored: true },
  draw: { play: '그려서 말하기 — 그리고 영어 낱말로 이름 붙이기', skill: 'speaking', place: 'after', scored: false },
  observe: { play: '찾아보기 미션 — 집·밖에서 책 속 물건 찾기', skill: 'speaking', place: 'after', scored: false },
  experiment: { play: '보호자와 해 보기 — 안전한 집 실험 안내', skill: 'listening', place: 'guide', scored: false },
  move: { play: '따라 하기 몸놀이 — 책 속 동사를 듣고 몸으로', skill: 'listening', place: 'after', scored: false },
  write: { play: '문장 완성 — 책 낱말 타일로 한 문장 틀 채우기(C 섬)', skill: 'writing', place: 'after', scored: true },
  research: { play: '보호자·교사 확장 — 조사·발표(고학년·교실)', skill: 'speaking', place: 'guide', scored: false },
}

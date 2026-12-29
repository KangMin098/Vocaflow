// scripts/play/gemini-judge/tables.mjs
// 판정표 두 가지 — 프롬프트와 출력 모양(JSON Schema). Gemini 에는 gemini.mjs toGeminiSchema 로 바꿔 responseSchema 로 강제하고,
// 받은 뒤 이 JSON Schema 로 다시 검사한다.
//   art-intake  : 그림 받기 규칙(16차) 판정표 — 그래픽 세션 낱말 그림 판정(papercut words-isl3/judge.mjs 칸 확인 (a)~(d) + 시트 style)을
//                 그림 한 장 단위로 옮긴 것. 출력 = Claude 판정(packets/<p>/claude.json results[]) 과 같은 칸: verdict · items 6 · note.
//   text-picture: 열리는 책 17차 글그림 대조 — JUDGE.md 판정표 · Codex 판정(codex-r17.mjs) 과 같은 입력(쪽 글·그림 + 첫 판정자 초안)과 같은 출력 모양.
import path from 'node:path'

export const ART_ITEMS = ['shows', 'word_from_picture', 'no_extra', 'people_ok', 'no_text', 'style']

export const artSchema = {
  type: 'object', additionalProperties: false,
  required: ['verdict', 'items', 'note'],
  properties: {
    verdict: { enum: ['pass', 'fail'] },
    items: { type: 'object', additionalProperties: false, required: ART_ITEMS, properties: Object.fromEntries(ART_ITEMS.map((k) => [k, { type: 'boolean' }])) },
    seen: { type: 'array', items: { type: 'string' } },
    note: { type: 'string' },
  },
}

/** entry = { id, word?, must_show:[…] } */
export function artPrompt(entry) {
  const word = entry.word ?? (/^[a-z][a-z' -]*$/.test(entry.id) ? entry.id : null)
  return [
    '너는 한국 초등학생용 영어 앱 그림의 독립 판정자다. 그림을 만들지 않았고 다른 판정자의 결과를 보지 않았다. 붙인 그림 한 장을 직접 보고 판정한다.',
    word ? `낱말 카드 그림이다. 낱말: "${word}"` : `쪽 그림이다. id: ${entry.id}`,
    '보여야 할 것(장면 글):',
    ...entry.must_show.map((m, i) => `${i + 1}. ${m}`),
    '',
    '항목마다 true/false:',
    '- shows: 보여야 할 것이 모두 그림에 보인다.',
    word
      ? `- word_from_picture: 그림만 보고 "${word}" 가 떠오른다 — 다른 낱말(비슷한 낱말·더 쉬운 낱말·물건 이름)로 먼저 읽히면 false (예: kick 은 공이 발에서 떠나는 순간, alone 은 사람 없이 개 한 마리, ship 은 돛 없는 배, home 은 house 와 구분되는 단서).`
      : '- word_from_picture: 그림만 보고 보여야 할 것이 무엇인지 알아볼 수 있다.',
    '- no_extra: 장면 글에 없는 것이 크게 끼어들지 않는다.',
    '- people_ok: 사람이 있으면 단순한 점 눈의 학령기 아이·어른이고 아기가 아니며 손·팔다리가 이상하게 붙지 않았다(사람이 없으면 true).',
    '- no_text: 글자·숫자·간판 글씨가 없다(물결 줄은 괜찮다).',
    '- style: 검은 외곽선 없는 납작한 벡터 그림 · 밝은 색 · 그라데이션 없음.',
    'verdict 는 여섯 항목이 모두 true 일 때만 "pass", 하나라도 false 면 "fail".',
    'seen 에는 실제로 보인 주요 대상을 짧게 적는다. note 는 한국어 한두 문장 — 근거, fail 이면 무엇이 빠졌거나 어떻게 잘못 읽히는지.',
  ].join('\n')
}

/** 판정 정리: 항목이 다 true 가 아닌데 pass 라고 하면 fail 로 고치지 않고 그대로 두되 표시(모델 자기모순) — 일치율은 verdict 그대로 센다. */
export function artCheck(out) {
  const allTrue = ART_ITEMS.every((k) => out.items?.[k] === true)
  return { consistent: (out.verdict === 'pass') === allTrue }
}

// ── 글그림 대조(17차) ───────────────────────────────────────────
const agreeNote = { type: 'object', additionalProperties: false, required: ['verdict', 'note'], properties: { verdict: { enum: ['agree', 'reject'] }, note: { type: 'string' } } }
/** codex-r17.mjs schema · reviews/r17/judge/codex-schema.json 과 같은 모양. */
export const textPictureSchema = {
  type: 'object', additionalProperties: false,
  required: ['bookId', 'pages_seen', 'title_pages', 'text_picture', 'question', 'usage', 'premeet', 'names'],
  properties: {
    bookId: { type: 'string' }, pages_seen: { type: 'integer' },
    title_pages: agreeNote,
    text_picture: { type: 'object', additionalProperties: false, required: ['verdict', 'note'], properties: { verdict: { enum: ['pass', 'fail'] }, note: { type: 'string' } } },
    question: agreeNote,
    usage: { type: 'object', additionalProperties: false, required: ['verdict', 'bands', 'mode', 'note'], properties: { verdict: { enum: ['agree', 'reject'] }, bands: { type: 'array', items: { enum: ['1-2', '3-4', '5-6', 'open'] } }, mode: { enum: ['together', 'together_to_alone'] }, note: { type: 'string' } } },
    premeet: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['word', 'verdict', 'note'], properties: { word: { type: 'string' }, verdict: { enum: ['agree', 'reject'] }, note: { type: 'string' } } } },
    names: agreeNote,
  },
}

/** JUDGE.md 의 Criteria 절만(있으면) — 첫 판정자가 받은 판정표를 같이 보여 준다. */
export function judgeCriteria(md) {
  if (!md) return ''
  const s = md.indexOf('Criteria:'), e = md.indexOf('Rules:')
  return s >= 0 ? md.slice(s, e > s ? e : undefined).trim() : ''
}

/** book = chunk-NN.json items[i] · draft = chunk-NN.claude.json items[j](같은 bookId). codex-r17.mjs prompt 와 같은 판정 기준. */
export function textPicturePrompt(book, draft, criteria = '') {
  const pages = book.pages.map((p) => `[${p.illustration}] ${p.image ? `(그림 ${path.basename(p.image)} — 붙인 그림 중 ${book.pages.filter((q) => q.image).indexOf(p) + 1}번째)` : '(그림 없음)'} ${p.text || '(글 없음)'}`).join('\n')
  return [
    '너는 한국 초등 1~4학년 영어 학습 앱의 두 번째 독립 판정자다(첫 판정자 = 다른 AI). 붙인 그림을 모두 직접 보고 판정한다.',
    `책: ${book.title} (bookId ${book.bookId}) · 섬 ${book.island} · 코스 ${book.course} · 구간 ${book.band}${(book.adds ?? []).includes('ra_sea') ? ' + 열린 바다' : ''}`,
    '쪽(삽화 번호 · 글) — 그림은 삽화 번호 차례대로 붙였다:', pages,
    '', '첫 판정자의 초안:', JSON.stringify({ title_pages: draft.title_pages, text_picture: draft.text_picture, question: draft.question, usage: draft.usage, premeet: draft.premeet, names: draft.names?.final }, null, 1),
    ...(criteria ? ['', '첫 판정자가 받은 판정표(참고 · 영어):', criteria] : []),
    '', '판정 기준:',
    '- title_pages: 이야기 없는 제목·판권 쪽 목록이 맞으면 agree.',
    '- text_picture: 이야기 쪽마다 그림이 글과 맞는가(인물·사물·행동 · 모순 없음) — 네가 직접 본 결과로 pass/fail(초안과 무관). fail 이면 쪽 번호와 어긋남.',
    '- question: 한국어 질문이 자연스럽고, 선택지 그림 2~3개 중 정답이 글 또는 그림으로 하나로 정해지며 오답이 분명히 아니고, 근거(evidence)가 정답 그림 쪽인가 → agree/reject.',
    '- usage: 들으며 읽기(낭독을 들으며 읽기)로 한국 초등 1~4학년에게 내용·길이·난도가 맞는가. 폭력·공포·죽음·종교 전도·성인 주제·지나친 길이만 reject. bands 는 섬 4→"3-4", 섬 5·6→"5-6", 열린 바다면 "open" 더함 — 네가 맞다고 보는 값을 적는다. mode 도 네 판단.',
    '- premeet: 낱말마다 point_illustration 이 그 낱말이 또렷이 보이는 이야기 쪽이면(또는 null 이 맞으면) agree. 초안의 premeet 낱말 차례 그대로 하나씩.',
    '- names: 최종 이름 목록이 쪽 글의 고유 이름(사람·동물·장소 — 사전 낱말 아님)과 맞으면 agree.',
    `bookId 는 "${book.bookId}" 그대로. 모든 note 는 한국어 한두 문장. pages_seen = 실제로 본 그림 수.`,
  ].join('\n')
}

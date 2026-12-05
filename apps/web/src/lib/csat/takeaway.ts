// apps/web/src/lib/csat/takeaway.ts
//
// **가져갈 한 줄**(지시문 6 §5 · 7 §1) — 교수 계약(`teaching-contract.ts`) 옆의 유형별 정본. 26유형 키가 같다(회귀가 대조).
//   · 한 줄은 두 마디다: `core`(본질 — 이 유형에서 무엇이 답을 정하는가) + `method`(방법 — 그래서 선지에서 무엇을 하는가).
//     각 마디 16음절 안팎. 문항 · 강의를 모르는 사람이 읽어도 뜻이 서야 한다 — 「기준」 「누적」 「관계」 같은 틀 낱말만으로 된
//     마디는 쓰지 않고 구체 명사 · 동사로 쓴다. 유형 전체에 통해야 한다(문항의 포인트는 「이번 문항」 층에 둔다).
//   · `line` = core + ' ' + method. 문항마다 새로 짓지 않는다. 묶음이 있는 유형은 묶음 강의의 후렴과 글자까지 같다(회귀).
//   · `but`  — 「단,」 조건 한 줄. 조건 없는 요령을 한 줄로 삼지 않는다.
//   · `fill` — 채우기 재료(묶음이 있는 유형만): 비울 낱말 둘(본질 마디에서 하나 · 방법 마디에서 하나, 글자 그대로) ·
//              틀린 조각과 「왜 아닌지」 한 문장.
// 채우기는 숙달로 세지 않는다(기록 없음 · 분석 이벤트만). 정오 색 · 벌점 없음 — 틀린 조각은 되돌아온다.

export interface TakeawayDecoy {
  text: string
  /** 틀린 조각을 골랐을 때 강의 자막이 말하는 한 문장 */
  why: string
}

export interface TakeawayFill {
  /** 비울 두 곳 — [본질 마디 안 낱말, 방법 마디 안 낱말] · 한 줄 안에 한 번씩만 나오는 글자 */
  holes: [string, string]
  decoys: TakeawayDecoy[]
}

export interface Takeaway {
  core: string
  method: string
  line: string
  but: string
  fill?: TakeawayFill
}

const two = (core: string, method: string, but: string, fill?: TakeawayFill): Takeaway => ({ core, method, line: `${core} ${method}`, but, ...(fill ? { fill } : {}) })

const BLANK = two(
  '빈칸 문장은 필자 주장을 다시 말한 것.',
  '선지를 넣어 주장과 같은 뜻인지 읽는다.',
  '빈칸 문장에 부정 · 양보가 있으면, 그 틀이 뒤집는지 먼저 정하고 넣어 읽는다.',
  {
    holes: ['필자 주장', '같은 뜻'],
    decoys: [
      { text: '첫 문장', why: '첫 문장은 양보한 쪽일 수도 있어요. 빈칸이 다시 말하는 건 필자가 참이라고 하는 말이에요.' },
      { text: '많이 나온 낱말', why: '많이 나온 낱말은 반대쪽에서도 나와요. 선지 낱말이 지문에 있는지가 아니라 뜻이 같은지를 봐요.' },
      { text: '그럴듯한 말', why: '그럴듯한 말은 지문에 없는 뜻을 들여오기 쉬워요. 넣고 읽어서 주장과 같은지만 봐요.' },
    ],
  },
)
const BLANK2 = two('두 빈칸은 각자 다른 조건을 건다.', '두 칸이 다 맞는 쌍만 남긴다.', '한 칸이 먼저 확정돼도 끝내지 않고, 다른 칸의 조건을 그 쌍에 대 본다.')
const VOCAB = two('문맥이 낱말이 가야 할 방향을 정한다.', '밑줄 낱말을 반대말로 바꿔 읽어 본다.', '부정적인 낱말이 보여도, 앞뒤 인과 · 목적 방향과 어긋날 때만 답이다.')
const REFER = two('대명사는 그 행동을 한 사람을 가리킨다.', '가까운 이름보다 행동의 주인을 따른다.', '두 인물이 같은 성별이면, 말하고 움직인 사람을 문장마다 적어 둔다.')
const FACT = two('선지는 지문 진술의 한 성분을 바꾼다.', '주체 · 행동 · 때를 하나씩 맞댄다.', '낱말이 지문에 그대로 있어도, 주체나 시점이 바뀌었으면 어긋난 진술이다.')
const GIST_FILL: TakeawayFill = {
  holes: ['거듭 돌아오는', '셋 다'],
  decoys: [
    { text: '처음 나오는', why: '첫 문장은 개념 소개일 때가 많아요. 처음이 아니라 필자가 여러 번 되돌아오는 말을 봐요.' },
    { text: '길게 인용한', why: '인용 · 정의는 명제를 받치는 말이에요. 필자가 직접 내리는 판단을 찾아요.' },
    { text: '낱말 하나', why: '낱말 하나가 겹친다고 맞는 선지가 아니에요. 주체 · 주장 · 범위를 다 맞대요.' },
  ],
}
const GIST_BUT = '판단 바로 앞에 결론을 닮은 경향 진단이 있으면, 정의 · 인용 · 사례 밖에서 두 번 확인되는 말만 남긴다.'

/** 26유형 — 키는 csat_items.type_id(교수 계약과 같다) */
export const TAKEAWAYS: Record<string, Takeaway> = {
  'R-PURPOSE': two('이미 일어난 일은 배경, 시키는 일이 목적.', '선지에서는 동사 하나, 목적어 하나.', '결론 연결어가 사정에도 붙어 있으면, 받는 사람에게 새로 일어날 일인지 묻는다.', {
    holes: ['시키는 일', '목적어'],
    decoys: [
      { text: '많이 나온 일', why: '많이 나온 일은 눈에 띄는 것이지, 받는 사람에게 새로 일어날 일이 아니에요.' },
      { text: '마지막 문단', why: '용건이 앞에 오고 세부가 뒤에 붙는 편지도 있어요. 자리가 아니라 하는 일을 봐요.' },
      { text: '글의 소재', why: '소재는 선지 여럿에 다 들어 있어요. 동사와 그 대상이 둘 다 맞아야 해요.' },
    ],
  }),
  'R-CLAIM': two('필자가 판단을 내리는 문장이 주장.', '선지는 그 판단의 방향까지 맞댄다.', '반박할 쪽의 말에도 should 가 쓰이면, 필자가 그 말에 동의하는지 묻는다.'),
  'R-GIST': two('필자가 거듭 돌아오는 말이 요지.', '선지는 주체 · 주장 · 범위, 셋 다 맞아야.', GIST_BUT, GIST_FILL),
  'R-TOPIC': two('필자가 거듭 돌아오는 말이 주제.', '선지는 대상 · 관점 · 범위를 다 맞댄다.', GIST_BUT),
  'R-TITLE': two('제목은 필자가 거듭 돌아오는 말을 줄인 것.', '비유 제목은 풀어서 주장과 맞댄다.', '제목이 의문형 · 비유면, 그 답이나 뜻이 글의 결론과 같은지 묻는다.'),
  'X-TITLE': two('제목은 필자가 거듭 돌아오는 말을 줄인 것.', '비유 제목은 풀어서 주장과 맞댄다.', '장문은 단락마다 화제가 바뀌어 보여도, 끝 단락의 결론과 맞대 본다.'),
  'R-MOOD': two('사건이 바뀌는 지점에서 감정이 바뀐다.', '앞뒤 감정 표현을 따로 모아 맞댄다.', '마지막 문장이 회상이나 남의 감정이면, 인물 자신의 반응 표현만 센다.'),
  'R-IMPLY': two('밑줄은 글의 핵심을 비유로 바꾼 말.', '비유를 걷어 낸 뜻과 같은 선지.', '밑줄 바로 뒤에 풀이가 없으면, 앞쪽이나 글 전체의 대조에서 찾는다.'),
  'R-BLANK': BLANK,
  'X-BLANK': BLANK,
  'R-BLANK2': BLANK2,
  'X-BLANK2': BLANK2,
  'R-GRAMMAR': two('밑줄 자리가 요구하는 형태를 먼저 정한다.', '뜻이 아니라 구조로 맞댄다.', '우리말로 옮겨 뜻이 통해 버리면, 밑줄을 지우고 그 절에 빈 자리가 있는지 센다.', {
    holes: ['요구하는 형태', '구조'],
    decoys: [
      { text: '들어갈 뜻', why: '뜻은 우리말로 옮기면 거의 다 통해요. 그 자리가 어떤 형태를 받는지가 먼저예요.' },
      { text: '가까운 명사', why: '가까운 명사가 아니라, 그 절의 주어 · 동사 · 목적어 자리가 찼는지가 형태를 정해요.' },
      { text: '해석', why: '해석이 자연스러워도 문장 구조는 틀릴 수 있어요. 자리를 세어 봐요.' },
    ],
  }),
  'R-VOCAB': VOCAB,
  'X-VOCAB': VOCAB,
  'R-REFER': REFER,
  'X-REFER': REFER,
  'R-ORDER': two('각 단락은 앞에 올 말을 요구한다.', '앞 단락 끝이 남긴 말을 받는 단락을 잇는다.', '표지가 없는 단락이면, 처음 소개되는 말과 이미 아는 말을 갈라 앞뒤를 정한다.'),
  'X-ORDER': two('이야기 단락은 사건이 일어난 차례로 선다.', '인물 · 때 · 장소 표지로 앞뒤를 잇는다.', '회상이 끼면, 이야기 속 시간과 단락 순서를 따로 적는다.'),
  'R-INSERT': two('주어진 문장은 앞을 받고, 뒤로 넘긴다.', '두 고리가 다 걸리는 자리 하나.', '지시어가 받을 대상이 앞에 둘 이상이면, 넣고 읽어 앞 → 주어진 문장 → 뒤가 이어지는지 본다.', {
    holes: ['앞을 받고', '두 고리'],
    decoys: [
      { text: '낱말이 겹치고', why: '낱말이 겹치는 건 단서가 아닐 때가 많아요. 지시어 · 연결어가 받는 말을 봐요.' },
      { text: '연결어 하나', why: '같은 표지가 여러 자리에 있으면 연결어 하나로는 못 정해요. 앞과 뒤가 다 걸려야 해요.' },
      { text: '바로 다음 문장', why: '뒤만 보면 걸려요. 앞에서 받는 말이 있는지도 같이 봐요.' },
    ],
  }),
  'R-IRRELEVANT': two('소재가 아니라 흐름으로 본다.', '빼도 앞뒤가 이어지면 그 문장.', '끼어든 문장이 화제 낱말을 그대로 쓰면, 빼고 앞뒤를 바로 이어 읽어 흐름이 남는지 본다.', {
    holes: ['흐름', '앞뒤가 이어지면'],
    decoys: [
      { text: '소재', why: '끼어든 문장도 같은 소재를 그대로 써요. 소재로는 못 가려요.' },
      { text: '문장 길이', why: '길이는 단서가 아니에요. 앞 문장이 넘긴 말을 받는지를 봐요.' },
      { text: '내용이 맞으면', why: '내용이 맞는 말이어도 흐름에서 벗어날 수 있어요. 빼고 앞뒤를 이어 읽어요.' },
    ],
  }),
  'R-SUMMARY': two('요약문 두 칸은 글의 결론을 줄인 것.', '칸마다 원문 말의 방향을 맞댄다.', '낱말이 원문과 같아도, 극성이나 한정이 바뀌었으면 맞지 않는다.'),
  'R-NOTICE': two('안내문은 대상 · 조건 · 숫자로 이뤄진다.', '선지 항목을 안내문 항목에 하나씩 맞댄다.', '숫자가 맞아도, 대상이나 조건이 바뀌었으면 어긋난 진술이다.'),
  'R-FACT': FACT,
  'X-FACT': FACT,
  'R-CHART': two('선지는 도표 값을 비교 · 순위로 말한다.', '범주와 단위를 확인하고 직접 계산한다.', '원본 도표를 확인할 수 없으면, 값을 정하지 않고 방법만 남긴다.'),
}

export function takeawayOf(typeId: string | null | undefined): Takeaway | null {
  return typeId ? (TAKEAWAYS[typeId] ?? null) : null
}

export type LinePart = { kind: 'text'; text: string } | { kind: 'hole'; text: string; n: number }

/**
 * 한 줄을 글자 · 빈칸 조각으로 나눈다. `holes` 중 비울 것만(`open` 순번) 빈칸이 되고 나머지는 글자로 남는다.
 * 빈칸 글자가 줄에 없으면 그 빈칸은 건너뛴다(빈 장면이 되지 않게 — 회귀가 자료 쪽을 막는다).
 */
export function lineParts(line: string, holes: readonly string[], open: readonly number[] = holes.map((_, i) => i)): LinePart[] {
  const spots = open
    .map((n) => ({ n, text: holes[n], at: holes[n] ? line.indexOf(holes[n]) : -1 }))
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at)
  const out: LinePart[] = []
  let i = 0
  for (const s of spots) {
    if (s.at < i) continue
    if (s.at > i) out.push({ kind: 'text', text: line.slice(i, s.at) })
    out.push({ kind: 'hole', text: s.text, n: s.n })
    i = s.at + s.text.length
  }
  if (i < line.length) out.push({ kind: 'text', text: line.slice(i) })
  return out
}

/** 「내 기준」 저장 태그의 씨앗 — 같은 유형이면 문항이 달라도 같은 줄로 모인다(출처 · 사례만 늘어난다) */
export function takeawayTagSeed(typeId: string, t: Takeaway): string {
  return `takeaway|${typeId}|${t.line}`
}

/** 묶음에서 저장한 기준인가 — 저장 글이 26유형 가져갈 한 줄과 같다(지시문 7 §5: 재확인에서 판단 뒤에만 보인다) */
export function isTakeawayLine(text: string): boolean {
  const t = text.trim()
  return Object.values(TAKEAWAYS).some((x) => x.line === t)
}

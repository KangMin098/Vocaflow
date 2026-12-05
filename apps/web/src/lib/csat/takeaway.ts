// apps/web/src/lib/csat/takeaway.ts
//
// **가져갈 한 줄**(지시문 6 §5) — 교수 계약(`teaching-contract.ts`) 옆의 유형별 정본. 26유형 키가 같다(회귀가 대조).
//   · `line`  — 유형의 한 줄(본질 · 방법). 문항마다 새로 짓지 않는다 — 같은 유형이면 어느 문항에서든 글자가 같다.
//              묶음이 있는 유형은 그 묶음 강의의 후렴과 글자까지 같다(회귀 `takeaway.test.ts`).
//   · `but`   — 「단,」 조건 한 줄. 조건 없는 요령을 한 줄로 삼지 않는다.
//   · `fill`  — 채우기 장면 재료(묶음이 있는 유형만): 비울 핵심 낱말 두 곳(`line` 안 글자 그대로) · 틀린 조각과 「왜 아닌지」 한 문장.
// 채우기는 숙달로 세지 않는다(기록 없음 · 분석 이벤트만). 정오 색 · 벌점 없음 — 틀린 조각은 되돌아온다.

export interface TakeawayDecoy {
  text: string
  /** 틀린 조각을 골랐을 때 강의 자막이 말하는 한 문장 */
  why: string
}

export interface TakeawayFill {
  /** 비울 두 곳 — `line` 안에 한 번씩만 나오는 글자 */
  holes: [string, string]
  decoys: TakeawayDecoy[]
}

export interface Takeaway {
  line: string
  but: string
  fill?: TakeawayFill
}

const GIST: Takeaway = {
  line: '기준 안에서 관계 누적, 과한 의역 금지.',
  but: '판단 바로 앞에 결론을 닮은 경향 진단이 있으면, 정의 · 인용 · 사례 밖에서 두 번 확인되는 진술만 남긴다.',
  fill: {
    holes: ['누적', '과한 의역'],
    decoys: [
      { text: '첫 문장', why: '첫 문장은 개념 소개일 때가 많아요. 자리로는 명제를 못 정해요.' },
      { text: '반복 낱말', why: '진 쪽 낱말이 더 자주 나올 수도 있어요. 낱말 수가 아니라 필자의 판단을 봐요.' },
      { text: '인용한 말', why: '인용 · 사례는 명제를 받치는 말이지, 필자 명제가 아니에요.' },
    ],
  },
}

const BLANK: Takeaway = {
  line: '관계가 기준이다. 기준 안에서 누적, 과한 의역 없이.',
  but: '부정이 두 번 겹치면, 빈칸 문장 전체를 우리말로 풀어 필자 명제와 같은 뜻인지 대 본다.',
  fill: {
    holes: ['관계', '누적'],
    decoys: [
      { text: '낱말 반복', why: '반복된 낱말은 양보한 쪽에서도 나와요. 방향은 빈칸 문장의 틀이 정해요.' },
      { text: '첫 문장', why: '첫 문장은 양보한 쪽일 수 있어요. 자리보다 관계를 봐요.' },
      { text: '그럴듯한 말', why: '그럴듯해 보이는 말은 지문에 없는 뜻을 들여오기 쉬워요.' },
    ],
  },
}

const BLANK2: Takeaway = {
  line: '두 칸을 따로 정하고, 둘 다 맞는 쌍만 남긴다.',
  but: '한 칸이 먼저 확정돼도 끝내지 않고, 다른 칸의 조건을 그 쌍에 대 본다.',
}

const VOCAB: Takeaway = {
  line: '낱말의 방향이 문맥의 방향과 맞는가.',
  but: '부정적인 낱말이 보여도, 앞뒤 인과 · 목적 방향과 어긋날 때만 답이다.',
}

const REFER: Takeaway = {
  line: '대명사는 행위의 주인을 따라간다.',
  but: '가장 가까운 명사가 행위 주체와 다르면, 거리보다 행위를 따라 잇는다.',
}

const ORDER: Takeaway = {
  line: '단락마다 앞에 무엇이 와야 하는지로 잇는다.',
  but: '연결어가 없으면, 관사 · 지시어가 받는 대상으로 앞 단락을 정한다.',
}

const FACT: Takeaway = {
  line: '선지를 성분으로 나눠 지문 진술과 하나씩 대조한다.',
  but: '낱말이 지문에 있어도, 주체나 시점이 바뀌었으면 어긋난 진술이다.',
}

/** 26유형 — 키는 csat_items.type_id(교수 계약과 같다) */
export const TAKEAWAYS: Record<string, Takeaway> = {
  'R-PURPOSE': {
    line: '끝난 일은 배경, 시키는 일이 기준.',
    but: '결론 연결어가 사정에도 붙어 있으면, 받는 사람에게 새로 일어날 일인지 묻는다.',
    fill: {
      holes: ['배경', '시키는 일'],
      decoys: [
        { text: '많이 나온 말', why: '많이 나온 말은 눈에 띄는 것이지, 받는 사람에게 새로 일어날 일이 아니에요.' },
        { text: '마지막 문단', why: '용건이 앞에 오고 세부가 뒤에 붙는 편지도 있어요. 자리가 아니라 하는 일을 봐요.' },
        { text: '연결어 뒤', why: '결론 연결어는 사정에도 붙어요. 연결어만으로는 정하지 못해요.' },
      ],
    },
  },
  'R-CLAIM': {
    line: '판단을 내리는 문장이 주장, 사례는 받침.',
    but: '반박할 쪽의 말에도 should 가 쓰이면, 필자가 그 말에 동의하는지 묻는다.',
  },
  'R-GIST': GIST,
  'R-TOPIC': GIST,
  'R-TITLE': GIST,
  'X-TITLE': GIST,
  'R-MOOD': {
    line: '전환점을 찾고, 앞뒤 감정 근거를 따로 모은다.',
    but: '마지막 문장이 회상이나 남의 감정이면, 인물 자신의 반응 표현만 센다.',
  },
  'R-IMPLY': {
    line: '밑줄 비유가 문맥에서 가리키는 것을 찾는다.',
    but: '밑줄 바로 뒤에 풀이가 없으면, 앞쪽이나 글 전체의 대조에서 찾는다.',
  },
  'R-BLANK': BLANK,
  'X-BLANK': BLANK,
  'R-BLANK2': BLANK2,
  'X-BLANK2': BLANK2,
  'R-GRAMMAR': {
    line: '과한 의역 금지. 빈자리, 그 기준 안에서 누적.',
    but: '콤마 뒤 관계사를 옮겨 뜻이 통해 버리면, 관계사를 지우고 뒤 절이 완전한지 센다.',
    fill: {
      holes: ['빈자리', '누적'],
      decoys: [
        { text: '뜻이 통함', why: '우리말로 옮겨 뜻이 통해도 구조는 틀릴 수 있어요. 뒤 절에서 빠진 자리를 봐요.' },
        { text: '가까운 명사', why: '가까운 명사가 아니라, 뒤 절의 주어 · 목적어 자리가 찼는지가 형태를 정해요.' },
        { text: '밑줄 낱말', why: '밑줄 낱말만 보면 절 구조를 놓쳐요. 그 낱말을 요구하는 자리를 봐요.' },
      ],
    },
  },
  'R-VOCAB': VOCAB,
  'X-VOCAB': VOCAB,
  'R-REFER': REFER,
  'X-REFER': REFER,
  'R-ORDER': ORDER,
  'X-ORDER': ORDER,
  'R-INSERT': {
    line: '앞뒤 관계를 함께. 그 기준 안에서 한 자리.',
    but: '지시어가 받을 대상이 앞에 둘 이상이면, 넣고 읽어 앞 → 주어진 문장 → 뒤로 뜻이 이어지는지 본다.',
    fill: {
      holes: ['앞뒤', '한 자리'],
      decoys: [
        { text: '바로 다음', why: '앞 문장이 자리를 정하는 경우도 있어요. 한쪽만 보면 걸려요.' },
        { text: '같은 낱말', why: '낱말이 겹치는 건 단서가 아닐 때가 많아요. 받는 말을 봐요.' },
        { text: '연결어 하나', why: '같은 표지가 여러 자리에 있으면 연결어 하나로는 못 정해요.' },
      ],
    },
  },
  'R-IRRELEVANT': {
    line: '낱말 말고 관계, 그 기준 안에서 누적.',
    but: '끼어든 문장이 화제 낱말을 그대로 쓰면, 빼고 앞뒤를 바로 이어 읽어 사슬이 남는지 본다.',
    fill: {
      holes: ['관계', '누적'],
      decoys: [
        { text: '다른 소재', why: '소재가 달라 보여도 사슬 안에 자리가 있으면 무관한 문장이 아니에요.' },
        { text: '화제 낱말', why: '끼어든 문장도 화제 낱말을 그대로 써요. 낱말로는 못 가려요.' },
        { text: '긴 문장', why: '길이는 단서가 아니에요. 앞뒤가 서로 받는 말을 봐요.' },
      ],
    },
  },
  'R-SUMMARY': {
    line: '요약 칸마다 원문 명제의 성분과 방향을 맞춘다.',
    but: '낱말이 원문과 같아도, 극성이나 한정이 바뀌었으면 맞지 않는다.',
  },
  'R-NOTICE': {
    line: '선지 항목을 안내문 항목에 하나씩 맞대 본다.',
    but: '숫자가 맞아도, 대상이나 조건이 바뀌었으면 어긋난 진술이다.',
  },
  'R-FACT': FACT,
  'X-FACT': FACT,
  'R-CHART': {
    line: '선지 조건을 도표의 범주 · 단위 · 값으로 계산해 대조한다.',
    but: '원본 도표를 확인할 수 없으면, 값을 정하지 않고 방법만 남긴다.',
  },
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

import type { LocalSampleActivity, LocalSampleVolume } from './local-sample'

export type Coverage = ReturnType<typeof editorialPlan>['coverage']
type Advice = { id: string; issue: string; action: string }

function compact(text: string) {
  return text.normalize('NFC').replace(/[\u200b\u2060\ufeff]/g, '').trim().replace(/\s+/g, ' ')
}

function tokens(text: string) {
  return new Set(text.toLowerCase().match(/[a-z]+(?:['-][a-z]+)*/g) ?? [])
}

// Restrict inference to a single explicit target in the question. Incidental
// words in a passage or explanation are not evidence of deliberate practice.
function target(activity: LocalSampleActivity, words: Set<string>) {
  if (activity.type === 'blank_word') {
    const answer = activity.answer.toLowerCase()
    return words.has(answer) ? answer : undefined
  }
  if (activity.type !== 'vocab_choice') return undefined
  const found = new Set<string>()
  for (const token of tokens(activity.stem)) {
    if (words.has(token)) found.add(token)
    else if (token.endsWith('s') && words.has(token.slice(0, -1))) found.add(token.slice(0, -1))
  }
  return found.size === 1 ? [...found][0] : undefined
}

export function editorialPlan(volume: LocalSampleVolume) {
  const coverage: { word: string; choice: string[]; recall: string[]; contexts: number; transfer: string | null }[] = []
  const advice: Advice[] = []
  const words = new Set([...(volume.new_words ?? []), ...(volume.review_words ?? [])]
    .map((word) => word.trim().toLowerCase()).filter((word) => /^[a-z]+$/.test(word)))
  const passages = new Map(volume.activities.map((a) => [a.id, a.passage]))
  const practice = new Map<string, LocalSampleActivity[]>()
  const explanations = new Map<string, string>()
  const distractors = new Map<string, string>()
  const firstId = volume.activities[0]?.id ?? 'volume'
  if (volume.series === 'vocab') {
    const declared = [...(volume.new_words ?? []), ...(volume.review_words ?? [])]
    if (!words.size || words.size !== declared.length) {
      advice.push({ id:firstId, issue:'학습 낱말 목록 누락·중복 또는 미지원 표기', action:'이 어휘 연습은 영문 단일 낱말을 지원합니다. 새 낱말과 복습 낱말을 중복 없이 지정하세요.' })
    }
    for (const word of words) practice.set(word, [])
  }
  for (const a of volume.activities) {
    const { id } = a
    const choices = a.choices.map(compact)
    if (new Set(choices).size < choices.length) {
      advice.push({ id, issue: '띄어쓰기만 다른 중복 선택지', action: '같은 뜻의 보기를 하나로 합치고 다른 오개념을 드러내는 보기로 바꾸세요.' })
    }
    const interpretation = compact(a.explanation.interpretation)
    const prior = explanations.get(interpretation)
    if (interpretation.length >= 20 && prior) {
      advice.push({ id, issue: prior + '과 해석 문구가 동일함', action: '이번 지문의 단서를 직접 짚고 가장 헷갈리는 오답이 왜 맞지 않는지 설명하세요.' })
    } else explanations.set(interpretation, id)

    if (volume.series !== 'vocab') continue
    const word = target(a, words)
    if (!word) {
      if (a.type === 'vocab_choice' || a.type === 'blank_word') advice.push({
        id, issue:'학습 낱말 연결 불명확', action:'선택 발문에는 목록의 표제어 하나만 명시하고, 빈칸 정답은 목록의 낱말과 맞추세요.',
      })
      continue
    }
    const group = practice.get(word) ?? []
    group.push(a)
    practice.set(word, group)
    if (a.type === 'vocab_choice' && choices.length === 5 && /^[1-5]$/.test(a.answer)) {
      const wrong = choices.filter((_, index) => index + 1 !== Number(a.answer))
      const key = JSON.stringify([word, wrong.sort()])
      const first = distractors.get(key)
      if (first) advice.push({ id, issue: word + ' 오답 4개가 ' + first + '과 동일함', action: '순서만 바꾸면 이전 보기를 기억해 풀 수 있어요. 새 문맥에 어울릴 법한 혼동어를 넣고 해설도 맞추세요.' })
      else distractors.set(key, id)
    }
  }

  for (const [word, group] of practice) {
    const id = group[0]?.id ?? firstId
    const choice: string[] = []
    const recall: string[] = []
    const seenChoices = new Set<string>()
    let transfer: string | null = null
    const contexts = new Set<string>()
    for (const a of group) {
      const text = a.passage ?? passages.get(a.passage_ref ?? '')
      const sentence = text?.split(/[.!?\n]+/).find((s) => {
        const forms = tokens(s)
        return forms.has(word) || forms.has(word + 's')
      })
      const context = sentence ? [...sentence.toLowerCase().matchAll(/[a-z0-9]+/g)].map(m=>m[0]).join(' ') : ''
      if (context) contexts.add(context)
      if (a.type === 'vocab_choice') {
        choice.push(a.id)
        if (context) seenChoices.add(context)
        else advice.push({id:a.id, issue:word+' 선택 문장에 표제어가 없음', action:'원문 속 표제어와 발문을 일치시키세요.'})
      } else {
        recall.push(a.id)
        if (context && seenChoices.size && !seenChoices.has(context)) transfer ??= a.id
      }
    }
    coverage.push({word, choice, recall, contexts:contexts.size, transfer})
    if (!choice.length) advice.push({ id, issue:word+' 선택 연습 없음', action:'이 낱말이 쓰인 문장에서 뜻을 판단하는 선택 활동을 인출보다 먼저 배치하세요.' })
    if (contexts.size === 1) {
      advice.push({ id, issue: word + '의 연습 문맥이 한 가지임', action: '다른 장소나 인물이 등장하는 새 문장에서도 같은 낱말을 고르거나 떠올리게 하세요.' })
    }
    const recognition = group.findIndex((a) => a.type === 'vocab_choice')
    if (recognition >= 0 && !group.slice(recognition + 1).some((a) => a.type === 'blank_word')) {
      advice.push({ id: group[recognition]!.id, issue: word + ' 선택 뒤 인출 활동 없음', action: '이 권에서 인출까지 연습하려면 뒤 단원에 보기 없이 낱말을 떠올리는 빈칸을 넣으세요.' })
    } else if (recognition >= 0 && contexts.size > 1 && !transfer) {
      advice.push({id, issue:word+' 새 문맥 인출 없음', action:'선택 활동에서 본 문장과 다른 상황에서 이 낱말을 직접 쓰게 하세요.'})
    }
  }
  return { coverage, advice }
}

export function qualityPreflight(volume: LocalSampleVolume): Advice[] {
  return editorialPlan(volume).advice
}

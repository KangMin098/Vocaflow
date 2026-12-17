import type { LocalSampleVolume } from './local-sample'

type Finding = { id: string; code: string; detail: string }

function tokensForRecall(s:string):string[] { return s.toLowerCase().match(/[a-z]+/g) ?? [] }

function visible(s: string): string {
  return s.normalize('NFC').replace(/[\u200b\u2060\ufeff]/g, '').trim().replace(/\s+/g, ' ')
}

// Use alongside validateLocalSample. These are editorial holds, not a semantic
// grader. Keep details suitable for reviewers and out of learner responses.
export function contentCheck(v: LocalSampleVolume): Finding[] {
  const findings: Finding[] = []
  const passages = new Map(v.activities.map((a) => [a.id, a.passage]))
  const seen = new Map<string, { id: string; key: string }>()
  for (const a of v.activities) {
    const { id, answer } = a
    const add = (code: string, detail: string) => { findings.push({ id, code, detail }) }
    const source = a.passage ?? passages.get(a.passage_ref ?? '') ?? ''
    const choices = a.choices.map(visible)
    const key = a.type === 'blank_word' ? answer : choices[Number(answer) - 1]
    const interpretation = visible(a.explanation.interpretation)
    const observation = visible(a.explanation.observation)
    const stem = visible(a.stem)

    if (!stem || !visible(a.title) || !visible(source)) add('empty_prompt', '학생에게 보이는 제목·발문·본문이 비어 있습니다.')
    if (!observation || !interpretation || observation === interpretation) {
      add('explanation_gap', '원문에서 확인할 내용과 그 내용이 답을 뒷받침하는 이유를 구분하세요.')
    }
    if (!a.evidence_quotes.length || a.evidence_quotes.some((q) => !source.includes(q) || !/[a-zA-Z0-9가-힣]/.test(q))) {
      add('quote_mismatch', '근거 인용이 없거나 원문에 없는 문구 또는 기호만 들어 있습니다.')
    }
    if (new Set(a.evidence_quotes.map(visible)).size !== a.evidence_quotes.length) {
      add('duplicate_quote', '같은 근거를 여러 번 인용했습니다. 서로 다른 근거인지 확인하세요.')
    }

    const signature = JSON.stringify([a.type, visible(source), stem, choices.slice().sort()])
    if (key) {
      const earlier = seen.get(signature)
      if (earlier) {
        if (earlier.key !== key) add('conflicting_keys', earlier.id + '와 같은 문제인데 정답 내용이 다릅니다.')
        else add('repeated_question', earlier.id + '와 본문·발문·보기 구성이 같습니다. 의도한 반복인지 확인하세요.')
      } else seen.set(signature, { id, key })
    }

    if (a.type === 'blank_word') {
      if (!/^[a-z]+$/i.test(answer)) {
        add('invalid_recall_word', '한 낱말을 요구하는 빈칸의 정답 표기를 확인하세요.')
        continue
      }
      const word = answer.toLowerCase()
      const standalone = (s: string) => tokensForRecall(s).includes(word)
      if (standalone(stem) || standalone(visible(a.title))) add('recall_leak', '제목이나 발문에 인출할 낱말 전체가 보입니다.')
      if (!standalone(visible(source))) add('recall_missing', '본문에서 빈칸으로 가릴 낱말을 찾을 수 없습니다.')
      const initial = stem.match(/첫\s*글자(?:는|가)?\s*['‘“]?([a-z])\b/i)?.[1] ?? stem.match(/\b([a-z])(?:으)?로 시작/i)?.[1]
      const count = stem.match(/(\d+)\s*글자/)?.[1]
      if ((initial && initial.toLowerCase() !== word[0]) || (count && Number(count) !== word.length) || (stem.includes('소문자로') && answer !== word)) {
        add('recall_hint_mismatch', '첫 글자·글자 수·대소문자 조건이 정답 표기와 맞지 않습니다.')
      }
      const explained = interpretation.match(/(?:정답|원문 낱말|학습 낱말)(?:은|는)\s*['‘“]?([a-z]+)\b/i)?.[1]
      if (explained && explained.toLowerCase() !== word) add('recall_key_mismatch', '해설이 제시한 낱말과 채점 낱말이 다릅니다.')
      continue
    }

    if (!key || choices.some((c) => !c)) add('missing_option', '정답 번호에 대응하는 보기 또는 다른 보기의 내용이 비어 있습니다.')
    if (new Set(choices).size !== choices.length) add('duplicate_option', '공백과 보이지 않는 문자를 정리하면 같은 보기가 있습니다.')
    if (/(?:정답(?:은|이|\s*[:：])\s*[1-5]\s*번|answer\s*[:：]\s*[1-5]\b)/i.test(stem + ' ' + a.title)) {
      add('key_leak', '발문이나 제목에 정답 번호가 표시되어 있습니다.')
    }
    const explicit = interpretation.match(/정답(?:은|이|\s*[:：])\s*(\d+)\s*번/)?.[1]
    const quoted = interpretation.match(/정답(?:은|이|\s*[:：])\s*['"‘“]([^'"’”]+)['"’”]/)?.[1]
    if ((explicit && explicit !== answer) || (quoted && choices.includes(quoted) && quoted !== key)) {
      add('choice_key_mismatch', '해설이 정답으로 지정한 보기와 채점 기준이 다릅니다.')
    } else if (!explicit && !quoted) {
      const lead = interpretation.match(/^([1-5])번/)?.[1]
      if (lead && lead !== answer && !interpretation.includes(answer + '번') && key && !interpretation.includes(key)) {
        add('choice_key_review', '해설은 다른 보기로 시작하며 채점 답을 직접 언급하지 않습니다. 번호 변경 여부를 확인하세요.')
      }
    }
    // The pilot labels every wrong answer in square brackets. Apply this
    // convention only to a complete set of four labels, not arbitrary prose.
    if (a.type === 'vocab_choice' && quoted && choices.length === 5) {
      const labels = Array.from(interpretation.matchAll(/\[([^\]]+)\]/g), (m) => visible(m[1]!))
      if (labels.length === 4 && choices.some((c, i) => i + 1 !== Number(answer) && !labels.includes(c))) {
        add('distractor_mismatch', '해설에서 비교한 오답 목록과 실제 오답 보기가 다릅니다.')
      }
    }
  }
  return findings
}

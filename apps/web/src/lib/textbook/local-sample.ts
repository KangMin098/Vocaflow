// apps/web/src/lib/textbook/local-sample.ts
// Private sample renderer. This does not register a new product type or learning runner.
import { BRAND_CATALOG } from '@vocaflow/library-pipeline/textbook-brand-catalog'
import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'

import { escapeHtml } from '@/lib/csat/map/v62/factory-bridge/local-production'

export interface LocalSampleActivity {
  id: string; type: string; title: string; passage?: string; passage_ref?: string; stem: string
  choices: string[]; answer: string; evidence_quotes: string[]
  explanation: { observation: string; interpretation: string }
}
export interface LocalSampleVolume {
  id: string; series: string; step: number; origin: string; goal: string; role?: string; task?: string
  review_words?: string[]; new_words?: string[]; activities: LocalSampleActivity[]
}

/** Closed import shape. Imported authorship/rights statements never confer approval. */
export function parseLocalSample(value: unknown): LocalSampleVolume {
  const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
  const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= 30000
  const texts = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 100 && v.every(text)
  const shape = (v: Record<string, unknown>, allowed: string[], required: string[]) => Object.keys(v).every((k) => allowed.includes(k)) && required.every((k) => k in v)
  if (!obj(value) || !shape(value, ['id', 'series', 'step', 'origin', 'goal', 'role', 'task', 'review_words', 'new_words', 'activities'], ['id', 'series', 'step', 'origin', 'goal', 'activities']) ||
    !['id', 'series', 'origin', 'goal'].every((k) => text(value[k])) || !Number.isInteger(value.step) ||
    !['role', 'task'].every((k) => value[k] === undefined || text(value[k])) ||
    !['review_words', 'new_words'].every((k) => value[k] === undefined || texts(value[k])) ||
    !Array.isArray(value.activities) || value.activities.length < 1 || value.activities.length > 120) throw new Error('sample_shape')
  for (const a of value.activities) {
    if (!obj(a) || !shape(a, ['id', 'type', 'title', 'passage', 'passage_ref', 'stem', 'choices', 'answer', 'evidence_quotes', 'explanation'], ['id', 'type', 'title', 'stem', 'choices', 'answer', 'evidence_quotes', 'explanation']) ||
      !['id', 'type', 'title', 'stem', 'answer'].every((k) => text(a[k])) || !['passage', 'passage_ref'].every((k) => a[k] === undefined || text(a[k])) ||
      !texts(a.choices) || !texts(a.evidence_quotes) || !obj(a.explanation) || !shape(a.explanation, ['observation', 'interpretation'], ['observation', 'interpretation']) ||
      !text(a.explanation.observation) || !text(a.explanation.interpretation)) throw new Error('sample_activity_shape')
  }
  const volume = value as unknown as LocalSampleVolume
  const errors = validateLocalSample(volume)
  if (errors.length) throw new Error(errors.join(','))
  return volume
}
export const SAMPLE_TYPE_SUPPORT = {
  main_point: { print: true, local_selection: true, app_supply: false },
  title: { print: true, local_selection: true, app_supply: false },
  topic: { print: true, local_selection: true, app_supply: false },
  vocab_choice: { print: true, local_selection: true, app_supply: false },
  blank_word: { print: true, local_selection: true, app_supply: false },
  grammar_choice: { print: true, local_selection: true, app_supply: false },
} as const

export function samplePassage(volume: LocalSampleVolume, activity: LocalSampleActivity): string {
  if (activity.passage) return activity.passage
  const ref = volume.activities.find((a) => a.id === activity.passage_ref && !!a.passage)
  if (!ref?.passage) throw new Error(`sample_missing_passage:${activity.id}`)
  return ref.passage
}

/** Word recall must not repeat the answer sentence in the student projection. */
export function studentSamplePassage(volume: LocalSampleVolume, activity: LocalSampleActivity): string {
  const passage = samplePassage(volume, activity)
  if (activity.type !== 'blank_word') return passage
  const word = activity.answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return passage.replace(new RegExp(`\\b${word}\\b`, 'gi'), '___')
}

export function validateLocalSample(volume: LocalSampleVolume): string[] {
  const errors: string[] = []
  const series = SERIES_CATALOG.find((s) => s.id === volume.series && s.intent === 'active')
  const rung = series?.rungs.find((r) => r.step === volume.step)
  if (!series || !rung || !BRAND_CATALOG.some((b) => b.id === series.brandId)) errors.push('inactive_or_missing_catalog_link')
  if (volume.role && volume.role !== 'guided_practice') errors.push('unsupported_sample_role')
  if (!volume.activities.length) errors.push('empty_volume')
  const ids = new Set<string>()
  for (const a of volume.activities) {
    if (!/^[a-z0-9-]+$/.test(a.id) || ids.has(a.id)) errors.push(`invalid_or_duplicate_id:${a.id}`)
    ids.add(a.id)
    if (!Object.prototype.hasOwnProperty.call(SAMPLE_TYPE_SUPPORT, a.type)) errors.push(`unsupported_sample_type:${a.id}`)
    if (rung && !rung.types.includes(a.type as never)) errors.push(`type_outside_rung:${a.id}`)
    let passage = ''
    try { passage = samplePassage(volume, a) } catch { errors.push(`missing_passage:${a.id}`) }
    if (!a.evidence_quotes.length || a.evidence_quotes.some((q) => q.length < 8 || !passage.includes(q))) errors.push(`invalid_evidence:${a.id}`)
    if (a.explanation.observation.length < 20 || a.explanation.interpretation.length < 20) errors.push(`incomplete_explanation:${a.id}`)
    if (a.type === 'blank_word') {
      if (a.choices.length || !a.stem.includes('___') || !passage.split(/[^A-Za-z]+/).includes(a.answer)) errors.push(`invalid_word_recall:${a.id}`)
    } else if (a.choices.length !== 5 || new Set(a.choices).size !== 5 || !/^[1-5]$/.test(a.answer)) errors.push(`invalid_choices:${a.id}`)
    // Type-specific structure contract for these two syntax prototypes, not a general grammar oracle.
    if (a.type === 'grammar_choice' && (!/\bwas \w+ed\b/.test(passage) || !/^(Active:|Full:)/.test(passage))) errors.push(`missing_syntax_contrast:${a.id}`)
  }
  return errors
}

const esc = escapeHtml
export function sampleIntroduction(volume: Pick<LocalSampleVolume, 'series' | 'step' | 'activities' | 'new_words'>) {
  const series = SERIES_CATALOG.find((s) => s.id === volume.series)
  const regular = volume.series === 'vocab' && volume.step === 3 && volume.activities.length === 60
  const wordCount = new Set(volume.new_words ?? []).size
  return { title: regular ? 'everyEn Vocab Basic · 문맥 어휘 연습' : `${series?.brand ?? 'everyEn'} · 비공개 시제품`,
    purpose: regular ? `등록한 학습 낱말 ${wordCount}개를 문맥에서 구별하고 조건에 맞게 인출하는 안내 연습입니다.` : '문장의 뜻과 근거를 비교하며 연습합니다.',
    format: regular ? `${volume.activities.length / 6}단원 × 6활동의 정규 기본 편집 형식. 중등 전체 어휘 교육과정은 포함하지 않는 주제 한정 시범 권입니다.` : '정규 권 분량 미달 샘플',
    use: '문장을 읽고 근거를 선택한 뒤 답을 제출하세요. 해설의 관찰과 내 근거를 비교하고, 다음 문맥에서 다시 판단하세요. 혼자 막히면 교사용 해설과 함께 진행하세요.',
    value: '문맥과 근거를 직접 비교하는 안내 연습입니다. 학습 효과와 시중 대비 우위는 미검증입니다.',
    progression: (series?.rungs ?? []).map((r) => `${r.step}단계 · ${r.vLevels.map((v) => `V${v}`).join('/')}${r.step === volume.step ? ' (현재)' : ' (카탈로그 단계·이 시범 권에 미포함)'}`),
    limit: '비공개 인쇄·관리자 연습용입니다. 음원·독립 성취평가·학습자 공급·숙달 기록을 제공하지 않습니다. 다음 권 이동 기준과 실제 사용 시간은 미측정입니다.' }
}
export function renderLocalSample(volume: LocalSampleVolume, audience: 'student' | 'teacher') {
  const errors = validateLocalSample(volume)
  if (errors.length) throw new Error(errors.join(','))
  const series = SERIES_CATALOG.find((s) => s.id === volume.series)!
  const rung = series.rungs.find((r) => r.step === volume.step)!
  const teacher = audience === 'teacher'
  const intro = sampleIntroduction(volume)
  const activities = volume.activities.map((a, i) => {
    const id = teacher ? a.id : `activity-${i + 1}`
    const passage = teacher ? samplePassage(volume, a) : studentSamplePassage(volume, a)
    // No answer/evidence key in student HTML. Learners select sentences to compare their own evidence.
    const sentences = passage.match(/[^.!?\n]+[.!?]?/g) ?? [passage]
    const reading = teacher ? `<p class="source">${esc(passage)}</p>` : `<fieldset><legend>주장의 근거가 되는 문장을 선택하세요</legend>${sentences.map((s, n) => `<label class="sentence"><input type="checkbox" name="evidence-${esc(id)}" value="${n + 1}"><span>${esc(s)}</span></label>`).join('')}</fieldset>`
    const choices = a.choices.length ? `<fieldset><legend>${esc(a.stem)}</legend>${a.choices.map((c, n) => `<label class="choice"><input type="radio" name="${esc(id)}" value="${n + 1}"><span>${n + 1}. ${esc(c)}</span></label>`).join('')}</fieldset>` : `<label>${esc(a.stem)}<input class="written" type="text" autocomplete="off" aria-label="${esc(a.title)} 답안"></label>`
    const solution = teacher ? `<h3>정답 ${esc(a.answer)}</h3>${a.evidence_quotes.map((q) => `<blockquote>${esc(q)}</blockquote>`).join('')}<p>관찰: ${esc(a.explanation.observation)}</p><p>해석: ${esc(a.explanation.interpretation)}</p>` : ''
    return `<section data-activity="${esc(id)}"><h2>${i + 1}. ${esc(a.title)}</h2>${reading}${choices}${solution}</section>`
  }).join('\n')
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${esc(teacher ? volume.id : "학생용")} ${audience}</title><style>body{max-width:48rem;margin:2rem auto;padding:1rem;font:17px/1.7 Georgia,serif;word-break:keep-all;color:#222;background:#fff}.source{white-space:pre-line}section{margin:2rem 0;border-top:1px solid #999;padding-top:1rem}label{display:flex;align-items:center;gap:.7rem;min-height:44px;padding:.3rem}input{flex-shrink:0}input:focus-visible{outline:3px solid #2563eb;outline-offset:3px}.sentence:has(input:checked){background:#fff1b8}.choice:has(input:checked){outline:2px solid #444}.written{min-height:44px;font:inherit;max-width:100%}fieldset{border:1px solid #aaa;min-width:0}blockquote{border-left:3px solid #777;margin:1rem;padding-left:1rem}@media print{body{max-width:none;margin:0;padding:0}section{break-inside:avoid;page-break-inside:avoid}h1,h2,h3{break-after:avoid}label{min-height:0}input{appearance:none;border:1px solid #666;width:1em;height:1em}.written{width:12rem;height:2rem}@page{size:A4;margin:18mm}}</style></head><body><p>로컬 비공개 시제품 · 직접 작성한 합성 원문 · ${teacher ? '교사용 정답·근거' : '학생용 선택·근거 추적'} · 발행/공급/숙달 기록 없음</p><h1>${esc(intro.title)}</h1><p>${esc(intro.purpose)}</p><p>${esc(intro.format)}</p><details><summary>교재 · 시리즈 안내</summary><p>${esc(intro.use)}</p><p>${esc(intro.value)}</p><ol>${intro.progression.map((r) => `<li>${esc(r)}</li>`).join('')}</ol><p>${esc(intro.limit)}</p></details><p>권 순번 ${volume.step} · 수준 ${esc(rung.vLevels.map((v) => `V${v}`).join('/'))}</p><p>${esc(teacher ? volume.goal : "문장의 뜻과 근거를 비교하며 연습하세요.")}</p><p>선지와 근거를 각각 선택한 뒤 교사용 자료와 비교하세요. 자동 채점·학습자 공급은 지원하지 않습니다.</p>${activities}</body></html>\n`
}

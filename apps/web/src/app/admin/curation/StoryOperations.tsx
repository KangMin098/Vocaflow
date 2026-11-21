// apps/web/src/app/admin/curation/StoryOperations.tsx
'use client'

import { useEffect, useId, useState } from 'react'
import type { StoryBundle, StorySlotRow } from '@/lib/library/story/types'
import { readStoryBundle } from '@/lib/library/story/admin-reader'
import { registerStoryCandidateAction, submitStoryReviewAction } from './story-actions'
import { arrangeStorySeriesAction, measureStoryVersionAction } from './redesign-actions'
import { productionState, productionSummary, record, READER_CHECK_LABELS, validSeries, type StorySeries } from './story-operations'

const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bdf)]'
const button = `min-h-11 rounded-[var(--r-md)] border border-[var(--bd)] px-3 text-sm font-semibold disabled:opacity-50 ${focus}`
const field = `min-h-11 rounded-[var(--r-md)] border border-[var(--bd-input)] bg-[var(--bg)] px-3 text-sm ${focus}`
const hint = 'text-[13px] text-[var(--t2)] break-keep'

async function readOperations(kind: string, version?: string): Promise<unknown> {
  const params = new URLSearchParams({ kind })
  if (version) params.set('version', version)
  const response = await fetch(`/api/admin/library/story/operations?${params}`, { cache: 'no-store', credentials: 'same-origin' })
  const result = record(await response.json())
  if (!response.ok || result.ok !== true) throw new Error('자료를 불러오지 못했습니다. 다시 시도해 주세요.')
  return result.data
}

export function StoryProductionBoard({ slots, onSelect }: { slots: StorySlotRow[]; onSelect: (id: string) => void }) {
  const [current, setCurrent] = useState<Record<string, StoryBundle | null>>({})
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const latest: Record<string, StoryBundle | null> = {}
      for (const slot of slots) {
        if (!slot.latest_version_id) continue
        const result = await readStoryBundle(slot.latest_version_id)
        if (cancelled) return
        latest[slot.slot_id] = result.ok ? result.data : null
      }
      if (!cancelled) setCurrent(latest)
    }
    void load()
    return () => { cancelled = true }
  }, [slots])
  const summary = productionSummary(slots)
  const works = [...new Set(slots.map(slot => slot.work_key))]
  const editions = [...new Set(slots.map(slot => slot.edition_key))].sort((a, b) => a.startsWith('easy') ? -1 : b.startsWith('easy') ? 1 : a.localeCompare(b))
  if (!slots.length) return null
  return <section aria-label="작품별 제작 현황" className="flex flex-col gap-3 break-keep">
    <h3 className="text-sm font-semibold">제작 현황 · 작품 {summary.works} · 자리 {summary.slots} · 본문 제출 {summary.submitted} · 발행 {summary.live}</h3>
    <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-sm">
      <caption className={`pb-2 text-left ${hint}`}>검수 수는 자리의 누적 기록입니다. 보류 사유와 현재 판의 자격은 칸을 열어 확인합니다.</caption>
      <thead><tr><th scope="col" className="p-2">작품</th>{editions.map(key => <th scope="col" className="p-2" key={key}>{key}</th>)}</tr></thead>
      <tbody>{works.map(work => <tr key={work} className="border-t border-[var(--bd)]"><th scope="row" className="p-2 font-medium">{work}</th>{editions.map(key => {
        const matches = slots.filter(slot => slot.work_key === work && slot.edition_key === key)
        return <td key={key} className="p-2">{matches.length ? matches.map(slot => {
          const bundle = current[slot.slot_id]
          const blocked = bundle?.reviews.filter(review => !review.qualifies) ?? []
          const reasons = blocked.flatMap(review => Array.isArray(review.review.issues) ? review.review.issues.map(record).filter(issue => issue.status === 'open').map(issue => typeof issue.summary === 'string' ? issue.summary : '') : []).filter(Boolean)
          const state = !slot.live_release_key && blocked.length ? `보류 · ${blocked.map(review => review.verdict).join(', ')}` : productionState(slot)
          return <div key={slot.slot_id} className="flex flex-col gap-1"><button type="button" className={button} onClick={() => onSelect(slot.slot_id)}>{state}</button>{reasons.length > 0 && <p className={hint}>{reasons.join(' · ')}</p>}{current[slot.slot_id] === null && <p className={hint}>현재 판 검수 조회 실패 · 상세에서 재시도</p>}</div>
        }) : '—'}</td>
      })}</tr>)}</tbody>
    </table></div>
  </section>
}

export function StoryReaderReview({ bundle }: { bundle: StoryBundle }) {
  const reviews = bundle.reviews
  return <section aria-label="독자 관점 검수" className="flex flex-col gap-2 border-t border-[var(--bd)] pt-3 break-keep">
    <h4 className="text-sm font-semibold">독자 관점 검수</h4>
    {!reviews.length && <p className={hint}>독립 검수 대기 중입니다. 제작 세션은 자기 판본을 승인하지 않습니다.</p>}
    {reviews.map(review => {
      const raw = review.review
      const checks = Array.isArray(raw.checks) ? raw.checks.map(record).filter(check => typeof check.check === 'string' && check.check in READER_CHECK_LABELS) : []
      const issues = Array.isArray(raw.issues) ? raw.issues.map(record) : []
      return <div key={review.id} className="flex flex-col gap-2">
        <p className={hint}>{checks.length ? '독자 관점 항목' : '기존 검수 형식 · 새 독자 관점 항목 없음'}</p>
        <dl className="grid gap-2">{checks.map((check, index) => <div key={index}><dt className="text-sm font-medium">{READER_CHECK_LABELS[String(check.check)]} · {String(check.verdict)}</dt><dd className={hint}>{typeof check.note === 'string' ? check.note : ''}</dd></div>)}</dl>
        {issues.map((issue, index) => <p key={index} className={hint}>{String(issue.status)} · {String(issue.severity)} · {Array.isArray(issue.unit_ids) && issue.unit_ids.length ? `회차 ${issue.unit_ids.join(', ')}` : '판본 전체'}: {typeof issue.summary === 'string' ? issue.summary : ''}</p>)}
        {Array.isArray(raw.recommendations) && <ul className={hint}>{raw.recommendations.map((note, index) => <li key={index}>{String(note)}</li>)}</ul>}
      </div>
    })}
  </section>
}

function percent(value: unknown) { return typeof value === 'number' ? `${(value * 100).toFixed(1)}%` : '계산 불가' }

export function StoryMeasurementView({ report }: { report: Record<string, unknown> }) {
  const coverage = record(report.coverage)
  const target = record(report.target_range)
  const hasRange = typeof target.v_level_min === 'number' && typeof target.v_level_max === 'number'
  const bandLabel = hasRange ? `V${target.v_level_min}–${target.v_level_max} 구간 일치` : '목표 구간 일치'
  const groups = [
    { name: '고유명사 포함', data: record(coverage.including_proper_nouns) },
    { name: '고유명사 제외', data: record(coverage.excluding_proper_nouns) },
  ]
  const hasCeiling = hasRange && groups.some(group => typeof group.data.at_or_below_max_ratio === 'number')
  const units = Array.isArray(report.units) ? report.units.map(record) : []
  const outside = Array.isArray(report.outside_range) ? report.outside_range.map(record) : []
  const semantics = record(report.metrics)
  const hardOnly = semantics.outside_range === 'above_max_only'
  const harder = hasRange ? outside.filter(word => typeof word.v_level === 'number' && word.v_level > Number(target.v_level_max)) : []
  const unknown = Array.isArray(report.unknown) ? report.unknown.map(record) : []
  return <div className="flex flex-col gap-3 break-keep">
    <p className={hint}>사전 계측은 검수 자료입니다. 편집 목표나 합격 판정이 아닙니다.</p>
    {hasCeiling && <dl className="flex flex-wrap gap-4 text-sm" aria-label="목표 상한 이하 비율">{groups.map(group => <div key={group.name}><dt>목표 상한 V{String(target.v_level_max)} 이하 · {group.name}</dt><dd>{percent(group.data.at_or_below_max_ratio)}</dd></div>)}</dl>}
    <details open><summary className={`min-h-11 cursor-pointer py-3 text-sm font-medium ${focus}`}>목표 상한보다 어려운 낱말 · {harder.length}종</summary><ul className="grid gap-1 text-sm">{harder.map((word, index) => <li key={index}>{String(word.word)} · {String(word.frequency)}회 · V{String(word.v_level)}{word.proper_noun === true ? ' · 고유명사' : ''}</li>)}</ul></details>
    <dl className={`flex flex-wrap gap-4 ${hasCeiling ? hint : 'text-sm'}`} aria-label="목표 구간 일치 비율">{groups.map(group => <div key={group.name}><dt>{bandLabel} · {group.name}</dt><dd>{percent(group.data.within_range_ratio)}</dd></div>)}</dl>
    <p className={hint}>구간 일치는 목표 최솟값부터 최댓값까지의 낱말만 세는 보조 지표입니다. 낮은 구간 일치율이 읽기 어려움을 뜻하지 않습니다.{!hardOnly && ' 이전 보고의 구간 밖 목록에는 기초 어휘도 포함돼 위 목록에서는 상한 초과 낱말만 골랐습니다.'}{!hasCeiling && ' 이 보고에는 상한 이하 비율이 없습니다. 사전으로 다시 계측하면 확인할 수 있습니다.'}</p>
    {groups.some(group => typeof group.data.below_range === 'number' && typeof group.data.above_range === 'number') && <dl className={`flex flex-wrap gap-4 ${hint}`} aria-label="목표 수준별 낱말 빈도">{groups.filter(group => typeof group.data.below_range === 'number' && typeof group.data.above_range === 'number').map(group => <div key={group.name}><dt>{group.name}</dt><dd>기초 어휘 {String(group.data.below_range)}회 · 상한 초과 {String(group.data.above_range)}회</dd></div>)}</dl>}
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="text-left">회차별 길이</caption><thead><tr><th scope="col">회차</th><th scope="col">단어</th><th scope="col">문장</th><th scope="col">평균 문장 길이</th></tr></thead><tbody>{units.map((unit, index) => <tr key={index} className="border-t border-[var(--bd)]"><th scope="row" className="py-2 font-normal">{String(unit.order)} · {typeof unit.title === 'string' ? unit.title : String(unit.unit_id)}</th><td>{String(unit.words)}</td><td>{String(unit.sentences)}</td><td>{typeof unit.mean_sentence_words === 'number' ? unit.mean_sentence_words.toFixed(1) : '—'}</td></tr>)}</tbody></table></div>
    <details><summary className={`min-h-11 cursor-pointer py-3 text-sm font-medium ${focus}`}>사전 미등재 · {unknown.length}종</summary><ul className="grid gap-1 text-sm">{unknown.map((word, index) => <li key={index}>{String(word.word)} · {String(word.frequency)}회{word.proper_noun === true ? ' · 고유명사' : ''}</li>)}</ul></details>
    {Array.isArray(report.limitations) && <ul className={hint}>{report.limitations.map((item, index) => <li key={index}>{String(item)}</li>)}</ul>}
  </div>
}

export function StoryMeasurementPanel({ versionId }: { versionId: string }) {
  const [report, setReport] = useState<Record<string, unknown> | null>(null)
  const [status, setStatus] = useState('계측 자료를 불러오는 중입니다…')
  const [busy, setBusy] = useState(false)
  const load = async () => {
    setBusy(true)
    try { const data = await readOperations('measurement', versionId); setReport(data === null ? null : record(data)); setStatus(data === null ? '저장된 계측 보고가 없습니다.' : '') }
    catch { setStatus('계측 자료를 불러오지 못했습니다. 다시 시도해 주세요.') }
    finally { setBusy(false) }
  }
  useEffect(() => { let cancelled = false; setReport(null); setStatus('계측 자료를 불러오는 중입니다…'); readOperations('measurement', versionId).then(data => { if (!cancelled) { setReport(data === null ? null : record(data)); setStatus(data === null ? '저장된 계측 보고가 없습니다.' : '') } }).catch(() => { if (!cancelled) setStatus('계측 자료를 불러오지 못했습니다. 다시 시도해 주세요.') }); return () => { cancelled = true } }, [versionId])
  return <section aria-label="수준 계측" className="flex flex-col gap-3 border-t border-[var(--bd)] pt-3"><h4 className="text-sm font-semibold">수준 계측</h4>{report && <StoryMeasurementView report={report} />}<p role="status" className={hint}>{status}</p><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={busy} onClick={() => void load()}>계측 다시 불러오기</button><button type="button" className={button} disabled={busy} onClick={async () => { setBusy(true); try { const result = await measureStoryVersionAction(versionId); if (!result.ok) { setStatus(result.message); return } await load() } catch { setStatus('계측을 생성하지 못했습니다. 다시 시도해 주세요.') } finally { setBusy(false) } }}>사전으로 계측 생성</button></div></section>
}

export function StorySeriesPanel({ slots }: { slots: StorySlotRow[] }) {
  const id = useId()
  const [series, setSeries] = useState<StorySeries[]>([])
  const [key, setKey] = useState('')
  const [title, setTitle] = useState('')
  const [release, setRelease] = useState('')
  const [position, setPosition] = useState(0)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const load = async () => { try { const rows = await readOperations('series'); if (!validSeries(rows)) throw new Error(); setSeries(rows); setStatus('') } catch { setStatus('시리즈를 불러오지 못했습니다. 다시 시도해 주세요.') } }
  useEffect(() => { void load() }, [])
  const live = slots.filter(slot => slot.live_release_key)
  return <details className="border-t border-[var(--bd)] pt-3 break-keep"><summary className={`min-h-11 cursor-pointer py-3 text-sm font-semibold ${focus}`}>시리즈 편성</summary><div className="flex flex-col gap-3 py-3">
    <p className={hint}>발행본만 편성합니다. 새 배치가 이력으로 추가되며 본문과 진도는 바뀌지 않습니다.</p>
    {series.map(row => <button key={row.series_key} type="button" className={`${button} text-left`} onClick={() => { setKey(row.series_key); setTitle(row.title) }}>{row.title} · {row.entries.length}판본</button>)}
    <div className="grid gap-3 lg:grid-cols-2">
      <label htmlFor={`${id}-key`} className="flex flex-col gap-1 text-sm">시리즈 키<input id={`${id}-key`} className={field} maxLength={64} value={key} onChange={e => setKey(e.target.value)} /></label>
      <label htmlFor={`${id}-title`} className="flex flex-col gap-1 text-sm">시리즈 제목<input id={`${id}-title`} className={field} maxLength={160} value={title} onChange={e => setTitle(e.target.value)} /></label>
      <div className="flex flex-col gap-1 text-sm"><label htmlFor={`${id}-release`}>발행본</label><select id={`${id}-release`} className={field} value={release} onChange={e => setRelease(e.target.value)}><option value="">발행본 선택</option>{live.map(slot => <option key={slot.slot_id} value={slot.live_release_key!}>{slot.work_key} · {slot.edition_key}</option>)}</select></div>
      <label htmlFor={`${id}-position`} className="flex flex-col gap-1 text-sm">시리즈 순서 (0부터)<input id={`${id}-position`} className={field} type="number" min={0} max={9999} step={1} value={position} onChange={e => setPosition(Number(e.target.value))} /></label>
    </div>
    {series.find(row => row.series_key === key)?.entries.map(entry => <p key={entry.release_key} className={hint}>{entry.position} · {slots.find(slot => slot.live_release_key === entry.release_key)?.work_key ?? entry.release_key}</p>)}
    <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={busy || !key || !title || !release} onClick={async () => { setBusy(true); try { const result = await arrangeStorySeriesAction({ seriesKey: key, title, releaseKey: release, position }); if (!result.ok) { setStatus(result.message); return } await load(); setStatus('시리즈 편성을 저장했습니다.') } catch { setStatus('저장하지 못했습니다. 같은 편성을 다시 시도할 수 있습니다.') } finally { setBusy(false) } }}>시리즈에 배치</button><button type="button" className={button} disabled={busy} onClick={() => void load()}>편성 새로고침</button></div><p role="status" className={hint}>{status}</p>
  </div></details>
}

export function StoryBatchPanel({ onRegistered }: { onRegistered: () => Promise<void> }) {
  const id = useId()
  const [files, setFiles] = useState<File[]>([])
  const [results, setResults] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  return <details className="border-t border-[var(--bd)] pt-3 break-keep"><summary className={`min-h-11 cursor-pointer py-3 text-sm font-semibold ${focus}`}>여러 작품 순차 등록</summary><div className="flex flex-col gap-3 py-3"><p className={hint}>작품마다 JSON 묶음 하나를 고릅니다: source · policy · edition · 선택 reviews 배열. 각 작품을 검증한 뒤 원천→기준→판본→검수 순으로 등록합니다. 한 작품의 실패는 다음 작품을 막지 않습니다. 발행과 권리 기록은 이 버튼으로 실행하지 않습니다.</p><label htmlFor={id} className="text-sm font-medium">등록 묶음 JSON 파일 (여러 개)</label><input id={id} className={`min-h-11 text-sm ${focus}`} type="file" multiple accept=".json,application/json" disabled={busy} onChange={e => { setFiles(Array.from(e.target.files ?? [])); setResults([]) }} /><div><button type="button" disabled={busy || !files.length} className={button} onClick={async () => {
    setBusy(true); setResults([])
    for (const file of files) {
      let resultText = `${file.name}: `
      try {
        if (file.size > 800_000) throw new Error('묶음 파일이 0.8 MB를 넘습니다.')
        const bundle = record(JSON.parse(await file.text()))
        if (!bundle.source || !bundle.policy || !bundle.edition) throw new Error('source · policy · edition이 모두 필요합니다.')
        const form = new FormData(); form.set('step', 'edition')
        for (const key of ['source', 'policy', 'edition']) form.set(key, new File([JSON.stringify(bundle[key])], `${key}.json`, { type: 'application/json' }))
        const result = await registerStoryCandidateAction(form)
        if (!result.ok) { resultText += `${result.message}${result.partial ? ' (앞 단계 저장됨 · 같은 파일로 재시도)' : ''}` }
        else {
          resultText += '본문 제출 완료'
          if (result.data.measurement) resultText += result.data.measurement.ok ? ' · 계측 보고 저장됨' : ` · 계측 미완료: ${result.data.measurement.message ?? '판본 상세에서 재생성하세요.'}`
          if (Array.isArray(bundle.reviews) && result.data.edition) {
            for (const review of bundle.reviews) { const reviewForm = new FormData(); reviewForm.set('edition_version_id', result.data.edition.edition_version_id); reviewForm.set('review', new File([JSON.stringify(review)], 'review.json', { type: 'application/json' })); const checked = await submitStoryReviewAction(reviewForm); resultText += checked.ok ? ' · 검수 등록' : ` · 검수 미등록: ${checked.message}` }
          }
        }
      } catch (error) { resultText += error instanceof Error ? error.message : '등록 실패 · 같은 파일로 재시도하세요.' }
      setResults(previous => [...previous, resultText])
    }
    try { await onRegistered() } finally { setBusy(false) }
  }}>{busy ? '순차 등록 중…' : `선택한 ${files.length}개 묶음 등록`}</button></div><ol aria-live="polite" className="flex flex-col gap-2 text-sm">{results.map((text, index) => <li key={index}>{text}</li>)}</ol></div></details>
}

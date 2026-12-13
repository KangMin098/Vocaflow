// apps/web/src/app/admin/play/PlayVideoSourceCuration.tsx
'use client'
//
// everyEn Play 영상 원천 큐레이션 — 공개 라이선스 외부 원천의 자료를 후보로 담고
// 권리 관문 → 아이 관문 → 독립 승인을 거쳐 Play 영상 공정에 연결한다.
// 관문 판정의 정본은 서버(`/api/admin/play/video-sources`)다. 이 화면의 관문 미리보기는
// 같은 순수 함수(`model.ts`)로 입력 중 미충족 사유를 보여 줄 뿐 통과 기록이 아니다.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { PlayOpenVideoLessons } from './PlayOpenVideoLessons'
import { PlayPublishReadiness } from './PlayPublishReadiness'
import { DECISION_LABEL, assessStarter, type PlayInventory } from '@/lib/play-video-sources/play-readiness'
import { MEDIA_KIND_LABEL, PLAY_VIDEO_SOURCES, PLAY_VIDEO_SOURCE_IDS, USE_MODE_LABEL, type PlayVideoMediaKind, type PlayVideoSourceId, type PlayVideoSourcePolicy, type PlayVideoUseMode, type StarterItem } from '@/lib/play-video-sources/registry'
import { CANDIDATE_STATUSES, STATUS_LABEL, approvalIsCurrent, draftAttribution, evaluateGates, normalizeCandidateInput, type CandidateAction, type CandidateInput, type CandidateStatus, type GateReport, type KidFit, type VideoSourceCandidate } from '@/lib/play-video-sources/model'

const API = '/api/admin/play/video-sources'
const control = 'min-h-11 rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const field = `${control} w-full min-w-0`
const KID_FIT_LABEL: Record<KidFit, string> = { unjudged: '미판정', fit: '적합', unfit: '부적합' }
const AGE_BANDS = [['', '미판정'], ['kids', 'kids (아이)'], ['teen', 'teen'], ['adult', 'adult']] as const
const REASON_ACTIONS = new Set<CandidateAction>(['hold', 'reject', 'reopen'])
const ACTION_LABEL: Record<CandidateAction, string> = { screen: '권리 관문 통과', approve: '승인', hold: '보류', reject: '제외', reopen: '재개' }

interface FormState {
  sourceId: PlayVideoSourceId
  externalId: string
  title: string
  series: string
  url: string
  mediaKind: PlayVideoMediaKind
  useMode: PlayVideoUseMode
  durationSec: string
  license: string
  licenseEvidenceUrl: string
  attribution: string
  rightsChecks: Record<string, boolean>
  ageBand: string
  kidFit: KidFit
  vLevel: string
  words: string
  note: string
}

interface Loaded { candidates: VideoSourceCandidate[]; gates: Record<string, GateReport>; actorId: string | null; inventory: PlayInventory | null; inventoryError: string | null }

function emptyForm(sourceId: PlayVideoSourceId): FormState {
  const policy = PLAY_VIDEO_SOURCES[sourceId]
  return { sourceId, externalId: '', title: '', series: '', url: '', mediaKind: policy.mediaKinds[0], useMode: policy.useModes[0], durationSec: '', license: policy.licenses[0], licenseEvidenceUrl: '', attribution: '', rightsChecks: {}, ageBand: '', kidFit: 'unjudged', vLevel: '', words: '', note: '' }
}

function formFromStarter(policy: PlayVideoSourcePolicy, starter: StarterItem): FormState {
  return { ...emptyForm(policy.id), externalId: starter.externalId, title: starter.title, series: starter.series ?? '', url: starter.url, mediaKind: starter.mediaKind, useMode: starter.useMode, license: starter.license, durationSec: starter.durationSec ? String(starter.durationSec) : '', licenseEvidenceUrl: policy.licenseUrl, attribution: draftAttribution(policy.id, starter.title, starter.url) }
}

function formFromCandidate(c: VideoSourceCandidate): FormState {
  return { sourceId: c.sourceId, externalId: c.externalId, title: c.title, series: c.series ?? '', url: c.url, mediaKind: c.mediaKind, useMode: c.useMode, durationSec: c.durationSec === null ? '' : String(c.durationSec), license: c.license, licenseEvidenceUrl: c.licenseEvidenceUrl, attribution: c.attribution, rightsChecks: { ...c.rightsChecks }, ageBand: c.ageBand ?? '', kidFit: c.kidFit, vLevel: c.vLevel === null ? '' : String(c.vLevel), words: c.words.join(', '), note: c.note ?? '' }
}

function optionalNumber(value: string): number | null {
  const v = value.trim()
  return v === '' ? null : Number(v)
}

function toInput(form: FormState): CandidateInput {
  return {
    sourceId: form.sourceId,
    externalId: form.externalId,
    title: form.title,
    series: form.series.trim() || null,
    url: form.url.trim(),
    mediaKind: form.mediaKind,
    useMode: form.useMode,
    durationSec: optionalNumber(form.durationSec),
    license: form.license,
    licenseEvidenceUrl: form.licenseEvidenceUrl.trim(),
    attribution: form.attribution,
    rightsChecks: form.rightsChecks,
    ageBand: form.ageBand || null,
    kidFit: form.kidFit,
    vLevel: optionalNumber(form.vLevel),
    words: form.words.split(',').map(w => w.trim()).filter(Boolean),
    note: form.note.trim() || null,
  }
}

function safeGates(c: VideoSourceCandidate): GateReport | null {
  try { return evaluateGates(c) } catch { return null }
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try { const data = await response.json(); return data && typeof data === 'object' ? data as Record<string, unknown> : {} } catch { return {} }
}

function GateList({ title, gate }: { title: string; gate: { ok: boolean; issues: string[] } | null }) {
  return <div className="min-w-0 rounded-lg border border-[var(--bd)] p-3" aria-label={title}>
    <p className="font-semibold">{title} — {gate === null ? '판정 불가' : gate.ok ? '통과' : `미충족 ${gate.issues.length}건`}</p>
    {gate && !gate.ok && <ul className="mt-1 list-disc pl-5 text-sm">{gate.issues.map(issue => <li key={issue}>{issue}</li>)}</ul>}
  </div>
}

export function PlayVideoSourceCuration() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [loadError, setLoadError] = useState('')
  const [sourceFilter, setSourceFilter] = useState<PlayVideoSourceId | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<CandidateStatus | 'all'>('all')
  const [form, setForm] = useState<FormState>(() => emptyForm(PLAY_VIDEO_SOURCE_IDS[0]))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [decision, setDecision] = useState<{ id: string; action: CandidateAction; reason: string } | null>(null)
  const pending = useRef(false), alive = useRef(true)

  const policy = PLAY_VIDEO_SOURCES[form.sourceId]
  const candidates = useMemo(() => loaded?.candidates ?? [], [loaded])

  const load = useCallback(async () => {
    setLoadError('')
    try {
      const response = await fetch(API, { cache: 'no-store' })
      const data = await readJson(response)
      if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : '후보 목록을 읽지 못했습니다.')
      if (!Array.isArray(data.candidates)) throw new Error('후보 목록 응답을 확인하지 못했습니다.')
      if (alive.current) setLoaded({ candidates: data.candidates as VideoSourceCandidate[], gates: (data.gates ?? {}) as Record<string, GateReport>, actorId: typeof data.actorId === 'string' ? data.actorId : null, inventory: data.inventory && typeof data.inventory === 'object' ? data.inventory as PlayInventory : null, inventoryError: typeof data.inventoryError === 'string' ? data.inventoryError : null })
    } catch (error) { if (alive.current) setLoadError(error instanceof Error ? error.message : '후보 목록을 읽지 못했습니다.') }
  }, [])

  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false } }, [load])

  const preview = useMemo(() => {
    try { return { gates: evaluateGates(normalizeCandidateInput(toInput(form))), error: '' } }
    catch (error) { return { gates: null, error: error instanceof Error ? error.message : '입력 형식을 확인하세요.' } }
  }, [form])

  const counts = useMemo(() => {
    const out = {} as Record<PlayVideoSourceId, Record<CandidateStatus, number>>
    for (const id of PLAY_VIDEO_SOURCE_IDS) out[id] = { candidate: 0, rights_ok: 0, approved: 0, held: 0, rejected: 0 }
    for (const c of candidates) if (out[c.sourceId]) out[c.sourceId][c.status]++
    return out
  }, [candidates])

  const visible = candidates.filter(c => (sourceFilter === 'all' || c.sourceId === sourceFilter) && (statusFilter === 'all' || c.status === statusFilter))

  function edit(next: Partial<FormState>) { setForm(current => ({ ...current, ...next })); setNotice('') }

  function changeSource(id: PlayVideoSourceId) {
    setForm(current => {
      const next = PLAY_VIDEO_SOURCES[id]
      if (current.sourceId === id) return current
      return { ...current, sourceId: id, mediaKind: next.mediaKinds.includes(current.mediaKind) ? current.mediaKind : next.mediaKinds[0], useMode: next.useModes.includes(current.useMode) ? current.useMode : next.useModes[0], license: next.licenses.includes(current.license) ? current.license : next.licenses[0], rightsChecks: {} }
    })
  }

  function selectCard(id: PlayVideoSourceId) {
    setSourceFilter(id)
    if (!editingId) changeSource(id)
  }

  function takeStarter(from: PlayVideoSourcePolicy, starter: StarterItem) {
    setEditingId(null); setDecision(null)
    setForm(formFromStarter(from, starter))
    setNotice(`「${starter.title}」을(를) 등록 칸에 담았습니다. 실제 자료 주소·권리 확인을 채운 뒤 저장합니다.`)
  }

  function fillAttribution() {
    if (!form.title.trim() || !form.url.trim()) { setNotice('제목과 자료 주소를 먼저 적습니다.'); return }
    edit({ attribution: draftAttribution(form.sourceId, form.title, form.url) })
    setNotice('출처 문구 초안을 넣었습니다. 원천 페이지의 크레디트와 대조한 뒤 저장합니다.')
  }

  function startEdit(c: VideoSourceCandidate) {
    setEditingId(c.id); setDecision(null); setForm(formFromCandidate(c))
    setNotice(`「${c.title}」을(를) 수정합니다. 권리 내용이 바뀌면 권리 통과·승인이 후보로 돌아갑니다.`)
  }

  function cancelEdit() { setEditingId(null); setForm(emptyForm(form.sourceId)); setNotice('') }

  function applyCandidate(candidate: VideoSourceCandidate) {
    setLoaded(current => {
      const base: Loaded = current ?? { candidates: [], gates: {}, actorId: null, inventory: null, inventoryError: null }
      const exists = base.candidates.some(c => c.id === candidate.id)
      const list = exists ? base.candidates.map(c => c.id === candidate.id ? candidate : c) : [candidate, ...base.candidates]
      const gates = { ...base.gates }
      const g = safeGates(candidate)
      if (g) gates[candidate.id] = g
      else delete gates[candidate.id]
      return { ...base, candidates: list, gates }
    })
  }

  async function mutate(method: 'POST' | 'PATCH', body: unknown, fallback: string): Promise<VideoSourceCandidate | null> {
    if (pending.current) return null
    pending.current = true; setBusy(true); setNotice('')
    try {
      const response = await fetch(API, { method, cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await readJson(response)
      if (!response.ok) throw new Error(typeof data.error === 'string' && data.error ? data.error : fallback)
      const candidate = data.candidate as VideoSourceCandidate | undefined
      if (!candidate || typeof candidate.id !== 'string') throw new Error('저장 응답을 확인하지 못했습니다. 목록을 다시 읽어 확인하세요.')
      if (alive.current) applyCandidate(candidate)
      return candidate
    } catch (error) {
      if (alive.current) setNotice(error instanceof Error ? error.message : fallback)
      return null
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }

  async function save() {
    const input = toInput(form)
    try { normalizeCandidateInput(input) } catch (error) { setNotice(error instanceof Error ? error.message : '입력 형식을 확인하세요.'); return }
    const saved = editingId
      ? await mutate('PATCH', { id: editingId, input }, '후보를 수정하지 못했습니다.')
      : await mutate('POST', { input }, '후보를 등록하지 못했습니다.')
    if (saved && alive.current) {
      setEditingId(null); setForm(emptyForm(saved.sourceId))
      setNotice(`「${saved.title}」 저장 — 현재 상태 ${STATUS_LABEL[saved.status]}. 관문 판정은 목록에서 진행합니다.`)
    }
  }

  async function decideAction(id: string, action: CandidateAction, reason?: string) {
    const body = reason === undefined ? { id, action } : { id, action, reason }
    const saved = await mutate('PATCH', body, `${ACTION_LABEL[action]} 처리를 하지 못했습니다.`)
    if (saved && alive.current) { setDecision(null); setNotice(`「${saved.title}」 ${ACTION_LABEL[action]} — 현재 상태 ${STATUS_LABEL[saved.status]}.`) }
  }

  const selectedCard = sourceFilter === 'all' ? null : PLAY_VIDEO_SOURCES[sourceFilter]
  const starterPolicy = selectedCard ?? policy

  return <section id="play-video-sources" className="mt-4 scroll-mt-4 space-y-5 break-keep rounded-xl border border-[var(--bd)] p-4" aria-label="Play 영상 원천 큐레이션">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-semibold">Play 영상 원천 큐레이션</h3>
      <AdminScreenHelp screen="play-video-sources" />
    </div>
    <p className="text-sm text-[var(--t2)]">공개 라이선스 원천의 자료를 후보로 담고 권리 관문 → 아이 관문 → 다른 검수자의 승인을 거쳐 Play 유닛에 연결합니다. 아래 관문 미리보기는 입력 중 안내이며 서버 판정이 정본입니다.</p>

    {loaded ? <PlayPublishReadiness inventory={loaded.inventory} error={loaded.inventoryError} /> : null}

    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">원천 7종 (검증 우선순위)</h4>
        <button type="button" className={control} aria-pressed={sourceFilter === 'all'} onClick={() => setSourceFilter('all')}>전체 원천 보기</button>
      </div>
      <ul className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{PLAY_VIDEO_SOURCE_IDS.map(id => {
        const p = PLAY_VIDEO_SOURCES[id]
        const selected = sourceFilter === id
        return <li key={id} className="min-w-0" data-source-card={id}>
          <div className={`flex h-full flex-col gap-2 rounded-lg border p-3 ${selected ? 'border-2 border-[var(--p)]' : 'border-[var(--bd)]'}`}>
            <button type="button" className="min-h-11 rounded text-left font-semibold underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" aria-pressed={selected} onClick={() => selectCard(id)}>{p.priority}. {p.name}{selected ? ' · 선택됨' : ''}</button>
            <p className="text-sm text-[var(--t2)]">{p.summary}</p>
            <p className="text-sm">허용 라이선스: {p.licenses.join(' · ')}</p>
            <p className="flex flex-wrap gap-1 text-sm" aria-label="활용 방식">{p.useModes.map(mode => <span key={mode} className="rounded border border-[var(--bd)] px-2 py-0.5">{USE_MODE_LABEL[mode]}</span>)}</p>
            <p className="text-sm">출처 표기: {p.attributionRequired ? '필수' : '권장(의무 아님)'}</p>
            {p.playBlocker ? <p className="text-sm" data-source-blocker>원천 차단: {p.playBlocker}</p> : null}
            <a className="inline-flex min-h-11 items-center text-sm underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" href={p.licenseUrl} target="_blank" rel="noopener noreferrer">공식 라이선스 안내 열기</a>
            <p className="text-sm" aria-label={`${p.name} 상태별 후보 수`}>{loaded ? CANDIDATE_STATUSES.map(s => `${STATUS_LABEL[s]} ${counts[id][s]}`).join(' · ') : loadError ? '집계 실패 — 목록을 읽지 못했습니다' : '집계 중'}</p>
          </div>
        </li>
      })}</ul>
    </div>

    <div>
      <h4 className="font-semibold">시작 후보 — {starterPolicy.name}</h4>
      <p className="text-sm text-[var(--t2)]">공식 시리즈·목록 페이지입니다. 담기만으로는 저장되지 않으며, 개별 회차 주소와 권리 확인을 채워 저장해야 후보가 됩니다. 항목마다 권리 · 아이 적합 · 제작 출구 · 진행을 겹쳐 큐레이션 여부를 판정합니다 — 제외 항목은 담지 않습니다.</p>
      <ul className="mt-2 divide-y divide-[var(--bd)]">{starterPolicy.starters.map(starter => {
        const registered = candidates.some(c => c.sourceId === starterPolicy.id && c.externalId === starter.externalId)
        const assessment = assessStarter(starterPolicy, starter, loaded?.inventory ?? null)
        return <li key={starter.externalId} className="flex flex-wrap items-center justify-between gap-2 py-2" data-starter={starter.externalId} data-decision={assessment.decision}>
          <div className="min-w-0">
            <p className="font-medium">{starter.title}{starter.series ? ` · ${starter.series}` : ''} <span className="ml-1 rounded border border-[var(--bd)] px-2 py-0.5 text-sm font-normal">{DECISION_LABEL[assessment.decision]}</span></p>
            <p className="text-sm text-[var(--t2)]">{MEDIA_KIND_LABEL[starter.mediaKind]} · {USE_MODE_LABEL[starter.useMode]} · {starter.license} — {starter.kidNote}</p>
            <p className="text-sm" aria-label="큐레이션 검토">{assessment.checks.map(c => `${c.label} ${c.level === 'pass' ? '통과' : c.level === 'warn' ? '확인' : '불가'}(${c.note})`).join(' · ')}</p>
            <p className="text-sm text-[var(--t2)]">다음: {assessment.next}</p>
          </div>
          {registered ? <span className="rounded border border-[var(--bd)] px-3 py-2 text-sm">등록됨</span> : assessment.decision === 'exclude' ? <span className="rounded border border-[var(--bd)] px-3 py-2 text-sm">담지 않음</span> : <button type="button" className={control} disabled={busy} onClick={() => takeStarter(starterPolicy, starter)}>후보로 담기</button>}
        </li>
      })}</ul>
    </div>

    <form className="space-y-4 rounded-lg border border-[var(--bd)] p-3" aria-label={editingId ? '후보 수정' : '후보 등록'} onSubmit={event => { event.preventDefault(); void save() }}>
      <h4 className="font-semibold">{editingId ? '후보 수정' : '후보 등록'}</h4>
      <fieldset disabled={busy} className="space-y-4"><legend className="sr-only">후보 내용</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid min-w-0 gap-1">원천<select name="sourceId" className={field} value={form.sourceId} disabled={!!editingId} onChange={event => changeSource(event.target.value as PlayVideoSourceId)}>{PLAY_VIDEO_SOURCE_IDS.map(id => <option key={id} value={id}>{PLAY_VIDEO_SOURCES[id].name}</option>)}</select></label>
          <label className="grid min-w-0 gap-1">원천 ID(영문 소문자)<input name="externalId" className={field} value={form.externalId} maxLength={120} onChange={event => edit({ externalId: event.target.value })} /></label>
          <label className="grid min-w-0 gap-1">제목<input name="title" className={field} value={form.title} maxLength={200} onChange={event => edit({ title: event.target.value })} /></label>
          <label className="grid min-w-0 gap-1">시리즈(선택)<input name="series" className={field} value={form.series} maxLength={120} onChange={event => edit({ series: event.target.value })} /></label>
          <label className="grid min-w-0 gap-1 sm:col-span-2">자료 주소(https · 공식 도메인)<input name="url" type="url" className={field} value={form.url} maxLength={600} onChange={event => edit({ url: event.target.value })} /></label>
          <label className="grid min-w-0 gap-1">자료 종류<select name="mediaKind" className={field} value={form.mediaKind} onChange={event => edit({ mediaKind: event.target.value as PlayVideoMediaKind })}>{policy.mediaKinds.map(kind => <option key={kind} value={kind}>{MEDIA_KIND_LABEL[kind]}</option>)}</select></label>
          <label className="grid min-w-0 gap-1">활용 방식<select name="useMode" className={field} value={form.useMode} onChange={event => edit({ useMode: event.target.value as PlayVideoUseMode })}>{policy.useModes.map(mode => <option key={mode} value={mode}>{USE_MODE_LABEL[mode]}</option>)}</select></label>
          <label className="grid min-w-0 gap-1">길이(초)<input name="durationSec" type="number" min={1} max={21600} className={field} value={form.durationSec} onChange={event => edit({ durationSec: event.target.value })} /></label>
          <label className="grid min-w-0 gap-1">라이선스<select name="license" className={field} value={form.license} onChange={event => edit({ license: event.target.value })}>{policy.licenses.map(license => <option key={license} value={license}>{license}</option>)}</select></label>
          <label className="grid min-w-0 gap-1 sm:col-span-2">라이선스 근거 주소(이 자료의 라이선스 표시 페이지)<input name="licenseEvidenceUrl" type="url" className={field} value={form.licenseEvidenceUrl} maxLength={600} onChange={event => edit({ licenseEvidenceUrl: event.target.value })} /></label>
        </div>
        <div className="grid gap-2">
          <label className="grid min-w-0 gap-1">출처 표기 문구{policy.attributionRequired ? ' (필수)' : ' (권장)'}<textarea name="attribution" className={`${field} min-h-20`} value={form.attribution} maxLength={600} onChange={event => edit({ attribution: event.target.value })} /></label>
          <div><button type="button" className={control} onClick={fillAttribution}>출처 문구 초안</button></div>
        </div>
        <fieldset className="min-w-0 space-y-1 rounded-lg border border-[var(--bd)] p-3"><legend className="px-2 font-semibold">권리 확인 목록 — {policy.name}</legend>
          {policy.rightsChecks.map(check => <label key={check.id} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name={`rights-${check.id}`} className="h-5 w-5 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" checked={!!form.rightsChecks[check.id]} onChange={event => edit({ rightsChecks: { ...form.rightsChecks, [check.id]: event.target.checked } })} />{check.label}</label>)}
        </fieldset>
        <fieldset className="min-w-0 space-y-3 rounded-lg border border-[var(--bd)] p-3"><legend className="px-2 font-semibold">아이 관문</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid min-w-0 gap-1">연령대<select name="ageBand" className={field} value={form.ageBand} onChange={event => edit({ ageBand: event.target.value })}>{AGE_BANDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="grid min-w-0 gap-1">V-Level(0~11)<input name="vLevel" type="number" min={0} max={11} step={1} className={field} value={form.vLevel} onChange={event => edit({ vLevel: event.target.value })} /></label>
            <label className="grid min-w-0 gap-1">Play 핵심 낱말(쉼표로 구분)<input name="words" className={field} value={form.words} onChange={event => edit({ words: event.target.value })} /></label>
          </div>
          <fieldset className="flex flex-wrap gap-4"><legend className="text-sm">아이 적합 판정</legend>
            {(Object.keys(KID_FIT_LABEL) as KidFit[]).map(fit => <label key={fit} className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="kidFit" value={fit} className="h-5 w-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" checked={form.kidFit === fit} onChange={() => edit({ kidFit: fit })} />{KID_FIT_LABEL[fit]}</label>)}
          </fieldset>
        </fieldset>
        <label className="grid min-w-0 gap-1">메모(선택)<textarea name="note" className={`${field} min-h-16`} value={form.note} maxLength={2000} onChange={event => edit({ note: event.target.value })} /></label>
        <section aria-label="관문 미리보기" className="space-y-2">
          <p className="text-sm font-semibold">관문 미리보기(입력 기준 · 저장 전)</p>
          {preview.error && <p className="text-sm" role="note">입력 형식: {preview.error}</p>}
          <div className="grid gap-3 sm:grid-cols-2"><GateList title="권리 관문" gate={preview.gates?.rights ?? null} /><GateList title="아이 관문" gate={preview.gates?.kids ?? null} /></div>
        </section>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={control}>{editingId ? '수정 저장' : '후보 등록'}</button>
          {editingId && <button type="button" className={control} onClick={cancelEdit}>수정 취소</button>}
        </div>
      </fieldset>
    </form>
    <p role="status" aria-live="polite" className="min-h-6 text-sm" data-notice>{busy ? '서버에 저장하고 있습니다.' : notice}</p>

    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h4 className="font-semibold">후보 목록</h4>
        <div className="flex flex-wrap gap-3">
          <label className="grid gap-1 text-sm">원천<select name="filterSource" className={control} value={sourceFilter} onChange={event => setSourceFilter(event.target.value as PlayVideoSourceId | 'all')}><option value="all">전체</option>{PLAY_VIDEO_SOURCE_IDS.map(id => <option key={id} value={id}>{PLAY_VIDEO_SOURCES[id].name}</option>)}</select></label>
          <label className="grid gap-1 text-sm">상태<select name="filterStatus" className={control} value={statusFilter} onChange={event => setStatusFilter(event.target.value as CandidateStatus | 'all')}><option value="all">전체</option>{CANDIDATE_STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
          <button type="button" className={`${control} self-end`} onClick={() => void load()}>다시 읽기</button>
        </div>
      </div>
      {loadError ? <p role="alert" className="text-sm">후보 목록을 읽지 못했습니다: {loadError} (0건이 아닙니다)</p>
        : !loaded ? <p className="text-sm">후보 목록을 읽는 중입니다.</p>
        : visible.length === 0 ? <p className="text-sm">조건에 맞는 후보가 없습니다.</p>
        : <ul className="divide-y divide-[var(--bd)]">{visible.map(c => {
          const gates = loaded.gates[c.id] ?? safeGates(c)
          const selfApproval = loaded.actorId !== null && loaded.actorId === c.createdBy
          const locked = c.status === 'held' || c.status === 'rejected'
          const open = decision?.id === c.id ? decision : null
          return <li key={c.id} className="space-y-2 py-3" data-candidate={c.id}>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <a className="inline-flex min-h-11 items-center font-medium underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" href={c.url} target="_blank" rel="noopener noreferrer">{c.title}</a>
              <span className="text-sm">{PLAY_VIDEO_SOURCES[c.sourceId]?.name ?? c.sourceId} · {USE_MODE_LABEL[c.useMode] ?? c.useMode} · 상태: <strong>{STATUS_LABEL[c.status] ?? c.status}</strong></span>
            </div>
            <p className="text-sm">권리 관문: {gates ? (gates.rights.ok ? '통과' : gates.rights.issues.join(' / ')) : '판정 불가'} · 아이 관문: {gates ? (gates.kids.ok ? '통과' : gates.kids.issues.join(' / ')) : '판정 불가'}</p>
            {c.decisionReason && <p className="text-sm">판정 사유: {c.decisionReason}</p>}
            {c.status === 'approved' && <div className="space-y-1 text-sm">
              <p>{approvalIsCurrent(c) ? '승인이 현재 내용과 일치합니다.' : '승인 이후 권리 내용이 바뀌었습니다 — 승인이 현재 내용과 맞지 않아 재검토가 필요합니다.'}</p>
              <p>Play 연결 ID: <code className="break-all font-mono">open_video:{c.id}</code></p>
              <p className="text-[var(--t2)]">Play 조립 화면의 기존 공정 결과 연결에 종류 open_video, ID {c.id}</p>
            </div>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={control} disabled={busy || locked} onClick={() => startEdit(c)}>수정</button>
              {c.status === 'candidate' && <button type="button" className={control} disabled={busy || !gates?.rights.ok} onClick={() => void decideAction(c.id, 'screen')}>권리 관문 통과</button>}
              {c.status === 'rights_ok' && <button type="button" className={control} disabled={busy || selfApproval || !gates?.rights.ok || !gates?.kids.ok} onClick={() => void decideAction(c.id, 'approve')}>승인</button>}
              {(c.status === 'candidate' || c.status === 'rights_ok') && <>
                <button type="button" className={control} disabled={busy} aria-expanded={open?.action === 'hold'} onClick={() => setDecision({ id: c.id, action: 'hold', reason: '' })}>보류</button>
                <button type="button" className={control} disabled={busy} aria-expanded={open?.action === 'reject'} onClick={() => setDecision({ id: c.id, action: 'reject', reason: '' })}>제외</button>
              </>}
              {(locked || c.status === 'approved') && <button type="button" className={control} disabled={busy} aria-expanded={open?.action === 'reopen'} onClick={() => setDecision({ id: c.id, action: 'reopen', reason: '' })}>재개</button>}
            </div>
            {locked && <p className="text-sm text-[var(--t2)]">보류·제외 후보는 재개한 뒤 고칩니다.</p>}
            {c.status === 'candidate' && gates && !gates.rights.ok && <p className="text-sm text-[var(--t2)]">권리 관문 미충족 사유를 수정으로 채운 뒤 통과시킵니다.</p>}
            {c.status === 'rights_ok' && selfApproval && <p className="text-sm">등록자는 승인할 수 없습니다 — 다른 검수 계정</p>}
            {c.status === 'rights_ok' && !selfApproval && gates && !gates.kids.ok && <p className="text-sm text-[var(--t2)]">아이 관문을 채운 뒤 승인합니다.</p>}
            {open && REASON_ACTIONS.has(open.action) && <div className="space-y-2 rounded-lg border border-[var(--bd)] p-3">
              <label className="grid gap-1 text-sm">{ACTION_LABEL[open.action]} 사유(10자 이상)<textarea name="decisionReason" className={`${field} min-h-20`} maxLength={2000} value={open.reason} onChange={event => setDecision({ ...open, reason: event.target.value })} /></label>
              <p className="text-sm text-[var(--t2)]">{open.reason.trim().length}/10자</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={control} disabled={busy || open.reason.trim().length < 10} onClick={() => void decideAction(c.id, open.action, open.reason.trim())}>{ACTION_LABEL[open.action]} 확정</button>
                <button type="button" className={control} onClick={() => setDecision(null)}>취소</button>
              </div>
            </div>}
          </li>
        })}</ul>}
    </div>

    <PlayOpenVideoLessons />
  </section>
}

// apps/web/src/app/admin/play/PlayOpenVideoLessons.tsx
'use client'
//
// everyEn Play 열린 영상 수업 — 승인된 외부 영상 후보 위에 장면 자막·멈춤 질문(학습 층)을 얹고
// 다른 계정의 검수 → 제공 시작 → 제공 중지까지 다룬다.
// 판정의 정본은 서버(`/api/admin/play/open-video-lessons`)다. 이 화면의 초안 미리보기는 같은 순수 함수
// (`lesson.ts` 의 validateLessonDraft)로 형식 오류를 먼저 보여 줄 뿐 등록·검수 기록이 아니다.
// 낱말 V0·kid_safe · 후보 승인 현재성 · 파일 존재는 서버만 확인한다.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { LESSON_STATUS_LABEL, lessonWords, validateLessonDraft, type LessonCue, type LessonDraft, type LessonStatus } from '@/lib/play-video-sources/lesson'
import type { LessonReviewEvidence, OpenVideoLessonRecord } from '@/lib/play-video-sources/lesson-server'
import { approvalIsCurrent, type VideoSourceCandidate } from '@/lib/play-video-sources/model'
import { PLAY_VIDEO_SOURCES } from '@/lib/play-video-sources/registry'

const LESSONS_API = '/api/admin/play/open-video-lessons'
const SOURCES_API = '/api/admin/play/video-sources'
const MAX_BODY = 64 * 1024
const control = 'min-h-11 rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const field = `${control} w-full min-w-0`
const KIND_LABEL: Record<LessonReviewEvidence['kind'], string> = { human_review: '사람 검수', ai_review: 'AI 검수' }

interface ReviewForm { id: string; decision: 'approve' | 'reject'; note: string; kind: LessonReviewEvidence['kind']; model: string; checks: string; frames: string }
interface WithdrawForm { id: string; reason: string }

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try { const data = await response.json(); return data && typeof data === 'object' ? data as Record<string, unknown> : {} } catch { return {} }
}

/** 공개 저장소 주소 — 환경 값이 없으면 null(미리보기를 꾸며 내지 않는다). */
export function publicVideoUrl(path: string): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return null
  return `${base.replace(/\/+$/, '')}/storage/v1/object/public/video/${path}`
}

function clock(sec: number): string {
  const total = Math.max(0, sec)
  const m = Math.floor(total / 60), s = total - m * 60
  return `${m}:${s.toFixed(1).padStart(4, '0')}`
}

function vttTime(sec: number): string {
  const ms = Math.round(Math.max(0, sec) * 1000)
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`
}

/** 장면 자막을 WebVTT 로 — 미리보기 영상 위에 실제 자막으로 겹친다. */
function captionTrack(cues: readonly LessonCue[]): string {
  const body = cues.map(c => `${c.id}\n${vttTime(c.atSec)} --> ${vttTime(c.endSec)}\n${c.caption}`).join('\n\n')
  return `data:text/vtt;charset=utf-8,${encodeURIComponent(`WEBVTT\n\n${body}\n`)}`
}

function wordsOf(cues: readonly LessonCue[]): string[] {
  try { return lessonWords(cues) } catch { return [] }
}

function when(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(date)
}

function evidenceSummary(e: LessonReviewEvidence | null): string {
  if (!e) return '근거 없음'
  return `${KIND_LABEL[e.kind] ?? e.kind}${e.model ? `(${e.model})` : ''} · 확인 ${e.checks.length}항목${typeof e.framesChecked === 'number' ? ` · 프레임 ${e.framesChecked}장` : ''}`
}

function reviewIssues(form: ReviewForm): string[] {
  const issues: string[] = []
  const note = form.note.trim().length
  if (note < 10 || note > 4000) issues.push(`검수 메모 10~4000자(지금 ${note}자)`)
  const checks = form.checks.split('\n').map(line => line.trim()).filter(Boolean)
  if (checks.length < 3) issues.push(`확인 항목 3개 이상(지금 ${checks.length}개)`)
  if (form.kind === 'ai_review' && form.model.trim().length < 2) issues.push('AI 검수는 모델 이름 필요')
  const frames = form.frames.trim()
  if (frames && !/^\d{1,6}$/.test(frames)) issues.push('본 프레임 수는 0 이상 정수')
  return issues
}

function evidenceFrom(form: ReviewForm): LessonReviewEvidence {
  const frames = form.frames.trim()
  const model = form.model.trim()
  return {
    kind: form.kind,
    ...(model ? { model } : {}),
    checks: form.checks.split('\n').map(line => line.trim()).filter(Boolean),
    ...(frames ? { framesChecked: Number(frames) } : {}),
  }
}

/** 영상 미리보기 + 장면 자막 목록(지금 장면 표시 · 누르면 그 시각으로). */
function LessonPreview({ label, path, posterPath, cues }: { label: string; path: string; posterPath: string; cues: readonly LessonCue[] }) {
  const video = useRef<HTMLVideoElement>(null)
  const [time, setTime] = useState(0)
  const src = publicVideoUrl(path)
  const poster = publicVideoUrl(posterPath)
  function seek(at: number) {
    const node = video.current
    if (!node) return
    try { node.currentTime = at } catch { /* 아직 메타데이터를 읽지 못한 영상은 시각을 옮길 수 없다 */ }
    setTime(at)
  }
  return <div className="space-y-2" aria-label={label}>
    {src
      ? <video ref={video} data-lesson-video className="aspect-video w-full max-w-xl rounded-lg bg-black" controls preload="metadata" src={src} poster={poster ?? undefined} onTimeUpdate={event => setTime(event.currentTarget.currentTime)}>
          <track kind="captions" srcLang="en" label="장면 자막" src={captionTrack(cues)} default />
        </video>
      : <p className="text-sm" role="note">영상 미리보기 주소가 없습니다(NEXT_PUBLIC_SUPABASE_URL 미설정). 저장소 경로: <code className="break-all font-mono">video/{path}</code></p>}
    <ol className="space-y-1" aria-label={`${label} — 장면 자막`}>{cues.map((cue, index) => {
      const active = time >= cue.atSec && time < cue.endSec
      return <li key={cue.id}>
        <button type="button" className={`${control} w-full text-left ${active ? 'border-2 border-[var(--p)] font-semibold' : ''}`} aria-current={active ? 'true' : undefined} onClick={() => seek(cue.atSec)}>
          {active ? '지금 ▶ ' : ''}{index + 1}. {clock(cue.atSec)}–{clock(cue.endSec)} · {cue.caption}{cue.stop ? ` · 멈춤: ${cue.stop.prompt}` : ''}
        </button>
      </li>
    })}</ol>
  </div>
}

function CueTable({ cues }: { cues: readonly LessonCue[] }) {
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[36rem] text-left text-sm">
      <caption className="sr-only">장면 자막과 멈춤 질문</caption>
      <thead><tr><th scope="col" className="p-2">#</th><th scope="col" className="p-2">시간</th><th scope="col" className="p-2">자막</th><th scope="col" className="p-2">낱말</th><th scope="col" className="p-2">멈춤 질문</th></tr></thead>
      <tbody>{cues.map((cue, index) => <tr key={cue.id} className="border-t border-[var(--bd)]" data-cue={cue.id}>
        <td className="p-2">{index + 1}</td>
        <td className="p-2 whitespace-nowrap">{clock(cue.atSec)}–{clock(cue.endSec)}</td>
        <td className="p-2">{cue.caption}</td>
        <td className="p-2">{cue.words.join(', ')}</td>
        <td className="p-2">{cue.stop ? <>{cue.stop.prompt} — 보기 {cue.stop.choices.join(' / ')} · 정답 <strong>{cue.stop.answer}</strong></> : '없음'}</td>
      </tr>)}</tbody>
    </table>
  </div>
}

export function PlayOpenVideoLessons() {
  const [lessons, setLessons] = useState<OpenVideoLessonRecord[] | null>(null)
  const [lessonsError, setLessonsError] = useState('')
  const [candidates, setCandidates] = useState<VideoSourceCandidate[] | null>(null)
  const [candidatesError, setCandidatesError] = useState('')
  const [actorId, setActorId] = useState<string | null>(null)
  const [candidateId, setCandidateId] = useState('')
  const [draftText, setDraftText] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [review, setReview] = useState<ReviewForm | null>(null)
  const [withdraw, setWithdraw] = useState<WithdrawForm | null>(null)
  const pending = useRef(false), alive = useRef(true)

  const load = useCallback(async () => {
    setLessonsError(''); setCandidatesError('')
    const [lessonResult, sourceResult] = await Promise.allSettled([
      fetch(LESSONS_API, { cache: 'no-store' }).then(async response => ({ response, data: await readJson(response) })),
      fetch(SOURCES_API, { cache: 'no-store' }).then(async response => ({ response, data: await readJson(response) })),
    ])
    if (!alive.current) return
    if (lessonResult.status === 'fulfilled' && lessonResult.value.response.ok && Array.isArray(lessonResult.value.data.lessons)) {
      setLessons(lessonResult.value.data.lessons as OpenVideoLessonRecord[])
      setActorId(typeof lessonResult.value.data.actorId === 'string' ? lessonResult.value.data.actorId : null)
    } else {
      const data = lessonResult.status === 'fulfilled' ? lessonResult.value.data : {}
      setLessonsError(typeof data.error === 'string' && data.error ? data.error : '수업 목록을 읽지 못했습니다.')
    }
    if (sourceResult.status === 'fulfilled' && sourceResult.value.response.ok && Array.isArray(sourceResult.value.data.candidates)) {
      setCandidates(sourceResult.value.data.candidates as VideoSourceCandidate[])
    } else {
      const data = sourceResult.status === 'fulfilled' ? sourceResult.value.data : {}
      setCandidatesError(typeof data.error === 'string' && data.error ? data.error : '영상 후보를 읽지 못했습니다.')
    }
  }, [])

  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false } }, [load])

  const usable = useMemo(() => (candidates ?? []).filter(c => approvalIsCurrent(c) && c.mediaKind === 'video' && (c.useMode === 'as_is' || c.useMode === 'overlay')), [candidates])
  const candidateById = useMemo(() => new Map((candidates ?? []).map(c => [c.id, c])), [candidates])
  const selected = usable.find(c => c.id === candidateId) ?? null

  const preview = useMemo((): { draft: LessonDraft | null; error: string } => {
    if (!draftText.trim()) return { draft: null, error: '' }
    let parsed: unknown
    try { parsed = JSON.parse(draftText) } catch { return { draft: null, error: 'JSON 형식이 아닙니다. 따옴표·쉼표·괄호를 확인하세요.' } }
    try { return { draft: validateLessonDraft(parsed), error: '' } } catch (error) { return { draft: null, error: error instanceof Error ? error.message : '초안 형식을 확인하세요.' } }
  }, [draftText])

  const creditsMismatch = !!(preview.draft && selected && preview.draft.credits !== selected.attribution)
  const bodyBytes = useMemo(() => new TextEncoder().encode(JSON.stringify({ draft: preview.draft, candidateId })).length, [preview.draft, candidateId])
  const canCreate = !!preview.draft && !!selected && !creditsMismatch && bodyBytes <= MAX_BODY

  function applyLesson(lesson: OpenVideoLessonRecord) {
    setLessons(current => {
      const list = current ?? []
      return list.some(l => l.id === lesson.id) ? list.map(l => (l.id === lesson.id ? lesson : l)) : [lesson, ...list]
    })
  }

  async function mutate(method: 'POST' | 'PATCH', body: unknown, fallback: string): Promise<OpenVideoLessonRecord | null> {
    if (pending.current) return null
    pending.current = true; setBusy(true); setNotice('')
    try {
      const response = await fetch(LESSONS_API, { method, cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await readJson(response)
      if (!response.ok) throw new Error(typeof data.error === 'string' && data.error ? data.error : fallback)
      const lesson = data.lesson as OpenVideoLessonRecord | undefined
      if (!lesson || typeof lesson.id !== 'string') throw new Error('저장 응답을 확인하지 못했습니다. 목록을 다시 읽어 확인하세요.')
      if (alive.current) applyLesson(lesson)
      return lesson
    } catch (error) {
      if (alive.current) setNotice(error instanceof Error ? error.message : fallback)
      return null
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }

  async function create() {
    if (!selected) { setNotice('승인된 영상 후보를 먼저 고릅니다.'); return }
    if (!preview.draft) { setNotice(preview.error || '수업 초안 JSON 을 붙여 넣습니다.'); return }
    if (creditsMismatch) { setNotice('크레디트가 후보 출처 표기와 글자 그대로 같아야 합니다.'); return }
    if (bodyBytes > MAX_BODY) { setNotice('요청이 64KiB 를 넘습니다. 자막을 줄이세요.'); return }
    const saved = await mutate('POST', { draft: preview.draft, candidateId: selected.id }, '수업을 등록하지 못했습니다.')
    if (saved && alive.current) {
      setDraftText('')
      setNotice(`「${saved.titleKo}」 ${saved.slug} r${saved.revision} 등록 — 현재 상태 ${LESSON_STATUS_LABEL[saved.status] ?? saved.status}. 다른 계정이 검수합니다.`)
    }
  }

  async function submitReview(form: ReviewForm) {
    if (reviewIssues(form).length) return
    const saved = await mutate('PATCH', { id: form.id, action: form.decision, note: form.note.trim(), evidence: evidenceFrom(form) }, '검수를 저장하지 못했습니다.')
    if (saved && alive.current) { setReview(null); setNotice(`${saved.slug} r${saved.revision} 검수 — 현재 상태 ${LESSON_STATUS_LABEL[saved.status] ?? saved.status}.`) }
  }

  async function publish(lesson: OpenVideoLessonRecord) {
    const saved = await mutate('PATCH', { id: lesson.id, action: 'publish' }, '제공을 시작하지 못했습니다.')
    if (saved && alive.current) {
      setNotice(`${saved.slug} r${saved.revision} 제공 시작 — 현재 상태 ${LESSON_STATUS_LABEL[saved.status] ?? saved.status}. 같은 수업의 앞 개정은 자동으로 제공 중지됩니다.`)
      void load()
    }
  }

  async function submitWithdraw(form: WithdrawForm) {
    if (form.reason.trim().length < 10) return
    const saved = await mutate('PATCH', { id: form.id, action: 'withdraw', reason: form.reason.trim() }, '제공을 중지하지 못했습니다.')
    if (saved && alive.current) { setWithdraw(null); setNotice(`${saved.slug} r${saved.revision} 제공 중지 — 현재 상태 ${LESSON_STATUS_LABEL[saved.status] ?? saved.status}.`) }
  }

  return <section id="play-open-video-lessons" className="scroll-mt-4 space-y-5 break-keep rounded-xl border border-[var(--bd)] p-4" aria-label="열린 영상 수업">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-semibold">열린 영상 수업</h3>
      <AdminScreenHelp screen="play-video-sources" tab="열린 영상 수업" />
    </div>
    <p className="text-sm text-[var(--t2)]">승인된 영상 후보(원본 그대로·학습판 덧입히기) 위에 장면 자막과 멈춤 질문을 얹습니다. 등록 → 다른 계정의 검수 → 제공 시작 순서이며, 제공 시작 때 후보 승인·낱말·파일을 서버가 다시 확인합니다.</p>

    <form className="space-y-4 rounded-lg border border-[var(--bd)] p-3" aria-label="수업 개정 등록" onSubmit={event => { event.preventDefault(); void create() }}>
      <h4 className="font-semibold">수업 개정 등록</h4>
      <fieldset disabled={busy} className="space-y-4"><legend className="sr-only">수업 초안</legend>
        <label className="grid min-w-0 gap-1">승인된 영상 후보
          <select name="lessonCandidate" className={field} value={candidateId} onChange={event => { setCandidateId(event.target.value); setNotice('') }}>
            <option value="">고르세요</option>
            {usable.map(c => <option key={c.id} value={c.id}>{c.title} · {PLAY_VIDEO_SOURCES[c.sourceId]?.name ?? c.sourceId}</option>)}
          </select>
        </label>
        {candidatesError ? <p role="alert" className="text-sm">영상 후보를 읽지 못했습니다: {candidatesError}</p>
          : candidates && usable.length === 0 ? <p className="text-sm">수업을 얹을 수 있는 승인 후보가 없습니다 — 영상 자료 · 원본 그대로/학습판 덧입히기 · 승인이 현재 내용과 일치해야 합니다.</p>
          : null}
        {selected && <p className="text-sm">이 후보의 출처 표기(크레디트에 글자 그대로): <span className="break-all">{selected.attribution}</span></p>}
        <label className="grid min-w-0 gap-1">수업 초안 JSON(slug · titleKo · media · cues · credits)
          <textarea name="lessonDraft" className={`${field} min-h-48 font-mono`} spellCheck={false} value={draftText} onChange={event => { setDraftText(event.target.value); setNotice('') }} />
        </label>
        <section aria-label="초안 미리보기" className="space-y-3">
          <p className="text-sm font-semibold">초안 미리보기(형식 검사 · 저장 전)</p>
          {!draftText.trim() ? <p className="text-sm text-[var(--t2)]">초안을 붙여 넣으면 장면 자막·멈춤 질문을 표로 보여 줍니다.</p>
            : preview.error ? <p className="text-sm" role="note" data-draft-error>초안 형식: {preview.error}</p>
            : preview.draft && <>
              <p className="text-sm" data-draft-ok>형식 통과 — {preview.draft.titleKo} · {preview.draft.slug} · 장면 {preview.draft.cues.length}개 · 멈춤 질문 {preview.draft.cues.filter(c => c.stop).length}개 · 낱말 {lessonWords(preview.draft.cues).join(', ')}</p>
              {creditsMismatch && <p className="text-sm" role="note">크레디트가 고른 후보의 출처 표기와 다릅니다 — 서버가 등록을 거절합니다.</p>}
              {bodyBytes > MAX_BODY && <p className="text-sm" role="note">요청 크기 {Math.ceil(bodyBytes / 1024)}KiB — 64KiB 를 넘어 등록할 수 없습니다.</p>}
              <p className="text-sm text-[var(--t2)]">낱말이 V0 핵심 사전·kid_safe 인지는 등록할 때 서버가 확인합니다.</p>
              <CueTable cues={preview.draft.cues} />
              <LessonPreview label="초안 영상 미리보기" path={preview.draft.media.path} posterPath={preview.draft.media.poster.path} cues={preview.draft.cues} />
            </>}
        </section>
        <button type="submit" className={control} disabled={!canCreate}>검수 대기로 등록</button>
      </fieldset>
    </form>
    <p role="status" aria-live="polite" className="min-h-6 text-sm" data-lesson-notice>{busy ? '서버에 저장하고 있습니다.' : notice}</p>

    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h4 className="font-semibold">수업 개정 목록</h4>
        <button type="button" className={control} disabled={busy} onClick={() => void load()}>수업 다시 읽기</button>
      </div>
      {lessonsError ? <p role="alert" className="text-sm">수업 목록을 읽지 못했습니다: {lessonsError} (0건이 아닙니다)</p>
        : !lessons ? <p className="text-sm">수업 목록을 읽는 중입니다.</p>
        : lessons.length === 0 ? <p className="text-sm">등록된 수업 개정이 없습니다.</p>
        : <ul className="divide-y divide-[var(--bd)]">{lessons.map(l => {
          const candidate = candidateById.get(l.candidateId)
          const selfReview = actorId !== null && actorId === l.createdBy
          const openReview = review?.id === l.id ? review : null
          const openWithdraw = withdraw?.id === l.id ? withdraw : null
          const stops = l.cues.filter(c => c.stop).length
          const issues = openReview ? reviewIssues(openReview) : []
          return <li key={l.id} className="space-y-2 py-3" data-lesson={l.id}>
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-medium">{l.titleKo}</span>
              <code className="font-mono text-sm">{l.slug} r{l.revision}</code>
              <span className="text-sm">상태: <strong>{LESSON_STATUS_LABEL[l.status as LessonStatus] ?? l.status}</strong></span>
            </p>
            <p className="text-sm">영상 후보: {candidate ? `${candidate.title} · ${PLAY_VIDEO_SOURCES[candidate.sourceId]?.name ?? candidate.sourceId}${approvalIsCurrent(candidate) ? '' : ' (승인이 현재 내용과 맞지 않음 — 제공 시작 불가)'}` : `목록에 없음(${l.candidateId})`} · 장면 {l.cues.length}개 · 멈춤 질문 {stops}개</p>
            <p className="text-sm">낱말: {wordsOf(l.cues).join(', ') || '읽을 수 없음'}</p>
            <p className="text-sm">검수: {l.reviewedAt ? `${evidenceSummary(l.reviewEvidence)} · ${when(l.reviewedAt)}` : '아직 없음'}</p>
            {l.reviewNote && <p className="text-sm">검수 메모: {l.reviewNote}</p>}
            {l.reviewEvidence && l.reviewEvidence.checks.length > 0 && <ul className="list-disc pl-5 text-sm" aria-label={`${l.slug} r${l.revision} 검수 확인 항목`}>{l.reviewEvidence.checks.map(check => <li key={check}>{check}</li>)}</ul>}
            {l.publishedAt && <p className="text-sm">제공 시작: {when(l.publishedAt)}</p>}
            {l.status === 'withdrawn' && <p className="text-sm">제공 중지: {when(l.withdrawnAt)} · 사유: {l.withdrawReason}</p>}
            <div className="flex flex-wrap gap-2">
              {l.status === 'in_review' && <button type="button" className={control} disabled={busy || selfReview || actorId === null} aria-expanded={!!openReview} onClick={() => { setWithdraw(null); setReview({ id: l.id, decision: 'approve', note: '', kind: 'human_review', model: '', checks: '', frames: '' }) }}>검수</button>}
              {l.status === 'approved' && <button type="button" className={control} disabled={busy || actorId === null} onClick={() => void publish(l)}>제공 시작</button>}
              {l.status === 'published' && <button type="button" className={control} disabled={busy || actorId === null} aria-expanded={!!openWithdraw} onClick={() => { setReview(null); setWithdraw({ id: l.id, reason: '' }) }}>제공 중지</button>}
            </div>
            {l.status === 'in_review' && selfReview && <p className="text-sm">제작자는 검수할 수 없습니다 — 다른 계정이 검수합니다.</p>}
            {actorId === null && l.status !== 'rejected' && l.status !== 'withdrawn' && <p className="text-sm text-[var(--t2)]">실제 로그인 계정에서만 검수·제공을 바꿀 수 있습니다.</p>}
            {openReview && <form className="space-y-3 rounded-lg border border-[var(--bd)] p-3" aria-label={`${l.slug} r${l.revision} 검수`} onSubmit={event => { event.preventDefault(); void submitReview(openReview) }}>
              <LessonPreview label={`${l.slug} r${l.revision} 영상 미리보기`} path={l.media.path} posterPath={l.media.poster.path} cues={l.cues} />
              <CueTable cues={l.cues} />
              <p className="text-sm">크레디트: {l.credits}</p>
              <fieldset disabled={busy} className="space-y-3"><legend className="font-semibold">검수 판정</legend>
                <div className="flex flex-wrap gap-4">
                  <label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="reviewDecision" value="approve" className="h-5 w-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" checked={openReview.decision === 'approve'} onChange={() => setReview({ ...openReview, decision: 'approve' })} />검수 통과</label>
                  <label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="reviewDecision" value="reject" className="h-5 w-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" checked={openReview.decision === 'reject'} onChange={() => setReview({ ...openReview, decision: 'reject' })} />수정 필요</label>
                </div>
                <label className="grid min-w-0 gap-1 text-sm">검수 메모(10~4000자)<textarea name="reviewNote" className={`${field} min-h-20`} maxLength={4000} value={openReview.note} onChange={event => setReview({ ...openReview, note: event.target.value })} /></label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="grid min-w-0 gap-1 text-sm">검수 종류<select name="evidenceKind" className={field} value={openReview.kind} onChange={event => setReview({ ...openReview, kind: event.target.value as LessonReviewEvidence['kind'] })}><option value="human_review">사람 검수(human_review)</option><option value="ai_review">AI 검수(ai_review)</option></select></label>
                  <label className="grid min-w-0 gap-1 text-sm">검수 모델(AI 검수는 필수)<input name="evidenceModel" className={field} maxLength={80} value={openReview.model} onChange={event => setReview({ ...openReview, model: event.target.value })} /></label>
                  <label className="grid min-w-0 gap-1 text-sm">본 프레임 수(선택)<input name="framesChecked" type="number" min={0} step={1} className={field} value={openReview.frames} onChange={event => setReview({ ...openReview, frames: event.target.value })} /></label>
                </div>
                <label className="grid min-w-0 gap-1 text-sm">확인 항목(한 줄에 하나, 3개 이상)<textarea name="evidenceChecks" className={`${field} min-h-24`} value={openReview.checks} onChange={event => setReview({ ...openReview, checks: event.target.value })} /></label>
                {issues.length > 0 && <p className="text-sm" role="note">남은 칸: {issues.join(' · ')}</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className={control} disabled={busy || issues.length > 0}>검수 확정</button>
                  <button type="button" className={control} onClick={() => setReview(null)}>취소</button>
                </div>
              </fieldset>
            </form>}
            {openWithdraw && <div className="space-y-2 rounded-lg border border-[var(--bd)] p-3">
              <label className="grid gap-1 text-sm">제공 중지 사유(10~2000자)<textarea name="withdrawReason" className={`${field} min-h-20`} maxLength={2000} value={openWithdraw.reason} onChange={event => setWithdraw({ ...openWithdraw, reason: event.target.value })} /></label>
              <p className="text-sm text-[var(--t2)]">{openWithdraw.reason.trim().length}/10자 · 행은 지워지지 않고 사유와 함께 남습니다.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={control} disabled={busy || openWithdraw.reason.trim().length < 10} onClick={() => void submitWithdraw(openWithdraw)}>중지 확정</button>
                <button type="button" className={control} onClick={() => setWithdraw(null)}>취소</button>
              </div>
            </div>}
          </li>
        })}</ul>}
    </div>
  </section>
}

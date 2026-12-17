// apps/web/src/app/admin/csat/new/fast/LocalSamplePreview.tsx
'use client'

import { useEffect, useState } from 'react'

import type { QualityPack } from '@/lib/textbook/market-quality'
import { QualityPanel } from './QualityPanel'

interface Activity { id: string; title: string; stem: string; passage: string; choices: string[] }
export interface Preview { quality?:QualityPack; digest: string; activities: Activity[]; student_html: string; teacher_html: string; introduction?: { title: string; purpose: string; format: string; use: string; value: string; progression: string[]; limit: string } }
interface Feedback { correct: boolean; answer: string; evidence_quotes: string[]; explanation: { observation: string; interpretation: string } }
const button = 'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-3 text-[length:var(--fs-15)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-50'

export function LocalSamplePreview({ approved, productionRequest }: { approved?: Preview; productionRequest?: (body: Record<string, unknown>) => Promise<Feedback> } = {}) {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const [volumes, setVolumes] = useState<Record<string, unknown>[]>([])
  const [selected, setSelected] = useState(0)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [audience, setAudience] = useState<'student' | 'teacher'>('student')
  const [unit, setUnit] = useState(0)
  useEffect(() => { if (approved) { setPreview(approved); setFeedback({}); setUnit(0) } }, [approved])

  async function request(body: unknown) {
    const res = await fetch('/api/admin/csat/local-sample', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const data = await res.json()
    if (!res.ok) throw new Error('검증하지 못했습니다. 지원 유형·권 단계·정답 형식·본문 근거와 파일 크기를 확인하세요.')
    return data
  }
  async function show(items: Record<string, unknown>[], index: number) {
    setBusy(true); setError(null); setPreview(null); setFeedback({}); setSelected(index)
    try { setPreview(await request({ action: 'preview', volume: items[index] })) }
    catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  async function open(file: File | undefined) {
    if (!file) return
    setPreview(null); setVolumes([]); setError(null)
    try {
      if (file.size > 600000) throw new Error('파일은 600KB 이하여야 합니다.')
      const value = JSON.parse(await file.text())
      const items = value?.schema === 'vf.everyen-local-samples/1' && Array.isArray(value.volumes) ? value.volumes : [value]
      if (!items.length || items.length > 20 || items.some((v: unknown) => !v || typeof v !== 'object' || Array.isArray(v))) throw new Error('교재 JSON 형식을 확인하세요.')
      setVolumes(items); await show(items, 0)
    } catch (e) { setError(e instanceof SyntaxError ? 'JSON 파일을 읽지 못했습니다.' : (e as Error).message) }
  }
  async function answer(id: string, response: string) {
    if (!preview || feedback[id] || busy) return
    setBusy(true); setError(null)
    try {
      const result = productionRequest ? await productionRequest({ activity_id: id, response }) : await request({ action: 'feedback', volume: volumes[selected], digest: preview.digest, activity_id: id, response })
      setFeedback((prev) => ({ ...prev, [id]: result }))
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  function saveHtml() {
    if (!preview) return
    const url = URL.createObjectURL(new Blob([audience === 'student' ? preview.student_html : preview.teacher_html], { type: 'text/html;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = `${String(volumes[selected]?.id ?? 'reviewed-private-volume')}-${audience}.html`; link.click(); URL.revokeObjectURL(url)
  }
  return <section className="flex flex-col gap-4 rounded-[var(--r-md)] border border-[var(--bd)] p-4 font-body text-[length:var(--fs-15)] text-[var(--t1)] break-keep" aria-label="로컬 교재 샘플">
    <div><h2 className="font-display text-[length:var(--fs-20)] font-bold">A–D 로컬 교재 샘플</h2><p className="mt-2 text-[var(--t2)]">{approved ? '별도 인증 계정이 제출한 검수와 같은 해시의 원고를 연습합니다. AI 신원·권리·발행 승인은 별도이며 숙달 기록은 없습니다.' : '원저작으로 선언한 JSON을 열어 유형·근거를 검사하고 선택 후 해설을 비교합니다. 관리자 전용 연습이며 권리 승인·독립 검수·발행·숙달 기록은 없습니다.'}</p></div>
    <div className="flex flex-wrap items-center gap-3">
      <label className={`${button} cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-[var(--p)]`}>로컬 교재 JSON 열기<input type="file" accept="application/json" className="sr-only" disabled={busy || !ready || !!approved} onChange={(e) => void open(e.target.files?.[0])} /></label>
      {volumes.length > 0 ? <label className="flex items-center gap-2">교재<select aria-label="교재" className={`${button} bg-[var(--bg)]`} disabled={busy} value={selected} onChange={(e) => void show(volumes, Number(e.target.value))}>{volumes.map((v, i) => <option key={i} value={i}>{String(v.id ?? `교재 ${i + 1}`)}</option>)}</select></label> : null}
    </div>
    {busy ? <p role="status">검사 중…</p> : null}
    {error ? <p role="alert">{error}</p> : null}
    {preview ? <>
      {preview.quality ? <QualityPanel key={preview.quality.digest} pack={preview.quality} download={(data,name)=>{
        const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
        const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)
      }} /> : null}
      {preview.introduction ? <div className="flex flex-col gap-3 rounded border border-[var(--bd)] p-4"><h3 className="font-display text-xl">{preview.introduction.title}</h3><p>{preview.introduction.purpose}</p><p>{preview.introduction.format}</p><details><summary className={button}>목적·사용법·시리즈 진도</summary><p>{preview.introduction.use}</p><p>{preview.introduction.value}</p><ol className="list-decimal pl-6">{preview.introduction.progression.map((r) => <li key={r}>{r}</li>)}</ol><p>{preview.introduction.limit}</p></details></div> : null}
      {preview.activities.length > 18 ? <label>Unit <select aria-label="Unit" className={button} value={unit} onChange={(e) => setUnit(Number(e.target.value))}>{Array.from({ length: Math.ceil(preview.activities.length / 6) }, (_, i) => <option key={i} value={i}>{i + 1}</option>)}</select></label> : null}
      <p className="text-[var(--t2)]">해설을 확인한 문항 {Object.keys(feedback).length}/{preview.activities.length} · 내용 SHA-256 <code className="break-all">{preview.digest}</code></p>
      <p className="text-[var(--t2)]">빈칸은 발문의 조건에 맞는 원문 낱말을 소문자로 씁니다. 앞뒤 공백만 무시하며, 선택한 근거는 해설의 인용문과 직접 비교하세요.</p>
      {(preview.activities.length > 18 ? preview.activities.slice(unit * 6, unit * 6 + 6) : preview.activities).map((a) => <article key={`${preview.digest}-${a.id}`} className="flex flex-col gap-3 border-t border-[var(--bd)] pt-4" data-local-activity={a.id}>
        <h3 className="font-bold">{a.title}</h3>
        <fieldset className="flex flex-col gap-1"><legend>답을 뒷받침하는 문장을 선택하세요</legend>{(a.passage.match(/[^.!?\n]+[.!?]?/g) ?? [a.passage]).map((sentence, n) => <label key={n} className="flex min-h-[44px] items-start gap-2 rounded p-2 has-[:checked]:bg-[var(--bg2)]"><input type="checkbox" className="mt-2 accent-[var(--p)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" /><span>{sentence}</span></label>)}</fieldset>
        <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); void answer(a.id, String(form.get('response') ?? '')) }}>
          <fieldset className="flex flex-col gap-2" disabled={busy || !!feedback[a.id]}>
            <legend>{a.stem}</legend>
            {a.choices.length ? a.choices.map((choice, n) => <label key={n} className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded border border-[var(--bd)] p-2 has-[:checked]:bg-[var(--bg2)]"><input type="radio" name="response" value={n + 1} required className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" /><span>{n + 1}. {choice}</span></label>) : <label className="flex flex-wrap items-center gap-2">답안<input name="response" required maxLength={100} autoComplete="off" className={`${button} bg-[var(--bg)]`} /></label>}
            <button className={`${button} self-start`} type="submit">답 확인</button>
          </fieldset>
        </form>
        {feedback[a.id] ? <div role="status" className="flex flex-col gap-2 rounded border border-[var(--bd)] bg-[var(--bg2)] p-3"><p>{feedback[a.id]!.correct ? '정답과 일치합니다.' : '정답과 비교해 보세요.'} 정답: {feedback[a.id]!.answer}</p>{feedback[a.id]!.evidence_quotes.map((quote) => <blockquote key={quote} className="border-l-2 border-[var(--p)] pl-3">근거: {quote}</blockquote>)}<p>관찰: {feedback[a.id]!.explanation.observation}</p><p>해석: {feedback[a.id]!.explanation.interpretation}</p></div> : null}
      </article>)}
      <div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2">인쇄 미리보기<select className={`${button} bg-[var(--bg)]`} value={audience} onChange={(e) => setAudience(e.target.value as 'student' | 'teacher')}><option value="student">학생용(정답 없음)</option><option value="teacher">교사용(정답·근거)</option></select></label><button type="button" className={button} onClick={saveHtml}>HTML 내려받기</button></div>
      <iframe title="로컬 교재 인쇄 미리보기" sandbox="" srcDoc={audience === 'student' ? preview.student_html : preview.teacher_html} className="h-[600px] w-full rounded border border-[var(--bd)] bg-white" />
    </> : null}
  </section>
}

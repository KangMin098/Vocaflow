// apps/web/src/app/admin/play/guide/PageNotesEditor.tsx
'use client'
// 쪽 주석 편집기(PLAY_GUIDE_PACK_CURATION_DESIGN §2.2 · 지시 C5) — 근거 쪽 그림을 눌러 셀 것·찾을 것·견줄 것을 찍는다.
// 좌표는 guide-pack PageNoteItem 계약의 0~100(그림 너비·높이의 %) — 책 쪽 hotspots 와 같은 좌표계(지시 C1).
// 확정자·시각은 서버가 적는다(confirm_page_notes). 여기서 주석을 하나라도 고치면 확정 표시를 지운다(서버도 저장 때 푼다).
import { useState, type MouseEvent } from 'react'
import { LOOP_RULES, type CheckMethod, type PageNoteItem, type PageNotes } from '@/lib/play-factory/guide-pack'
import { pageNotesKey, stripNotesConfirmation } from '@/lib/play-factory/guide-review'

const input = 'min-h-11 w-full rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const clampPct = (n: number) => Math.min(100, Math.max(0, Math.round(n * 10) / 10))
const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

const METHOD_HINT: Partial<Record<CheckMethod, string>> = {
  tap_count: '셀 것마다 점 하나. 정답 수 = 「수」(비우면 점 개수).',
  tap_find: '찾을 것에 점을 찍고 이름을 붙입니다. 정답은 점 이름 하나.',
  drag_group: '점마다 묶음 이름을 붙입니다. 정답은 모을 묶음 이름.',
  page_turn: '다음 쪽에서 확인할 것의 점과 이름. 정답은 점 이름 하나.',
  side_by_side: '견줄 두 그림에 점을 찍고 「짝」에 두 이름을 적습니다. 정답은 점 이름 하나.',
  order_scenes: '장면마다 점·이름, 「차례」에 이름을 순서대로 적습니다. 정답 = 차례.',
  table_place: '표에 놓을 것마다 점과 묶음(칸) 이름.',
}

export function PageNotesEditor({ notes, savedNotes, evidencePage, imageUrl, method, disabled, onChange, onConfirm }: {
  notes: PageNotes | undefined
  /** 서버에 저장된 주석 — 확정은 저장된 것에만 된다 */
  savedNotes: PageNotes | undefined
  evidencePage: number
  imageUrl: string | undefined
  method: CheckMethod | undefined
  disabled?: boolean
  onChange: (n: PageNotes | undefined) => void
  /** 저장된 꾸러미가 있을 때만 — 서버 확정 */
  onConfirm?: () => Promise<void>
}) {
  const [label, setLabel] = useState('')
  const [group, setGroup] = useState('')
  const [sel, setSel] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const n: PageNotes = notes ?? { page: evidencePage, items: [] }
  const edit = (patch: Partial<PageNotes>) => onChange({ ...stripNotesConfirmation(n), ...patch })
  const setItem = (i: number, patch: Partial<PageNoteItem>) => edit({ items: n.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) })
  const add = (x: number, y: number) => {
    const name = label.trim() || `점${n.items.length + 1}`
    edit({ items: [...n.items, { label: name, x: clampPct(x), y: clampPct(y), ...(group.trim() ? { group: group.trim() } : {}) }] })
    setSel(n.items.length)
  }
  const onImage = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (!r.width || !r.height) return
    add(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100)
  }

  const pageMismatch = notes && notes.page !== evidencePage
  const confirmed = !!(notes?.confirmed_by && notes.confirmed_at)
  const dirty = pageNotesKey(notes) !== pageNotesKey(savedNotes)
  const needs = method ? Object.values(LOOP_RULES).some((r) => r.needsNotes && r.methods.includes(method)) : true
  const confirm = async () => {
    if (!onConfirm || busy) return
    setBusy(true); setMsg('')
    try { await onConfirm(); setMsg('확정했습니다 — 확정자·시각은 서버가 적었습니다') } catch (e) { setMsg(e instanceof Error ? e.message : '확정하지 못했습니다') } finally { setBusy(false) }
  }

  return (
    <div className="space-y-3 rounded-lg border border-[var(--bd)] p-3 text-sm">
      <h4 className="font-semibold">쪽 주석 · {evidencePage + 1}쪽(근거 쪽)</h4>
      {!needs && <p className="text-[var(--t2)]">이 확인 방법은 쪽 주석이 필요 없습니다.</p>}
      {method && METHOD_HINT[method] && <p className="text-[var(--t2)]">{METHOD_HINT[method]}</p>}
      {pageMismatch && (
        <p className="font-semibold">주석이 {notes!.page + 1}쪽에 있습니다 — 근거 쪽과 다르면 관문을 못 넘습니다.{' '}
          <button type="button" className={button} disabled={disabled} onClick={() => { onChange({ page: evidencePage, items: [] }); setSel(null) }}>근거 쪽으로 새로 찍기(점 지움)</button>
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <label className="space-y-1"><span className="block">새 점 이름(예: cat, leg, circle)</span><input className={input} lang="en" disabled={disabled} value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        <label className="space-y-1"><span className="block">새 점 묶음(모으기·표, 선택)</span><input className={input} lang="en" disabled={disabled} value={group} onChange={(e) => setGroup(e.target.value)} /></label>
      </div>

      {imageUrl ? (
        <div className="relative mx-auto w-full max-w-xl">
          <button type="button" className="block w-full cursor-crosshair rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" disabled={disabled || !!pageMismatch} onClick={onImage} aria-label={`${evidencePage + 1}쪽 그림 — 누른 자리에 점을 찍습니다. 키보드는 아래 「가운데에 점 추가」 뒤 좌표를 고칩니다`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="" className="block w-full rounded" draggable={false} />
          </button>
          {n.items.map((it, i) => (
            <button key={i} type="button" onClick={() => setSel(i)} aria-label={`점 ${i + 1} ${it.label}${it.group ? ` · ${it.group}` : ''} 고르기`} aria-pressed={sel === i}
              className={`absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${sel === i ? 'border-[var(--p)] bg-[var(--p)] text-white' : 'border-white bg-black/60 text-white'}`}
              style={{ left: `${it.x}%`, top: `${it.y}%` }}>{i + 1}</button>
          ))}
        </div>
      ) : <p className="text-[var(--t2)]">근거 쪽 그림이 없습니다 — 좌표를 직접 적습니다.</p>}
      <button type="button" className={button} disabled={disabled || !!pageMismatch} onClick={() => add(50, 50)}>가운데에 점 추가</button>

      {n.items.length > 0 && (
        <ol className="space-y-2" aria-label="찍은 점">
          {n.items.map((it, i) => (
            <li key={i} className={`grid items-end gap-2 rounded border p-2 md:grid-cols-[auto_1fr_1fr_6rem_6rem_auto] ${sel === i ? 'border-[var(--p)]' : 'border-[var(--bd)]'}`}>
              <span className="font-semibold">{i + 1}</span>
              <label className="space-y-1"><span className="block">이름</span><input className={input} lang="en" disabled={disabled} value={it.label} onChange={(e) => setItem(i, { label: e.target.value })} /></label>
              <label className="space-y-1"><span className="block">묶음</span><input className={input} lang="en" disabled={disabled} value={it.group ?? ''} onChange={(e) => setItem(i, { group: e.target.value.trim() || undefined })} /></label>
              <label className="space-y-1"><span className="block">x(0~100 %)</span><input type="number" step={0.1} min={0} max={100} className={input} disabled={disabled} value={it.x} onChange={(e) => setItem(i, { x: clampPct(Number(e.target.value)) })} /></label>
              <label className="space-y-1"><span className="block">y(0~100 %)</span><input type="number" step={0.1} min={0} max={100} className={input} disabled={disabled} value={it.y} onChange={(e) => setItem(i, { y: clampPct(Number(e.target.value)) })} /></label>
              <button type="button" className={button} disabled={disabled} onClick={() => { edit({ items: n.items.filter((_, j) => j !== i) }); setSel(null) }}>지우기</button>
            </li>
          ))}
        </ol>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        <label className="space-y-1"><span className="block">수(세기 · 비우면 점 개수 {n.items.length})</span>
          <input type="number" min={0} className={input} disabled={disabled} value={n.count ?? ''} onChange={(e) => edit({ count: e.target.value === '' ? undefined : Math.max(0, Math.floor(Number(e.target.value))) })} />
        </label>
        <label className="space-y-1"><span className="block">짝(견주기 · 「a-b, c-d」)</span>
          <input className={input} lang="en" disabled={disabled} defaultValue={(n.pairs ?? []).map((p) => p.join('-')).join(', ')} key={`pairs-${(n.pairs ?? []).map((p) => p.join('-')).join(',')}`}
            onBlur={(e) => { const pairs = list(e.target.value).map((p) => p.split('-').map((x) => x.trim())).filter((p): p is [string, string] => p.length === 2 && !!p[0] && !!p[1]); edit({ pairs: pairs.length ? pairs : undefined }) }} />
        </label>
        <label className="space-y-1"><span className="block">차례(이름을 쉼표로)</span>
          <input className={input} lang="en" disabled={disabled} defaultValue={(n.order ?? []).join(', ')} key={`order-${(n.order ?? []).join(',')}`}
            onBlur={(e) => { const order = list(e.target.value); edit({ order: order.length ? order : undefined }) }} />
        </label>
      </div>

      <div role="status" aria-live="polite" className="space-y-2 rounded-lg border border-[var(--bd)] p-2">
        <p className="font-semibold">{confirmed ? `${notes!.confirmed_kind === 'ai_review' ? 'AI 확정(사람 확정 아님 — 관문은 사람 확정을 기다립니다)' : '확정됨'} · ${notes!.confirmed_by!.slice(0, 8)} · ${notes!.confirmed_at!.slice(0, 16).replace('T', ' ')}` : '미확정 — 사람이 그림을 보고 확정하기 전에는 확인 활동과 정답이 서지 않습니다'}</p>
        {onConfirm
          ? <button type="button" className={button} disabled={disabled || busy || dirty || !savedNotes?.items.length || confirmed} onClick={() => void confirm()}>확정</button>
          : <p className="text-[var(--t2)]">초안을 저장한 뒤 확정할 수 있습니다.</p>}
        {onConfirm && dirty && <p className="text-[var(--t2)]">고친 주석을 먼저 초안 저장하세요 — 확정은 저장된 주석에만 됩니다. 고치면 확정이 풀립니다.</p>}
        <p className="min-h-5">{msg}</p>
      </div>
    </div>
  )
}

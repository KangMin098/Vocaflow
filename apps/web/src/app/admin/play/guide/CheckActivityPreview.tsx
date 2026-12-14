// apps/web/src/app/admin/play/guide/CheckActivityPreview.tsx
'use client'
// 확인 활동 미리보기(지시 C5) — 고리의 check.method 를 쪽 주석으로 실제로 해 보고 정답 판정을 본다.
// 재료 확인용이다 — 실제 Play 화면이 아니다. 좌표는 PageNoteItem 의 0~1.
import { useMemo, useState, type DragEvent, type ReactNode } from 'react'
import type { GuideLoop, LoopValue, PageNoteItem, PageNotes } from '@/lib/play-factory/guide-pack'

const button = 'min-h-11 min-w-11 rounded-lg border border-[var(--bd)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const pressed = 'border-[var(--p)] bg-[var(--p)] text-white'

function Verdict({ done, ok, detail }: { done: boolean; ok: boolean; detail: string }) {
  return (
    <p role="status" aria-live="polite" className="min-h-6 font-semibold">
      {done ? (ok ? `✓ 정답 — ${detail}` : `✗ 정답 아님 — ${detail}`) : '아직 판정 전'}
    </p>
  )
}

/** 그림 위 점 — 누를 수 있는 44px 단추. */
function PictureWithItems({ imageUrl, items, isOn, onTap, labelOf }: { imageUrl?: string; items: PageNoteItem[]; isOn: (i: number) => boolean; onTap: (i: number) => void; labelOf: (it: PageNoteItem, i: number) => ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-md">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {imageUrl ? <img src={imageUrl} alt="근거 쪽 그림" className="block w-full rounded" draggable={false} /> : <div className="aspect-[4/3] w-full rounded bg-[var(--bd)]" />}
      {items.map((it, i) => (
        <button key={i} type="button" aria-pressed={isOn(i)} aria-label={`${it.label} ${i + 1}`} onClick={() => onTap(i)}
          className={`absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${isOn(i) ? 'border-[var(--p)] bg-[var(--p)] text-white' : 'border-white bg-black/50 text-white'}`}
          style={{ left: `${it.x * 100}%`, top: `${it.y * 100}%` }}>{labelOf(it, i)}</button>
      ))}
    </div>
  )
}

const same = (a: LoopValue | LoopValue[], b: LoopValue) => typeof a !== 'object' && String(a).trim().toLowerCase() === String(b).trim().toLowerCase()

export function CheckActivityPreview({ loop, notes, pages }: { loop: GuideLoop; notes: PageNotes | undefined; pages: { image: string }[] }) {
  const [key, setKey] = useState(0)
  const items = notes?.items ?? []
  const image = pages[loop.evidence_page]?.image
  const confirmed = !!(notes?.confirmed_by && notes.confirmed_at)
  const method = loop.check?.method
  return (
    <section aria-label="확인 활동 미리보기" className="space-y-2 rounded-lg border border-[var(--bd)] p-3 text-sm">
      <h4 className="font-semibold">확인 활동 미리보기 · {method ?? '방법 없음'}</h4>
      <p role="note" className="rounded-lg border border-dashed border-[var(--bd)] p-2">재료 확인용입니다 — 실제 Play 화면이 아닙니다. 쪽 주석과 정답으로 활동이 서는지만 봅니다.</p>
      <p lang="en">Q. {loop.question_en || '(질문 없음)'} · 보기 {loop.options.join(' / ') || '없음'}</p>
      {!confirmed && method !== 'rechoose' && <p className="font-semibold">쪽 주석이 미확정입니다 — 발행 관문을 넘지 못합니다(미리보기는 됩니다).</p>}
      <div key={key}>
        {method === 'tap_count' && <TapCount items={items} image={image} answer={loop.check.answer} />}
        {method === 'tap_find' && <TapFind items={items} image={image} answer={loop.check.answer} />}
        {method === 'drag_group' && <DragGroup items={items} answer={loop.check.answer} />}
        {method === 'page_turn' && <PageTurn items={items} pages={pages} start={loop.evidence_page} answer={loop.check.answer} />}
        {method === 'side_by_side' && <SideBySide items={items} notes={notes} image={image} answer={loop.check.answer} />}
        {method === 'order_scenes' && <OrderScenes items={items} notes={notes} answer={loop.check.answer} />}
        {method === 'rechoose' && <Rechoose options={loop.options} answer={loop.check.answer} />}
        {method === 'table_place' && <TablePlace items={items} />}
        {!method && <p>확인 방법을 고르세요.</p>}
      </div>
      <button type="button" className={button} onClick={() => setKey((k) => k + 1)}>처음부터 다시</button>
    </section>
  )
}

function TapCount({ items, image, answer }: { items: PageNoteItem[]; image?: string; answer: LoopValue | LoopValue[] }) {
  const [on, setOn] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const toggle = (i: number) => { setDone(false); setOn((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i])) }
  return (
    <div className="space-y-2">
      <p>그림에서 하나씩 눌러 셉니다. 다시 누르면 빠집니다.</p>
      <PictureWithItems imageUrl={image} items={items} isOn={(i) => on.includes(i)} onTap={toggle} labelOf={(_, i) => (on.includes(i) ? on.indexOf(i) + 1 : '')} />
      <p aria-live="polite">센 수: <strong>{on.length}</strong></p>
      <button type="button" className={button} onClick={() => setDone(true)}>다 셌어요</button>
      <Verdict done={done} ok={Number(answer) === on.length} detail={`센 수 ${on.length} · 정답 ${String(answer)}`} />
    </div>
  )
}

function TapFind({ items, image, answer }: { items: PageNoteItem[]; image?: string; answer: LoopValue | LoopValue[] }) {
  const [pick, setPick] = useState<number | null>(null)
  return (
    <div className="space-y-2">
      <p>찾는 것을 그림에서 누릅니다.</p>
      <PictureWithItems imageUrl={image} items={items} isOn={(i) => pick === i} onTap={setPick} labelOf={(_, i) => i + 1} />
      <Verdict done={pick !== null} ok={pick !== null && same(answer, items[pick].label)} detail={pick !== null ? `고른 것 ${items[pick].label} · 정답 ${String(answer)}` : ''} />
    </div>
  )
}

function DragGroup({ items, answer }: { items: PageNoteItem[]; answer: LoopValue | LoopValue[] }) {
  const [bin, setBin] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const target = String(answer)
  const want = items.map((it, i) => (it.group === target ? i : -1)).filter((i) => i >= 0)
  const move = (i: number) => { setDone(false); setBin((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i])) }
  const onDrop = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); const i = Number(e.dataTransfer.getData('text/plain')); if (Number.isInteger(i) && !bin.includes(i)) move(i) }
  const ok = want.length > 0 && want.length === bin.length && want.every((i) => bin.includes(i))
  const chip = (i: number) => (
    <button key={i} type="button" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))} onClick={() => move(i)} className={`${button} ${bin.includes(i) ? pressed : ''}`} aria-pressed={bin.includes(i)}>
      <span lang="en">{items[i].label}</span>
    </button>
  )
  return (
    <div className="space-y-2">
      <p>「{target}」 묶음을 바구니로 끌어 모읍니다(키보드는 눌러서 넣고 빼기).</p>
      <div className="flex flex-wrap gap-2" aria-label="그림 속 것">{items.map((_, i) => (bin.includes(i) ? null : chip(i)))}</div>
      <div onDragOver={(e) => e.preventDefault()} onDrop={onDrop} aria-label="모으는 바구니" className="min-h-16 rounded-lg border-2 border-dashed border-[var(--p)] p-2">
        <p className="text-[var(--t2)]">바구니</p>
        <div className="flex flex-wrap gap-2">{bin.map(chip)}</div>
      </div>
      <button type="button" className={button} onClick={() => setDone(true)}>다 모았어요</button>
      <Verdict done={done} ok={ok} detail={`모은 것 ${bin.length} · 「${target}」 ${want.length}개`} />
    </div>
  )
}

function PageTurn({ items, pages, start, answer }: { items: PageNoteItem[]; pages: { image: string }[]; start: number; answer: LoopValue | LoopValue[] }) {
  const [at, setAt] = useState(start)
  const [pick, setPick] = useState<string | null>(null)
  const labels = [...new Set(items.map((i) => i.label))]
  return (
    <div className="space-y-2">
      <p>쪽을 넘겨 보고, 확인한 것을 고릅니다. 지금 {at + 1}쪽.</p>
      <div className="mx-auto w-full max-w-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {pages[at]?.image ? <img src={pages[at].image} alt={`${at + 1}쪽 그림`} className="block w-full rounded" /> : <div className="aspect-[4/3] w-full rounded bg-[var(--bd)]" />}
      </div>
      <div className="flex gap-2">
        <button type="button" className={button} disabled={at <= 0} onClick={() => setAt(at - 1)}>앞 쪽</button>
        <button type="button" className={button} disabled={at >= pages.length - 1} onClick={() => setAt(at + 1)}>다음 쪽 넘기기</button>
      </div>
      <div className="flex flex-wrap gap-2">{labels.map((l) => <button key={l} type="button" className={`${button} ${pick === l ? pressed : ''}`} aria-pressed={pick === l} onClick={() => setPick(l)}><span lang="en">{l}</span></button>)}</div>
      <Verdict done={pick !== null} ok={pick !== null && same(answer, pick)} detail={`고른 것 ${pick ?? ''} · 정답 ${String(answer)}`} />
    </div>
  )
}

function SideBySide({ items, notes, image, answer }: { items: PageNoteItem[]; notes?: PageNotes; image?: string; answer: LoopValue | LoopValue[] }) {
  const pair = notes?.pairs?.[0] ?? (items.length >= 2 ? [items[0].label, items[1].label] : null)
  const [pick, setPick] = useState<string | null>(null)
  if (!pair) return <p>견줄 두 그림(짝 또는 점 둘)이 없습니다.</p>
  const two = pair.map((l) => items.find((i) => i.label === l))
  return (
    <div className="space-y-2">
      <p>두 그림을 나란히 대어 보고 맞는 쪽을 고릅니다.</p>
      <div className="grid grid-cols-2 gap-2">
        {pair.map((l, k) => {
          const it = two[k]
          return (
            <button key={l} type="button" aria-pressed={pick === l} onClick={() => setPick(l)} className={`${button} flex flex-col items-center gap-1 ${pick === l ? pressed : ''}`}>
              {image && it ? <span aria-hidden className="block h-28 w-full rounded bg-no-repeat" style={{ backgroundImage: `url(${JSON.stringify(image)})`, backgroundSize: '300%', backgroundPosition: `${it.x * 100}% ${it.y * 100}%` }} /> : null}
              <span lang="en">{l}</span>
            </button>
          )
        })}
      </div>
      <Verdict done={pick !== null} ok={pick !== null && same(answer, pick)} detail={`고른 것 ${pick ?? ''} · 정답 ${String(answer)}`} />
    </div>
  )
}

function OrderScenes({ items, notes, answer }: { items: PageNoteItem[]; notes?: PageNotes; answer: LoopValue | LoopValue[] }) {
  const base = useMemo(() => (notes?.order?.length ? notes.order : items.map((i) => i.label)), [notes, items])
  // 섞은 출발 차례 — 한 칸씩 돌려 정답 차례와 다르게 시작한다(무작위 아님: 재현 가능).
  const [order, setOrder] = useState<string[]>(() => (base.length > 1 ? [...base.slice(1), base[0]] : [...base]))
  const [done, setDone] = useState(false)
  const swap = (i: number, j: number) => { if (j < 0 || j >= order.length) return; const o = [...order]; [o[i], o[j]] = [o[j], o[i]]; setOrder(o); setDone(false) }
  const want = Array.isArray(answer) ? answer.map(String) : []
  return (
    <div className="space-y-2">
      <p>장면을 위·아래로 옮겨 차례대로 놓습니다.</p>
      <ol className="space-y-1">
        {order.map((l, i) => (
          <li key={`${l}-${i}`} className="flex items-center gap-2"><span className="w-6">{i + 1}</span><span lang="en" className="flex-1">{l}</span>
            <button type="button" className={button} aria-label={`${l} 위로`} disabled={i === 0} onClick={() => swap(i, i - 1)}>↑</button>
            <button type="button" className={button} aria-label={`${l} 아래로`} disabled={i === order.length - 1} onClick={() => swap(i, i + 1)}>↓</button>
          </li>
        ))}
      </ol>
      <button type="button" className={button} onClick={() => setDone(true)}>다 놓았어요</button>
      <Verdict done={done} ok={want.length > 0 && want.join('|') === order.join('|')} detail={`놓은 차례 ${order.join(' → ')} · 정답 ${want.join(' → ')}`} />
    </div>
  )
}

function Rechoose({ options, answer }: { options: LoopValue[]; answer: LoopValue | LoopValue[] }) {
  const [first, setFirst] = useState<string | null>(null)
  const [second, setSecond] = useState<string | null>(null)
  const row = (val: string | null, set: (v: string) => void, name: string) => (
    <div className="flex flex-wrap gap-2" role="group" aria-label={name}>{options.map((o) => <button key={String(o)} type="button" aria-pressed={val === String(o)} className={`${button} ${val === String(o) ? pressed : ''}`} onClick={() => set(String(o))}><span lang="en">{String(o)}</span></button>)}</div>
  )
  return (
    <div className="space-y-2">
      <p>읽기 전 고른 답(채점 안 함)</p>{row(first, setFirst, '처음 고른 답')}
      <p>읽은 뒤 다시 고르기</p>{row(second, setSecond, '다시 고른 답')}
      <Verdict done={second !== null} ok={second !== null && same(answer, second)} detail={`처음 ${first ?? '-'} → 다시 ${second ?? ''} · 정답 ${String(answer)}`} />
    </div>
  )
}

function TablePlace({ items }: { items: PageNoteItem[] }) {
  const groups = [...new Set(items.map((i) => i.group).filter((g): g is string => !!g))]
  const [put, setPut] = useState<Record<number, string>>({})
  const [done, setDone] = useState(false)
  const ok = items.length > 0 && items.every((it, i) => put[i] === it.group)
  return (
    <div className="space-y-2">
      <p>그림 속 것을 표의 칸에 놓습니다.</p>
      {!groups.length && <p className="font-semibold">묶음(칸) 이름이 있는 점이 없습니다.</p>}
      <ul className="space-y-1">
        {items.map((it, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2"><span lang="en" className="w-24">{it.label}</span>
            {groups.map((g) => <button key={g} type="button" aria-pressed={put[i] === g} className={`${button} ${put[i] === g ? pressed : ''}`} onClick={() => { setPut({ ...put, [i]: g }); setDone(false) }}><span lang="en">{g}</span></button>)}
          </li>
        ))}
      </ul>
      <button type="button" className={button} onClick={() => setDone(true)}>다 놓았어요</button>
      <Verdict done={done} ok={ok} detail={`${items.filter((it, i) => put[i] === it.group).length}/${items.length} 맞게 놓음`} />
    </div>
  )
}

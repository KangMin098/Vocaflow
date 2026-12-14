// apps/web/src/app/admin/play/PlayMaterialInventory.tsx
'use client'
// 레벨(섬)별 재료 재고 패널(PLAY_MOTTO_DESIGN §8.2) — 최소 재고보다 적은 칸을 「부족」으로 표시한다. 이 표시가 큐레이션 요청이다.
import { useEffect, useState } from 'react'
import type { MaterialInventory } from '@/lib/play-factory/material-inventory'
import type { InventoryKey } from '@/lib/play-content/motto'

const LABELS: Record<InventoryKey, string> = { central: '중심 이야기', today: '오늘의 책', listenSets: '듣기 묶음', outputTasks: '말하기·쓰기 과제' }
const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'

export function PlayMaterialInventory() {
  const [data, setData] = useState<MaterialInventory | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function load() {
    setBusy(true); setError('')
    try { const r = await fetch('/api/admin/play/shelf?inventory=1', { cache: 'no-store' }); const body = await r.json(); if (!r.ok) throw new Error(body.error); setData(body.inventory) } catch (e) { setError(e instanceof Error ? e.message : '재고를 읽지 못했습니다.') } finally { setBusy(false) }
  }
  useEffect(() => { void load() }, [])
  const keys = Object.keys(LABELS) as InventoryKey[]
  return <section className="space-y-3 rounded-lg border border-[var(--bd)] p-4" aria-labelledby="play-inventory-title">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="play-inventory-title" className="font-semibold">레벨별 재료 재고</h2><button className={button} disabled={busy} onClick={() => void load()}>다시 세기</button></div>
    <p className="text-sm text-[var(--t2)]">책 꾸러미의 elements.level 과 네 기능 재료로 셉니다. 최소 재고보다 적으면 「부족」입니다.{data && data.unleveled > 0 ? ` 섬이 정해지지 않은 꾸러미 ${data.unleveled}개는 세지 않았습니다.` : ''}</p>
    {error && <p role="alert" className="text-sm">{error}</p>}
    {data && <div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">섬별 재료 수 / 최소 재고</caption>
      <thead><tr><th scope="col" className="whitespace-nowrap pr-3 text-left">섬</th>{keys.map(key => <th key={key} scope="col" className="text-left">{LABELS[key]} (최소 {data.minimum[key]})</th>)}</tr></thead>
      <tbody>{data.levels.map(row => <tr key={row.level}><th scope="row" className="whitespace-nowrap pr-3 text-left">섬 {row.level}</th>{keys.map(key => { const short = row.shortage.includes(key); return <td key={key} data-shortage={short} aria-label={`${row.counts[key]}개 / 최소 ${data.minimum[key]}개 · ${short ? `${data.minimum[key] - row.counts[key]}개 부족` : '충분'}`}><span className="tabular-nums">{row.counts[key]} / {data.minimum[key]}</span><span aria-hidden="true"> · </span>{short ? <strong>{data.minimum[key] - row.counts[key]}개 부족</strong> : <span>충분</span>}</td> })}</tr>)}</tbody>
    </table></div>}
  </section>
}

// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/type-scenes-all.test.tsx
//
// 모든 문항 · 묶음의 유형 장면을 실제로 그려 본다 — 자료 모양이 화면과 어긋나면 풀고 난 뒤 화면이 멈춘다(2025#44 · M2309#45).
// 맞대기 표의 「어긋남」 표시는 발문 방향과 맞아야 한다(2018#27 · 2023#28 · 2024#28 · 2025#28 은 거꾸로였다).
import fs from 'node:fs'
import path from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import type { BundlePair, ItemReveal, TypeScene } from '@/lib/csat/bundles/model'
import { itemFlowDef, itemFlowId, itemFlowIds } from '@/lib/csat/items/flow'
import { BUNDLE_IDS, getBundle, itemRevealOf } from '@/lib/csat/bundles/load'

import { AnswerScene } from '../Scenes'
import { TypeAnswerScene } from '../TypeScenes'

type Note = { typeScene?: TypeScene }
const dir = path.resolve(__dirname, '../../../../lib/csat')
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))
const scenes: [string, TypeScene][] = []
for (const f of fs.readdirSync(path.join(dir, 'items')).filter((x) => x.endsWith('.json')))
  for (const [id, x] of Object.entries((read(path.join(dir, 'items', f)).items ?? {}) as Record<string, Note & { note?: Note }>)) {
    const s = x.typeScene ?? x.note?.typeScene
    if (s) scenes.push([id, s])
  }
for (const f of fs.readdirSync(path.join(dir, 'bundles')).filter((x) => /-\d+\.json$/.test(x)))
  for (const [id, n] of Object.entries((read(path.join(dir, 'bundles', f)).itemNotes ?? {}) as Record<string, Note>)) if (n.typeScene) scenes.push([`${f}:${id}`, n.typeScene])

describe('유형 장면 전수', () => {
  it('자료를 읽었다', () => expect(scenes.length).toBeGreaterThan(200))

  it.each(scenes)('%s — 네 박자를 모두 그리고 빈 값이 새지 않는다', (_, scene) => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    for (const beat of [0, 1, 2, 3]) {
      const host = document.createElement('div')
      const root = createRoot(host)
      act(() => root.render(<TypeAnswerScene scene={scene} answer={1} beat={beat} />))
      const text = host.textContent ?? ''
      expect(text.length).toBeGreaterThan(10)
      expect(text).not.toMatch(/undefined|NaN|\[object/)
      expect(text).not.toMatch(/선지 내용 — 선지 내용/)
      act(() => root.unmount())
    }
  })

  it('선지 다섯 줄 표 — 「일치하는 것」은 하나만 같고, 아니면 하나만 어긋난다', () => {
    const wrong = scenes.flatMap(([id, s]) => {
      if ((s.kind !== 'fact' && s.kind !== 'calc') || !s.rows.every((r) => /^[①-⑤]$/.test(r.choice)) || s.rows.length !== 5) return []
      const off = s.rows.filter((r) => r.off).length
      return off === (/일치하는 것/.test(s.pick) ? 4 : 1) ? [] : [`${id}: ${off}`]
    })
    expect(wrong).toEqual([])
  })

  it('모두 같은 선지가 답이면 「어긋난다」고 하지 않는다', () => {
    const all = scenes.find(([id]) => id === 'notice-01.json:2024#28')?.[1] as TypeScene
    const host = document.createElement('div')
    act(() => createRoot(host).render(<TypeAnswerScene scene={all} answer={3} beat={3} />))
    expect(host.textContent).toContain('성분이 모두 같다')
    expect(host.textContent).not.toContain('어긋난다')
  })
})

// ── 근거 → 정답 장면(유형 장면이 없는 문항까지 전부) ─────────────────
const reveals: [string, string, ItemReveal][] = [
  ...itemFlowIds().map((id) => { const d = itemFlowDef(itemFlowId(id))!; return [id, d.typeId, itemRevealOf(d, id)!] as [string, string, ItemReveal] }),
  ...BUNDLE_IDS.flatMap((b) => { const d = getBundle(b)!; return Object.keys(d.itemNotes).map((id) => [`${b}:${id}`, d.typeId, itemRevealOf(d, id)!] as [string, string, ItemReveal]) }),
]
const isOrder = (t: string) => t === 'R-ORDER' || t === 'X-ORDER'

describe('근거 → 정답 장면 전수', () => {
  it.each(reveals)('%s — 끝 박자까지 그려진다', (_, type, reveal) => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    for (const beat of [0, 9]) {
      const host = document.createElement('div')
      const root = createRoot(host)
      act(() => root.render(<AnswerScene reveal={reveal} answer={1} beat={beat} sentences={Array.from({ length: 45 }, () => 60)} />))
      const text = host.textContent ?? ''
      expect(text).not.toMatch(/undefined|NaN|\[object|→\s*→/)
      // 단락 사슬은 순서 문항에만 — 삽입 · 무관한 문장에 열리던 것(2026-12-24)
      if (!isOrder(type)) expect(host.querySelector('[data-chain="true"]')).toBeNull()
      act(() => root.unmount())
    }
  })

  it('순서 자료 — 이음매가 「앞 → 뒤」 꼴로 끊기지 않고 이어진다', () => {
    const broken = reveals.flatMap(([id, type, r]) => {
      const pairs = (r.pairs?.answer ?? []) as BundlePair[]
      if (!isOrder(type) || r.typeScene || r.gate || !pairs.length) return []
      const steps = pairs.map((p) => String(p.k).split('→').map((x) => x.trim()))
      return steps.every((s, i) => s.length === 2 && s[0] && s[1] && (i === 0 || steps[i - 1]![1] === s[0])) ? [] : [id]
    })
    expect(broken).toEqual([])
  })
})

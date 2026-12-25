// apps/web/src/lib/csat/__tests__/lecture-stamp-say.test.ts
//
// 오답 강의가 부르는 이름 = 화면 도장. 도장은 분석 overlay 를 먼저 읽는다(learner.ts → method/overlay.ts).
// overlay 나 강의 한쪽만 고치면 여기서 걸린다. overlay 가 없는 문항(보류 회차)은 DB 값이라 item-check 가 본다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { ACTIVE_OVERLAY } from '../method/overlay'
import { trapLabel } from '../method/lure-names'
import sayTable from '../method/lure-say.json'

type Frag = { cues: { s: unknown[] }[] }
type Lecture = { lures?: Record<string, Record<string, Frag>> }
type Entry = Lecture & { type_id?: string; noStamp?: boolean; lecture?: Lecture | null }

const DIR = path.resolve(__dirname, '..')
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))
const files = (d: string, end: string) => fs.readdirSync(path.join(DIR, d)).filter((f) => f.endsWith(end)).map((f) => path.join(DIR, d, f))
const flat = (s: string) => s.replace(/\s+/g, '')
const SAY = sayTable.say as Record<string, string>
const FORMS = Object.entries(SAY).filter(([b]) => b !== '기타').map(([, v]) => v)

const traps = new Map<string, Map<string, string | null>>()
for (const e of ACTIVE_OVERLAY)
  if (e.field === 'choice_analysis') traps.set(e.item_id, new Map((e.value as { n: number; trap?: string | null }[]).map((c) => [String(c.n), c.trap ?? null])))

const itemFiles = files('items', '.json')
const typeOf = new Map<string, string | undefined>()
for (const f of itemFiles) for (const [id, x] of Object.entries(read(f).items as Record<string, Entry>)) typeOf.set(id, x.type_id)

function mismatches(id: string, lec: Lecture): string[] {
  const out: string[] = []
  if (typeOf.get(id) === 'R-GRAMMAR') return out
  for (const [n, kinds] of Object.entries(lec.lures ?? {})) {
    const branch = trapLabel(traps.get(id)?.get(n))
    if (!branch || branch === '기타') continue
    for (const [kind, f] of Object.entries(kinds)) {
      const text = flat(f.cues.flatMap((c) => c.s.filter((x): x is string => typeof x === 'string')).join(' '))
      const said = FORMS.filter((v) => text.includes(flat(v)))
      if (said.length !== 1 || said[0] !== SAY[branch]) out.push(`${id} ${n}번 ${kind}: 도장 「${SAY[branch]}」 · 강의 「${said.join(' · ') || '없음'}」`)
    }
  }
  return out
}

describe('오답 강의가 부르는 이름 = 화면 도장', () => {
  it('문항 강의', () => {
    const bad = itemFiles.flatMap((f) => Object.entries(read(f).items as Record<string, Entry>).flatMap(([id, x]) => (x.lecture && !x.noStamp ? mismatches(id, x.lecture) : [])))
    expect(bad).toEqual([])
  })
  it('묶음 강의', () => {
    const bad = files('bundles', '.lecture.json').flatMap((f) => {
      if (read(f.replace('.lecture.json', '.json')).noStamp === true) return []
      return Object.entries(read(f).items as Record<string, Entry>).flatMap(([id, x]) => mismatches(id, x.lecture ?? x))
    })
    expect(bad).toEqual([])
  })
})

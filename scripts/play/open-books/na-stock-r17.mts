// scripts/play/open-books/na-stock-r17.mts
// 열리는 책 17차 지시 4 — 구간 나(섬 2~3 · 최소 40) 재고를 「개발 열림」 기준으로 지금 · 섬 2·3 자체 이야기 57편(오늘 열린 10 + 낭독 대기 47)이 다 열린 뒤로 다시 센다.
// 읽기만: DB 는 SELECT(supabase-js select)만, 대기열(queue.json)은 파일 읽기만, TTS·쓰기·커밋 없음. 결과 파일 둘(--out-json · --out-md)만 쓴다.
// 정의(앱과 같은 함수 — 이 worktree apps/web 의 band-stock / band-stock-server 를 그대로 부른다):
//   개발 열림 = devOpenOf(loadStockBooks()) · 구간 나 = groups 에 '나'(꾸러미 elements.level 2~3) · 앱이 고를 수 있음 = devOpenForIsland(섬 2: 쓰임 '1-2' · 섬 3: 쓰임 '3-4').
//   열린 뒤 가정 = 57편의 또렷한 벌이 모든 문장에 갖춰짐(narration clearDone=sentences · 관문 사유 'narration.clear_all' 제거) — 나머지 관문 사유는 그대로 둔다(남으면 표에 적는다).
//   16차 「8」 = 15차 listen-threshold.json books_rows 의 base_island 2·3(쪽 글 있는 575권을 코스 낱말로 처음 읽히는 섬에 놓은 「가진 책」 셈 · 개발 열림 아님)을 다시 읽어 재현한다.
// 실행(이 worktree apps/web 에서): node --env-file=<.env.local> --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json
//   ../scripts/play/open-books/na-stock-r17.mts --own57 <txt> --queue <queue.json> --out-json <json> --out-md <md> [--now <ISO>]
// 시각은 주입한다(로직 안에서 시계를 읽지 않음) — 기본 2026-12-24T00:00:00Z, 파일 머리에 적기만 한다.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { devUsageBands } from '../../../apps/web/src/lib/play-content/storyweaver-usage'
import { BANDS, devOpenOf, devOpenForIsland, unmet, type StockBook, type DevOpenBook } from '../../../apps/web/src/lib/play-factory/band-stock'

const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const now = new Date(val('now') ?? '2026-12-24T00:00:00Z')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const sha = (p: string) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const readIds = (p: string) => fs.readFileSync(p, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)

// ── 입력
const OWN57 = need('own57'), QUEUE = need('queue')
const UNITS_FILE = path.resolve(HERE, '../own-stories/unit-fit-steps-isl23.json')
const R15_LT = path.resolve(HERE, 'reviews/r15/listen-threshold.json')
const R16_N80 = path.resolve(HERE, 'reviews/r16/narration-80.json')
const R15_PUB27 = path.resolve(HERE, 'reviews/r15/publish-books-27.txt')
const own57 = readIds(OWN57)
if (own57.length !== 57 || new Set(own57).size !== 57) throw new Error(`own57 이 57개가 아니다 ${own57.length}`)
type UnitRow = { island: number; unitNo: number; unitInIsland: number; unit: string; title: string; courses: [number, number] }
const units = (JSON.parse(fs.readFileSync(UNITS_FILE, 'utf8')) as { units: UnitRow[] }).units
if (units.length !== 60 || units.filter((u) => u.island === 2).length !== 30) throw new Error('섬 2·3 유닛 60(30·30)이 아니다')
const unitOfCourse = (n: number) => units.find((u) => n >= u.courses[0] && n <= u.courses[1])?.unit ?? null
const lt = JSON.parse(fs.readFileSync(R15_LT, 'utf8')) as { books_rows: { id: string; title: string; narrated: boolean; base_island: number | null; base_open: number | null }[] }
const n80 = JSON.parse(fs.readFileSync(R16_N80, 'utf8')) as { assumptions: string[] }
const tenTitles = (n80.assumptions[0].match(/평가에만\((.*)\)\./)?.[1] ?? '').split(' · ').map((s) => s.trim())
if (tenTitles.length !== 10) throw new Error(`16차 가정의 10권 제목을 못 읽음 ${tenTitles.length}`)
const queue = JSON.parse(fs.readFileSync(QUEUE, 'utf8')) as { items: { id: string; lane: string; state: string; set?: string; kind?: string; book_id?: string; segments: { book_id?: string; kind?: string; key?: string }[] }[] }

// ── 1. 16차 「8」 재현(가진 책 · 코스 낱말 셈)
const r16Eight = lt.books_rows.filter((r) => r.base_island === 2 || r.base_island === 3)
  .map((r) => ({ id: r.id, title: r.title, island: r.base_island!, first_course: r.base_open, unit: r.base_open ? unitOfCourse(r.base_open) : null, narrated_r15: r.narrated }))

// ── DB 읽기
const stock = await loadStockBooks(db)
const byId = new Map(stock.map((b) => [b.bookId, b]))
const metaIds = [...new Set([...stock.filter((b) => b.island === 2 || b.island === 3).map((b) => b.bookId), ...own57, ...r16Eight.map((r) => r.id)])]
const meta = new Map<string, { title: string; source: string | null; own_unit: string | null; first_course: number | null }>()
for (let i = 0; i < metaIds.length; i += 100) {
  const { data, error } = await db.from('library_books').select('id,title,source,curation_metadata').in('id', metaIds.slice(i, i + 100))
  if (error || !data) throw new Error('library_books 를 읽지 못했다')
  for (const r of data as { id: string; title: string; source: string | null; curation_metadata: { own_story?: { unit?: string; first_course?: number } } | null }[]) {
    meta.set(r.id, { title: r.title, source: r.source, own_unit: r.curation_metadata?.own_story?.unit ?? null, first_course: r.curation_metadata?.own_story?.first_course ?? null })
  }
}
const ltById = new Map(lt.books_rows.map((r) => [r.id, r]))
/** 유닛 — 자체 이야기는 own_story.unit(쓰인 유닛), 그 밖은 15차 코스 셈 base_open 이 든 유닛(없으면 null). */
function unitOf(id: string): { unit: string | null; via: 'own_story' | 'r15_first_course' | 'none' } {
  const m = meta.get(id)
  if (m?.own_unit) return { unit: m.own_unit, via: 'own_story' }
  const r = ltById.get(id)
  if (r?.base_open) { const u = unitOfCourse(r.base_open); if (u) return { unit: u, via: 'r15_first_course' } }
  return { unit: null, via: 'none' }
}

// ── 10권 · 47권 나누기
const ten = tenTitles.map((t) => { const hit = own57.filter((id) => meta.get(id)?.title === t); return { title: t, id: hit.length === 1 ? hit[0] : null, hits: hit.length } })
if (ten.some((x) => !x.id)) throw new Error(`10권 중 own57 에서 하나로 안 잡히는 제목 ${JSON.stringify(ten.filter((x) => !x.id))}`)
const tenIds = new Set(ten.map((x) => x.id!))
const wait47 = own57.filter((id) => !tenIds.has(id))
if (wait47.length !== 47) throw new Error(`47 이 아니다 ${wait47.length}`)

// ── 지금(개발 열림)
const devNow = devOpenOf(stock)
const naOf = (open: DevOpenBook[]) => {
  const inNa = open.filter((b) => b.groups.includes('나'))
  const i2 = devOpenForIsland(open, 2), i3 = devOpenForIsland(open, 3)
  const reach = new Map([...i2, ...i3].map((b) => [b.bookId, b]))
  return { inNa, i2, i3, reach: [...reach.values()] }
}
const nowNa = naOf(devNow)

// ── 열린 뒤 가정 — 57편만 낭독(또렷한 벌) 완성 · narration.clear_all 사유만 뺀다
const own57Set = new Set(own57)
// A(낭독만) = 또렷한 벌만 채움 — 개발 발행(dev_gates)은 지금 그대로.
// B(주 · 「다 열리면」) = A + 그 관문으로 개발 발행(dev_gates 에 open.kind) — 오늘 열린 10권이 거친 것과 같은 마지막 단계.
const simulate = (publish: boolean): StockBook[] => stock.map((b) => {
  if (!own57Set.has(b.bookId)) return b
  const n = b.narration
  const narration = n ? { ...n, clearDone: n.sentences } : n
  const open = b.open ? { ...b.open, reasons: b.open.reasons.filter((r) => r !== 'narration.clear_all') } : b.open
  const devGates = publish && open && !(b.devGates ?? []).includes(open.kind) ? [...(b.devGates ?? []), open.kind] : b.devGates
  return { ...b, narration, devGates, ...(open ? { open: { ...open, ok: open.reasons.length === 0 } } : {}) }
})
const simA = simulate(false), simStock = simulate(true)
const afterA = naOf(devOpenOf(simA))
const simById = new Map(simStock.map((b) => [b.bookId, b]))
const devAfter = devOpenOf(simStock)
const afterNa = naOf(devAfter)
// 참고 C = B + 섬 3 유닛 자체 이야기의 쓰임 구간을 3-4 로 본 경우(지금 판정은 1-2 뿐이라 섬 3 아이에게 안 나옴) — 판정을 바꾸자는 것이 아니라 그 영향 크기.
const isl3Own = new Set(own57.filter((id) => (meta.get(id)?.own_unit ?? '').startsWith('i3-')))
const afterC = naOf(devAfter.map((b) => isl3Own.has(b.bookId) ? { ...b, usageBands: [...new Set([...b.usageBands, '3-4' as const])] } : b))

// ── 57편 한 권씩
const queuedClear = (id: string) => {
  let items = 0, segs = 0, blocked = 0
  for (const it of queue.items) {
    if (it.lane === 'test') continue
    const s = it.segments.filter((g) => g.book_id === id && /clear/.test(String(g.kind ?? it.kind ?? '')))
    if (!s.length) continue
    if (it.state === 'queued') { items++; segs += s.length } else if (it.state === 'blocked') blocked++
  }
  return { items, segs, blocked }
}
const ownRows = own57.map((id) => {
  const b = byId.get(id), s = simById.get(id)
  const m = meta.get(id)
  const reach2 = afterNa.i2.some((x) => x.bookId === id), reach3 = afterNa.i3.some((x) => x.bookId === id)
  return {
    id, title: m?.title ?? b?.title ?? null, part: tenIds.has(id) ? 'opened10' : 'wait47', level: b?.island ?? null, unit: unitOf(id).unit,
    narration_now: b?.narration ?? null, usage_bands: b ? devUsageBands(b.usage) : [],
    dev_gates: b?.devGates ?? [], status: b?.status ?? null,
    unmet_now: b ? unmet(b, 'dev') : ['missing'], reasons_now: b?.open?.reasons ?? [],
    unmet_after: s ? unmet(s, 'dev') : ['missing'], reasons_after: s?.open?.reasons ?? [],
    open_now: nowNa.reach.some((x) => x.bookId === id), in_na_now: nowNa.inNa.some((x) => x.bookId === id),
    open_after_reach: reach2 || reach3, reach_island: reach2 && reach3 ? '2·3' : reach2 ? '2' : reach3 ? '3' : null,
    in_na_after: afterNa.inNa.some((x) => x.bookId === id),
    queue_clear: queuedClear(id),
  }
})

// ── 유닛별 표
const unitCount = (list: DevOpenBook[]) => { const c = new Map<string, number>(); const none: string[] = []; for (const b of list) { const u = unitOf(b.bookId).unit; if (u) c.set(u, (c.get(u) ?? 0) + 1); else none.push(b.bookId) } return { c, none } }
const uNow = unitCount(nowNa.reach), uAfter = unitCount(afterNa.reach)
const unitRows = units.map((u) => ({ island: u.island, unit: u.unit, label: `${u.island}-${u.unitInIsland}`, title: u.title, courses: u.courses, now: uNow.c.get(u.unit) ?? 0, after: uAfter.c.get(u.unit) ?? 0, own57_in_unit: ownRows.filter((r) => r.unit === u.unit).length }))
const NA = BANDS.find((d) => d.key === 'na')!
const afterN = afterNa.reach.length, short = Math.max(0, NA.min - afterN)
// 채우는 차례 — 열린 뒤 0권 유닛 먼저(섬 2 → 섬 3 · 코스 차례), 그다음 1권 유닛(같은 차례). 한 유닛에 한 권씩 모자란 수만큼.
const zeroUnits = unitRows.filter((u) => u.after === 0)
const oneUnits = unitRows.filter((u) => u.after === 1)
const fillOrder = [...zeroUnits, ...oneUnits].slice(0, short).map((u, i) => ({ order: i + 1, unit: u.unit, label: u.label, title: u.title, after: u.after, add: 1 }))

const describe = (b: DevOpenBook) => ({ id: b.bookId, title: b.title, level: b.island, usage_bands: b.usageBands, kind: b.kind, unit: unitOf(b.bookId).unit, unit_via: unitOf(b.bookId).via, own57: own57Set.has(b.bookId) ? (tenIds.has(b.bookId) ? 'opened10' : 'wait47') : null })
const outsideUsage = (x: ReturnType<typeof naOf>) => x.inNa.filter((b) => !x.reach.some((r) => r.bookId === b.bookId)).map(describe)
// 나 밖에서 섬 2·3 아이에게 쓰임이 맞는데 level 이 2·3 이 아닌 개발 열림 책(앱은 구간이 달라 고르지 않음 — 참고)
const levelOutside = devAfter.filter((b) => !b.groups.includes('나') && (b.usageBands.includes('1-2') || b.usageBands.includes('3-4'))).map(describe)

const inputs = [
  { path: OWN57, sha256: sha(OWN57) }, { path: QUEUE, sha256: sha(QUEUE) }, { path: UNITS_FILE, sha256: sha(UNITS_FILE) },
  { path: R15_LT, sha256: sha(R15_LT) }, { path: R16_N80, sha256: sha(R16_N80) }, { path: R15_PUB27, sha256: sha(R15_PUB27) },
]
const out = {
  made_with: 'scripts/play/open-books/na-stock-r17.mts — loadStockBooks · devOpenOf · devOpenForIsland(이 worktree apps/web) · 읽기만',
  now: now.toISOString(),
  inputs,
  basis: {
    r16_eight: '16차 「나 8」 = 15차 listen-threshold.json books_rows 의 base_island 2·3 — 쪽 글 있는 575권을 코스 낱말 셈(섬 1~3 읽어 주기 95% · 혼자 98%)으로 처음 읽히는 섬에 놓은 「가진 책」 수. 낭독·쓰임·관문(개발 열림)과 무관. 585권 18 = 같은 셈에 오늘 쪽 글 생긴 섬 2 이야기 10권을 더한 것.',
    dev_open: '개발 열림 = devOpenOf(loadStockBooks()) — 읽어 줄 책 관문(조건 일곱) 또는 그림 산책 관문 통과 + 그 관문 개발 발행(dev_gates).',
    na_group: '구간 나(그룹) = 개발 열림 중 groups 에 나(꾸러미 elements.level 2·3).',
    na_reach: '나 재고(이 보고의 주 수) = devOpenForIsland(섬2) ∪ devOpenForIsland(섬3) — 나 그룹이면서 쓰임 판정 구간에 1-2(섬 2) 또는 3-4(섬 3). 한 책은 한 번만.',
    after: '열린 뒤(주) = 57편(own57 = 오늘 열린 10 + 낭독 대기 47)의 또렷한 벌 모든 문장 완성 + 읽어 줄 책 관문 개발 발행(dev_gates — 오늘 10권이 거친 마지막 단계) 가정 · 관문 사유는 narration.clear_all 만 제거 · 다른 사유는 남김. 57편 밖 책은 지금 그대로. 낭독만 채운 경우(A)는 after_narration_only.',
    unit: '유닛 = 자체 이야기는 library_books.curation_metadata.own_story.unit · 그 밖은 15차 base_open 코스가 든 유닛(unit-fit-steps-isl23.json courses 범위) · 둘 다 없으면 미배정.',
    target: `나 최소 ${NA.min} · 쉬운 책 최소 ${NA.easyMin}(쉬움 판정은 앱 몫 — 여기서 재지 않음). 유닛별 목표는 정본에 없음 → 모자란 수를 열린 뒤 0권 유닛부터 한 권씩 배정(추천).`,
  },
  r16_eight: { count: r16Eight.length, island2: r16Eight.filter((r) => r.island === 2).length, island3: r16Eight.filter((r) => r.island === 3).length, books: r16Eight.map((r) => ({ ...r, dev_open_now: nowNa.reach.some((x) => x.bookId === r.id), in_na_group_now: nowNa.inNa.some((x) => x.bookId === r.id), level: byId.get(r.id)?.island ?? null })) },
  ten: ten.map((x) => ({ title: x.title, id: x.id })),
  stock_books: stock.length,
  now_counts: { dev_open_total: devNow.length, na_group: nowNa.inNa.length, na_reach: nowNa.reach.length, island2_pick: nowNa.i2.length, island3_pick: nowNa.i3.length, books: nowNa.reach.map(describe), na_group_outside_usage: outsideUsage(nowNa), unit_unassigned: uNow.none },
  after_narration_only: { na_reach: afterA.reach.length, island2_pick: afterA.i2.length, island3_pick: afterA.i3.length, note: '낭독만 채우고 개발 발행 전 — 관문 gate 남음' },
  after_if_isl3_usage_34: { na_reach: afterC.reach.length, island2_pick: afterC.i2.length, island3_pick: afterC.i3.length, isl3_own: isl3Own.size, note: '참고 — 섬 3 유닛 자체 이야기 쓰임 판정이 3-4 를 더 가진다면' },
  after_counts: { dev_open_total: devAfter.length, na_group: afterNa.inNa.length, na_reach: afterN, island2_pick: afterNa.i2.length, island3_pick: afterNa.i3.length, short, books: afterNa.reach.map(describe), na_group_outside_usage: outsideUsage(afterNa), unit_unassigned: uAfter.none },
  own57: ownRows,
  units: unitRows,
  zero_units_after: zeroUnits.map((u) => u.unit),
  fill_order: fillOrder,
  level_outside_usage_fit: levelOutside,
}
fs.writeFileSync(need('out-json'), JSON.stringify(out, null, 1) + '\n')

// ── md
const L: string[] = []
const ttl = (id: string) => meta.get(id)?.title ?? byId.get(id)?.title ?? id
L.push('# 구간 나 재고 — 17차 지시 4(읽기만)', '', `만든 것: \`scripts/play/open-books/na-stock-r17.mts\` · 시각 주입 ${now.toISOString()} · 결과 \`reviews/r17/na-stock.json\``, '')
L.push('## 요약', '')
L.push(`- 16차 「나 8」 재현: 15차 575권 코스 셈 base_island 2·3 = **${r16Eight.length}권**(섬2 ${out.r16_eight.island2} · 섬3 ${out.r16_eight.island3}) — 「가진 책」(쪽 글 · 코스 낱말로 읽힘) 기준이지 개발 열림이 아니다. 이 8권 중 지금 개발 열림 나 재고에 든 책 ${out.r16_eight.books.filter((b) => b.dev_open_now).length}권.`)
L.push(`- **지금(개발 열림)**: 나 재고 **${nowNa.reach.length}권**(섬2 고름 ${nowNa.i2.length} · 섬3 고름 ${nowNa.i3.length}) · 나 그룹 전체 ${nowNa.inNa.length}(쓰임 구간이 섬 2·3 밖이라 못 고르는 ${out.now_counts.na_group_outside_usage.length}).`)
L.push(`- **57편 다 열린 뒤**: 나 재고 **${afterN}권**(섬2 고름 ${afterNa.i2.length} · 섬3 고름 ${afterNa.i3.length}) · 나 그룹 ${afterNa.inNa.length}. 최소 ${NA.min} 대비 ${short ? `**${short}권 모자람**` : '채움'}.`)
L.push(`- 낭독만 채우고 개발 발행 전(A): 나 재고 ${out.after_narration_only.na_reach}권 — 47편은 지금 dev_gates 가 비어 관문(gate)이 남는다. 위 「열린 뒤」는 개발 발행까지 한 경우(B).`)
L.push(`- **섬 3 아이에게 고를 책 ${afterNa.i3.length}권**: 섬 3 유닛 자체 이야기 ${isl3Own.size}편의 쓰임 판정이 1-2 뿐이라 devOpenForIsland(3)(쓰임 3-4)에 안 든다 — 이 책들은 섬 2 아이 쪽으로만 나온다. 3-4 를 가졌다면(참고 C) 섬2 ${afterC.i2.length} · 섬3 ${afterC.i3.length}.`)
L.push(`- 57편 = 오늘 열린 10 + 낭독 대기 47(own57.txt 57 − 16차 가정 10 제목). 57편 중 열린 뒤 나 재고에 드는 책 ${ownRows.filter((r) => r.open_after_reach).length} · 안 드는 책 ${ownRows.filter((r) => !r.open_after_reach).length}.`)
L.push(`- 열린 뒤 0권 유닛 ${zeroUnits.length}개 / 60 (섬2 ${zeroUnits.filter((u) => u.island === 2).length} · 섬3 ${zeroUnits.filter((u) => u.island === 3).length}).`, '')
L.push('## 기준', '', ...Object.entries(out.basis).map(([k, v]) => `- ${k}: ${v}`), '')
L.push('## 입력 · sha256', '', '| 파일 | sha256 |', '|---|---|', ...inputs.map((x) => `| \`${x.path}\` | \`${x.sha256}\` |`), '')
L.push('## 16차 「8」(15차 575권 코스 셈)', '', '| 제목 | 섬 | 처음 코스 | 유닛 | 꾸러미 level | 지금 개발 열림 나 |', '|---|---:|---:|---|---:|---|')
for (const b of out.r16_eight.books) L.push(`| ${b.title} | ${b.island} | ${b.first_course ?? '—'} | ${b.unit ?? '—'} | ${b.level ?? '—'} | ${b.dev_open_now ? '예' : b.in_na_group_now ? '그룹만(쓰임 밖)' : '아니오'} |`)
L.push('')
const bookTable = (title: string, list: ReturnType<typeof describe>[]) => { L.push(`### ${title} — ${list.length}권`, '', '| 제목 | level | 쓰임 구간 | 유닛 | 57편 |', '|---|---:|---|---|---|'); for (const b of list) L.push(`| ${b.title} | ${b.level ?? '—'} | ${b.usage_bands.join(',') || '—'} | ${b.unit ?? '—'}${b.unit_via === 'r15_first_course' ? ' (코스 셈)' : ''} | ${b.own57 ?? ''} |`); L.push('') }
L.push('## 지금 · 열린 뒤 책 목록', '')
bookTable('지금 나 재고', out.now_counts.books)
if (out.now_counts.na_group_outside_usage.length) bookTable('지금 나 그룹이지만 쓰임 구간 밖(못 고름)', out.now_counts.na_group_outside_usage)
bookTable('열린 뒤 나 재고', out.after_counts.books)
if (out.after_counts.na_group_outside_usage.length) bookTable('열린 뒤 나 그룹이지만 쓰임 구간 밖(못 고름)', out.after_counts.na_group_outside_usage)
if (levelOutside.length) bookTable('참고: 개발 열림 · 쓰임 1-2/3-4 이지만 level 이 2·3 아님(나 밖)', levelOutside)
L.push('## 57편 한 권씩', '', '| 묶음 | 제목 | level | 유닛 | 쓰임 구간 | 또렷한 벌 지금 | 대기열 clear(요청·조각·막힘) | 지금 미충족 | 열린 뒤 미충족 | 열린 뒤 고르는 섬 |', '|---|---|---:|---|---|---|---|---|---|---|')
for (const r of ownRows) L.push(`| ${r.part === 'opened10' ? '열린 10' : '대기 47'} | ${r.title} | ${r.level ?? '—'} | ${r.unit ?? '—'} | ${r.usage_bands.join(',') || '—'} | ${r.narration_now ? `${r.narration_now.clearDone}/${r.narration_now.sentences}` : '—'} | ${r.queue_clear.items}·${r.queue_clear.segs}·${r.queue_clear.blocked} | ${r.unmet_now.join(',') || '없음'} | ${r.unmet_after.join(',') || '없음'}${r.reasons_after.length ? ` (${r.reasons_after.join(',')})` : ''} | ${r.reach_island ?? '안 듦'} |`)
L.push('')
L.push('## 유닛별(섬 2·3 · 60유닛)', '', '| 유닛 | id | 제목 | 지금 | 열린 뒤 | 57편 중 이 유닛 |', '|---|---|---|---:|---:|---:|')
for (const u of unitRows) L.push(`| ${u.label} | \`${u.unit}\` | ${u.title} | ${u.now} | ${u.after}${u.after === 0 ? ' ✗' : ''} | ${u.own57_in_unit} |`)
L.push(`| | | **합** | ${unitRows.reduce((a, u) => a + u.now, 0)} | ${unitRows.reduce((a, u) => a + u.after, 0)} | ${unitRows.reduce((a, u) => a + u.own57_in_unit, 0)} |`, '')
if (uAfter.none.length) L.push(`- 유닛 미배정(열린 뒤 나 재고 중): ${uAfter.none.map(ttl).join(' · ')}`, '')
L.push('## 모자람 · 채우는 차례(추천 · 새 책은 만들지 않음)', '')
if (!short) L.push(`- 열린 뒤 ${afterN}권으로 최소 ${NA.min} 을 채운다. 다만 0권 유닛 ${zeroUnits.length}개는 아래와 같다(재고 수 조건 밖 · 참고).`, '', ...zeroUnits.map((u) => `- ${u.label} ${u.title} (\`${u.unit}\`)`), '')
else {
  L.push(`- 모자람 **${short}권** = ${NA.min} − ${afterN}. 유닛별 최소 권수는 정본에 없어, 열린 뒤 0권 유닛(섬 2 → 섬 3 · 코스 차례)부터 한 권씩, 0권이 다 차면 1권 유닛 차례로 배정했다.`, '')
  L.push('| 차례 | 유닛 | id | 제목 | 열린 뒤 | 더할 권수 |', '|---:|---|---|---|---:|---:|')
  for (const f of fillOrder) L.push(`| ${f.order} | ${f.label} | \`${f.unit}\` | ${f.title} | ${f.after} | ${f.add} |`)
  L.push('', `- 0권 유닛 전체(${zeroUnits.length}): ${zeroUnits.map((u) => u.label).join(' · ')}`, '')
}
L.push('## 주의', '',
  '- 중복: 57편 중 10권은 16차 「585권 18」의 +10 과 같은 책이고, 지금 이미 개발 열림이면 「지금」에도 들어 있다 — 열린 뒤 수는 책 id 합집합이라 두 번 세지 않는다.',
  '- 열린 뒤 가정은 낭독(또렷한 벌)만 채운다. 그 밖 관문 사유(질문·미리 만나기·글·그림 등)가 남은 책은 「열린 뒤 미충족」 칸에 있고 재고에 넣지 않았다.',
  '- 쓰임 구간이 섬 2·3 아이 쓰임(1-2 · 3-4)이 아닌 나 그룹 책은 앱이 고르지 않아 주 수에서 뺐다(따로 표).',
  '- 유닛 배정: 자체 이야기는 쓰인 유닛, StoryWeaver 등은 15차 코스 셈의 처음 코스 유닛 — 앱이 유닛으로 책을 거르지는 않는다(앱은 섬·쓰임 구간만 본다). 유닛 표는 채우는 차례를 정하는 참고다.',
  `- 대기 47편: 대기열 clear 요청이 queued 로 있는 책 ${ownRows.filter((r) => r.part === 'wait47' && r.queue_clear.items > 0).length} · 없는 책 ${ownRows.filter((r) => r.part === 'wait47' && r.queue_clear.items === 0).map((r) => r.title).join(' · ') || '없음'}(대기열에서 clear 가 이미 done 이면 꾸러미 올리기만 남은 것). 꾸러미의 narration_v2 는 47편 모두 아직 비어 있다(낭독 상태 null).`,
  '- 쉬운 책 최소 10 은 앱 판정이라 재지 않았다. 학습 효과는 재지 않았다.')
fs.writeFileSync(need('out-md'), L.join('\n') + '\n')
console.log(JSON.stringify({ r16_eight: r16Eight.length, now: { reach: nowNa.reach.length, i2: nowNa.i2.length, i3: nowNa.i3.length, group: nowNa.inNa.length }, after: { reach: afterN, i2: afterNa.i2.length, i3: afterNa.i3.length, group: afterNa.inNa.length }, short, zero_units_after: zeroUnits.length, own_not_reach_after: ownRows.filter((r) => !r.open_after_reach).map((r) => [r.title, r.unmet_after, r.reasons_after]) }, null, 1))

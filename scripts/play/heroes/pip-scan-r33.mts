// scripts/play/heroes/pip-scan-r33.mts
// 33차 ④ (12-28 04:10 조율 4) — 첫 무리 넷(Pip · Tug · Fen · Zig) 가운데 아이가 누구를 골라도 섬 1~3 글이 어긋나지 않는지:
//   섬 1~3 조립 결과(buildIslandOne · buildLetterIsland · buildPhonicsIsland) · 섬 1~3 유닛 계획(curriculum-plan) · 섬 3 읽기책 초안 · 소풍/간식 이야기(stories.ts)
//   의 모든 글자 값을 경로와 함께 훑어 「Pip / 핍」 이름 · 핍을 가리키는 생김새·성별 말이 박힌 곳을 센다(읽기만 · 쓰기 = --out 파일 하나).
//   갈래: story(이야기 — 주인공 핍 그대로 둔다) · activity_guide(활동 안내) · meaning_scene(뜻 장면 문장·그림 설명) · title(유닛·읽기책 제목) · other.
// 실행(통합 워크트리 apps/web): node --tls-max-v1.2 <tsx> --tsconfig tsconfig.json <이 파일> --out <json>
import fs from 'node:fs'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { ISLAND3_READER_DRAFTS } from '@/lib/play-content/island3-readers.draft'
import { ISLAND3_READER_DRAFTS_12_15 } from '@/lib/play-content/island3-readers-12-15.draft'
import { PLAY_STORIES } from '@/lib/play-content/stories'

const args = process.argv.slice(2)
const out = args[args.indexOf('--out') + 1]
if (args.indexOf('--out') < 0 || !out) throw new Error('--out <json>')

// 이름 · 핍만 가리키는 말(핍의 · 핍이 · 핍과 …) · 핍의 생김새·성별(그가/그녀 · he/she 가 핍을 가리킬 때는 아래에서 문맥으로 본다).
const NAME = /\bPip\b|\bPIP\b|핍/
// 핍 = 분홍 아홀로틀 · 옆 아가미 깃 셋씩(components/kids/papercut/art/manifest.ts PipFigure) · 길잡이 그림은 조개 모자·작은 나침반(Moru.tsx).
const LOOK = /\b(he|him|his|she|her|pink|axolotl|gills?|shell hat|compass)\b|분홍|아홀로틀|아가미|조개 ?모자|나침반|그녀|그가|소년|소녀/i
type Hit = { source: string; path: string; island: number | null; unit: string | null; kind: string; text: string; name: boolean; look: string | null }
const hits: Hit[] = []
let scanned = 0

function kindOf(source: string, path: string): string {
  const p = path.toLowerCase()
  if (source === 'reader' || source === 'story' || /reader\.(pages|text)|story|book|pages\[/.test(p)) return 'story'
  if (/\.title$|reader\.title|\.name$/.test(p)) return 'title'
  if (/instruction|prompt|guide|hint|cue|help|ask|say(ko)?$|tip|coach|intro/.test(p)) return 'activity_guide'
  if (/sentence|scene|caption|description|alt|meaning|frame|line|example/.test(p)) return 'meaning_scene'
  return 'other'
}
function walk(v: unknown, path: string, source: string, island: number | null, unit: string | null) {
  if (typeof v === 'string') {
    scanned++
    const name = NAME.test(v)
    const lm = LOOK.exec(v)
    // 생김새·성별 말은 핍 이름이 같은 글에 있을 때만 「핍을 가리킨다」로 센다(다른 인물의 he/she 를 세지 않게).
    if (name) hits.push({ source, path, island, unit, kind: kindOf(source, path), text: v.slice(0, 240), name, look: lm ? lm[0] : null })
    return
  }
  if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`, source, island, unit)); return }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) {
    // 그림·소리 파일 주소는 글이 아니다
    if (/^(audio|image|src|file|url|instructionAudio|picture)$/.test(k) && typeof x === 'string') continue
    walk(x, path ? `${path}.${k}` : k, source, island, (v as { id?: unknown }).id && /^i\d-|^draft-|^u/.test(String((v as { id?: unknown }).id)) ? String((v as { id?: unknown }).id) : unit)
  }
}

const manifests: [number, ReturnType<typeof buildIslandOne>][] = [[1, buildIslandOne()], [2, buildLetterIsland()], [3, buildPhonicsIsland()]]
for (const [island, m] of manifests) walk(m, '', `island${island}_manifest`, island, null)
for (const u of CURRICULUM_UNITS) {
  const island = Number(/^i(\d)-/.exec(u.id)?.[1] ?? NaN)
  if (island >= 1 && island <= 3) walk(u, '', 'curriculum_plan', island, u.id)
}
for (const d of [...ISLAND3_READER_DRAFTS, ...ISLAND3_READER_DRAFTS_12_15]) walk(d, '', 'reader', 3, (d as { unitId?: string }).unitId ?? null)
for (const s of PLAY_STORIES) walk(s, '', 'story', 1, null)

// 화면 글(아이·보호자가 보거나 듣는 aria-label · 제목 · 버튼 글 · 그림 설명)에 박힌 핍 — 섬 1~3 화면을 그리는 컴포넌트·자료 파일을 글줄로 훑는다(주석·식별자·import 뺌).
const SCREEN_ROOTS = ['src/components/kids', 'src/app/kids']
const screen: { file: string; line: number; text: string; look: string | null }[] = []
const walkDir = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === '__tests__' ? [] : walkDir(`${d}/${e.name}`)) : /\.(tsx?|json)$/.test(e.name) ? [`${d}/${e.name}`] : [])
// 조각 목록(manifest.ts · index.ts)은 개발 메모라 화면 글이 아니다.
for (const root of SCREEN_ROOTS) for (const f of walkDir(root).filter((x) => !/papercut\/art\/(manifest|index)\.ts$/.test(x))) {
  fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((ln, i) => {
    const t = ln.trim()
    if (/^(\/\/|\*|\/\*|import )/.test(t)) return
    // 따옴표·백틱 안의 글 조각 가운데 핍 이름이 있는 것만(PipFigure 같은 식별자는 따옴표 밖이라 빠진다 · 'PipFigure' 문자열 이름도 뺀다)
    for (const m of t.matchAll(/(['"`])((?:(?!\1).)*)\1/g)) {
      const s = m[2]
      if (!NAME.test(s) || /^[A-Za-z]+$/.test(s) || /^(pip|pipOpen|handedToPip)/.test(s) || /^[a-z-]+(\s[a-z-]+)*$/.test(s)) continue
      if (/^(pc|ph|pm|gm|kids|guide|pt)-/.test(s)) continue
      screen.push({ file: f.replace(/^src\//, 'apps/web/src/'), line: i + 1, text: s.slice(0, 200), look: LOOK.exec(s)?.[0] ?? null })
    }
  })
}

// 같은 글이 조립 결과 여러 곳(과정 · 활동)에 겹쳐 들어간다 — 글 단위로도 센다.
const uniq = new Map<string, Hit & { places: number }>()
for (const h of hits) { const k = `${h.kind}|${h.text}`; const cur = uniq.get(k); if (cur) cur.places++; else uniq.set(k, { ...h, places: 1 }) }
const list = [...uniq.values()]
const count = (xs: { kind: string }[]) => Object.fromEntries(['story', 'title', 'activity_guide', 'meaning_scene', 'other'].map((k) => [k, xs.filter((x) => x.kind === k).length]))
const doc = {
  made: '2026-12-28 33차(04:10 조율 4)', scanned_strings: scanned,
  rule: '이름 = Pip/PIP/핍 · 생김새·성별 = 같은 글 안의 he/she/his/her·그가/그녀·소년/소녀·아기 새·부리·날개 등(핍 이름이 있는 글만)',
  places: count(hits), texts: count(list), look_texts: list.filter((x) => x.look).length,
  keep_story: '이야기(story)는 주인공 핍 그대로 — 아래 to_implementation 에서 뺀다',
  to_implementation: list.filter((x) => x.kind !== 'story').sort((a, b) => a.kind.localeCompare(b.kind) || (a.island ?? 0) - (b.island ?? 0) || a.path.localeCompare(b.path)),
  screen_strings: { count: screen.length, look: screen.filter((x) => x.look).length, items: screen },
  story: list.filter((x) => x.kind === 'story').map(({ text, ...r }) => ({ ...r, text: text.slice(0, 120) })),
}
fs.writeFileSync(out, JSON.stringify(doc, null, 1) + '\n')
console.log(JSON.stringify({ scanned, places: doc.places, texts: doc.texts, look_texts: doc.look_texts, look_story: list.filter((x) => x.kind === 'story' && x.look).map((x) => x.text.slice(0, 80)), screen: screen.length, screen_look: screen.filter((x) => x.look).length }))

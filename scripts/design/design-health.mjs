// scripts/design/design-health.mjs
//
// 디자인 체계의 파편화를 숫자로 잰다 — 「디자인이 왜 좋아지지 않는가」의 기계 측정 축.
// 실행: node scripts/design/design-health.mjs [--json <출력.json>] [--check <기준선.json>]
//   --check: 기준선보다 나빠진 지표가 있으면 exit 1 (래칫 — 줄이는 것은 언제나 허용, 늘리는 것만 막는다)
//
// 재는 것(apps/web/src, 테스트·스토리 제외):
//   hexLiterals       화면 코드(tsx/ts/css)의 #rgb/#rrggbb 리터럴 — 토큰 밖에서 색을 새로 짓는 횟수
//   arbitraryFontSize text-[Npx] 류 임의 글자 크기의 서로 다른 값 수 — 타입 스케일 이탈
//   arbitraryRadius   rounded-[…] 임의 모서리의 서로 다른 값 수
//   arbitrarySpacing  p/m/gap/space-[…px] 임의 간격의 서로 다른 값 수
//   importantRules    CSS 의 !important 수 — 덮어쓰기 싸움의 흔적
//   overrideCss       화면별 덮어쓰기 스타일 파일(*-reference.css · skins 밖 전역 덮개) 수와 줄 수
//   fontFamilies      font-family 에 등장하는 서로 다른 서체 이름 수
//   canonDirectives   DESIGN.md 의 날짜 붙은 지시 문단 수 — 정본이 규칙이 아니라 사건 기록으로 쌓였는지
//   canonReferences   DESIGN.md 가 기준으로 지목한 외부 참조 사이트 수
//
// 측정은 정적이며 화면 품질 자체를 판정하지 않는다. 시각 비교는 docs/design/compare/platform-benchmark.md 가 맡는다.

import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SRC = join(ROOT, 'apps/web/src')
const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null)

const SKIP_DIR = /(^|[\\/])(__tests__|__mocks__|test|tests|stories|\.vitest-css)([\\/]|$)/
const SKIP_FILE = /\.(test|spec|stories)\.[cm]?[jt]sx?$/

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    const rel = relative(ROOT, p)
    if (SKIP_DIR.test(rel)) continue
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (/\.(tsx|ts|css)$/.test(name) && !SKIP_FILE.test(name)) out.push(p)
  }
  return out
}

export const AREAS = {
  play: /\/(kids|play|everyen)\//i,
  admin: /\/admin\//,
  csat: /\/csat/,
}
export function areaOf(rel) {
  for (const [name, re] of Object.entries(AREAS)) if (re.test(rel)) return name
  return 'learner'
}

export function measure(root = ROOT) {
  const files = walk(join(root, 'apps/web/src'))
  const byArea = {}
  let hexLiterals = 0
  let importantRules = 0
  const fontSizes = new Set()
  const radii = new Set()
  const spacing = new Set()
  const families = new Set()
  const hexByFile = new Map()
  const overrideCss = []
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    const rel = relative(root, file).replaceAll('\\', '/')
    // Comments carry measured reference values on purpose; count only code.
    const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
    const hex = code.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])/g) ?? []
    if (hex.length) { hexLiterals += hex.length; hexByFile.set(rel, hex.length) }
    const area = (byArea[areaOf(rel)] ??= { files: 0, hexLiterals: 0, fontSizes: new Set(), important: 0 })
    area.files += 1
    area.hexLiterals += hex.length
    if (file.endsWith('.css')) area.important += (code.match(/!important/g) ?? []).length
    for (const m of code.matchAll(/\btext-\[(\d+(?:\.\d+)?(?:px|rem))\]/g)) { fontSizes.add(m[1]); area.fontSizes.add(m[1]) }
    for (const m of code.matchAll(/\bfont-size:\s*([0-9.]+(?:px|rem))/g)) { fontSizes.add(m[1]); area.fontSizes.add(m[1]) }
    for (const m of code.matchAll(/\brounded(?:-[a-z]{1,2})?-\[([^\]]+)\]/g)) radii.add(m[1])
    for (const m of code.matchAll(/\b(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-\[(\d+(?:\.\d+)?px)\]/g)) spacing.add(m[1])
    if (file.endsWith('.css')) {
      importantRules += (code.match(/!important/g) ?? []).length
      for (const m of code.matchAll(/font-family:\s*([^;}]+)/g)) {
        for (const f of m[1].replace(/var\(--[\w-]+,?/g, '').replaceAll(')', '').split(',')) {
          const name = f.replace('!important', '').trim().replace(/^['"]|['"]$/g, '')
          if (name && !name.startsWith('var(') && !/^(serif|sans-serif|monospace|system-ui|inherit|ui-[a-z-]+|-apple-system)$/.test(name)) families.add(name)
        }
      }
      if (/-reference\.css$/.test(rel)) overrideCss.push({ file: rel, lines: text.split('\n').length })
    }
  }
  const canonPath = join(root, 'DESIGN.md')
  const canon = existsSync(canonPath) ? readFileSync(canonPath, 'utf8') : ''
  const canonDirectives = (canon.match(/\(20\d\d-\d\d-\d\d[^)]*\)|20\d\d-\d\d-\d\d (?:사용자|최신)/g) ?? []).length
  const canonReferences = new Set((canon.match(/https?:\/\/[^\s)\]]+/g) ?? []).map((u) => new URL(u).host.replace(/^www\./, ''))).size
  const topHex = [...hexByFile].sort((a, b) => b[1] - a[1]).slice(0, 10)
  return {
    files: files.length,
    hexLiterals,
    arbitraryFontSize: fontSizes.size,
    arbitraryRadius: radii.size,
    arbitrarySpacing: spacing.size,
    importantRules,
    overrideCss: { count: overrideCss.length, lines: overrideCss.reduce((s, f) => s + f.lines, 0) },
    fontFamilies: families.size,
    canonDirectives,
    canonReferences,
    byArea: Object.fromEntries(Object.entries(byArea).sort().map(([k, v]) => [k, { files: v.files, hexLiterals: v.hexLiterals, arbitraryFontSize: v.fontSizes.size, importantRules: v.important }])),
    detail: { topHex, fontSizes: [...fontSizes].sort((a, b) => parseFloat(a) - parseFloat(b)), families: [...families].sort(), overrideCss },
  }
}

// The main platform (learner · admin · csat) is held to its baseline. Play is measured and reported but
// not ratcheted yet: its painted scene CSS is still being produced (docs/design/root-cause-20261214.md §4).
export const RATCHET_AREAS = ['learner', 'admin', 'csat']
export const RATCHET_KEYS = ['hexLiterals', 'arbitraryFontSize', 'importantRules']

/** Ratchet keys that got worse than the baseline, as `area.key before→after` strings. */
export function regressions(result, baseline) {
  const worse = []
  for (const area of RATCHET_AREAS) {
    const now = result.byArea?.[area]
    const before = baseline.byArea?.[area]
    if (!now || !before) continue
    for (const key of RATCHET_KEYS) if (now[key] > before[key]) worse.push(`${area}.${key} ${before[key]} → ${now[key]}`)
  }
  return worse
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = measure()
  const out = arg('--json')
  if (out) writeFileSync(resolve(out), JSON.stringify(result, null, 2) + '\n')
  const { detail, ...summary } = result
  console.log(JSON.stringify(summary, null, 2))
  const base = arg('--check')
  if (base) {
    const before = JSON.parse(readFileSync(resolve(base), 'utf8'))
    const worse = regressions(result, before)
    if (worse.length) {
      for (const line of worse) console.error(`design-health: ${line} (늘어남)`)
      process.exit(1)
    }
    console.log('design-health: 기준선보다 나빠진 지표 없음')
  }
}

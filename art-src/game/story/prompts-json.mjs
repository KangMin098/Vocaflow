// art-src/game/story/prompts-json.mjs
// 8회차 ChatGPT 탭이 읽는 차례표 story/_prompts8.json 을 만든다 — 다시 그릴 쪽 13 + 새 열 편 63.
// 항목: { id, sid, n, text, prompt(고침 없는 바탕), refs(첨부 순서), k0(이 회차 첫 시도 번호), masterOf(이 쪽이 원화 원본이면 낱말) }
// k0: 7회차에 통과한 쪽은 기존 시도 번호 다음부터(판정 파일·시도 그림을 덮지 않는다). 새 쪽은 1.
// 차례: 새 원화의 원본 쪽 먼저 → 원화가 필요 없는 쪽 → 원화를 쓰는 쪽(탭은 원화가 없으면 그 쪽을 다음 바퀴로 미룬다).
// 사용(art-src/game 에서): node story/prompts-json.mjs  · 재실행 안전(덮어씀)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { refs8, storyPrompt8 } from './story-r8.mjs'
import { pageId, ALL_PAGES, ALL_MASTERS as MASTERS, isR8 } from './story-prompts.mjs'
import { listText } from './story-r13-lists.mjs' // 13회차 규칙 1: 그리기 전 목록을 프롬프트 끝에(판정도 같은 목록)
// 9회차: `--round 9` 이면 새 형식 쪽(8·9회차) 가운데 아직 통과 판정이 없는 쪽만 _prompts9.json 으로(같은 책은 쪽 차례대로)
const R9 = process.argv.includes('--round') && process.argv[process.argv.indexOf('--round') + 1] === '9'
const OUT = R9 ? '_prompts9.json' : '_prompts8.json'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const judged = fs.readdirSync(path.join(GAME, 'judge'))
// 이미 만든 차례표의 k0 는 지킨다(진행 중 장면을 고쳐 다시 만들 때 시도 번호가 밀리지 않게)
const prevK0 = (() => { try { return Object.fromEntries(JSON.parse(fs.readFileSync(path.join(HERE, OUT), 'utf8')).map((x) => [x.id, x.k0])) } catch { return {} } })()

const passedJ = (sid, n) => judged.some((f) => f.startsWith(`story-${sid}-p${n}-r`) && Object.entries(JSON.parse(fs.readFileSync(path.join(GAME, 'judge', f), 'utf8'))).some(([x, v]) => x !== '_meta' && v?.verdict === 'pass'))
// `--only id,id` 이면 그 쪽만(이미 통과한 쪽도 다시 그림 — k0 는 기존 시도 다음 번호)
// 11회차 `--wip`: 시도 그림을 story/_wip/<sid>/ 에 두게 한다(항목 adir) — 통과 쪽 폴더에 작업 중 그림이 섞이지 않게
const WIP = process.argv.includes('--wip')
const ONLY = process.argv.includes('--only') ? new Set(process.argv[process.argv.indexOf('--only') + 1].split(',')) : null
const SRC = ALL_PAGES.filter(isR8).filter((p) => (ONLY ? ONLY.has(pageId(p)) : !R9 || !passedJ(p[0], p[2])))
const items = SRC.map((p) => {
  const [sid, , n, text, , masters = []] = p
  const dirs = [path.join(HERE, sid), path.join(HERE, '_wip', sid)]
  const ks = [
    ...judged.map((f) => f.match(new RegExp(`^story-${sid}-p${n}-r(\\d+)(\\.small)?\\.json$`))),
    ...dirs.flatMap((dir) => (fs.existsSync(dir) ? fs.readdirSync(dir) : []).map((f) => f.match(new RegExp(`^p${n}\\.r(\\d+)\\.png$`)))),
  ].filter(Boolean).map((m) => Number(m[1]))
  const masterOf = Object.entries(MASTERS).find(([, m]) => !m.frozen && m.from === `${sid}/p${n}`)?.[0] ?? null
  return { id: pageId(p), sid, n, text, prompt: storyPrompt8(p) + listText(sid, n), refs: refs8(p), k0: (ONLY ? undefined : prevK0[pageId(p)]) ?? Math.max(0, ...ks) + 1, masterOf, needs: masters.length, ...(WIP ? { adir: `story/_wip/${sid}` } : {}) }
})
const rank = (x) => (x.masterOf ? 0 : x.needs === 0 && !x.refs.some((r) => r.startsWith('story/unit-')) ? 1 : 2)
if (!R9) items.sort((a, b) => rank(a) - rank(b))
fs.writeFileSync(path.join(HERE, OUT), JSON.stringify(items, null, 2) + '\n')
console.log(`${OUT}: ${items.length} · 원화 원본 ${items.filter((x) => x.masterOf).length} · k0>1 ${items.filter((x) => x.k0 > 1).length}`)

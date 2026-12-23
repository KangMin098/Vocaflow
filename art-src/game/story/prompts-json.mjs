// art-src/game/story/prompts-json.mjs
// 8회차 ChatGPT 탭이 읽는 차례표 story/_prompts8.json 을 만든다 — 다시 그릴 쪽 13 + 새 열 편 63.
// 항목: { id, sid, n, text, prompt(고침 없는 바탕), refs(첨부 순서), k0(이 회차 첫 시도 번호), masterOf(이 쪽이 원화 원본이면 낱말) }
// k0: 7회차에 통과한 쪽은 기존 시도 번호 다음부터(판정 파일·시도 그림을 덮지 않는다). 새 쪽은 1.
// 차례: 새 원화의 원본 쪽 먼저 → 원화가 필요 없는 쪽 → 원화를 쓰는 쪽(탭은 원화가 없으면 그 쪽을 다음 바퀴로 미룬다).
// 사용(art-src/game 에서): node story/prompts-json.mjs  · 재실행 안전(덮어씀)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { R8_PAGES, MASTERS, refs8, storyPrompt8 } from './story-r8.mjs'
import { pageId } from './story-prompts.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const judged = fs.readdirSync(path.join(GAME, 'judge'))
// 이미 만든 차례표의 k0 는 지킨다(진행 중 장면을 고쳐 다시 만들 때 시도 번호가 밀리지 않게)
const prevK0 = (() => { try { return Object.fromEntries(JSON.parse(fs.readFileSync(path.join(HERE, '_prompts8.json'), 'utf8')).map((x) => [x.id, x.k0])) } catch { return {} } })()

const items = R8_PAGES.map((p) => {
  const [sid, , n, text, , masters = []] = p
  const dir = path.join(HERE, sid)
  const ks = [
    ...judged.map((f) => f.match(new RegExp(`^story-${sid}-p${n}-r(\\d+)\\.json$`))),
    ...(fs.existsSync(dir) ? fs.readdirSync(dir) : []).map((f) => f.match(new RegExp(`^p${n}\\.r(\\d+)\\.png$`))),
  ].filter(Boolean).map((m) => Number(m[1]))
  const masterOf = Object.entries(MASTERS).find(([, m]) => !m.frozen && m.from === `${sid}/p${n}`)?.[0] ?? null
  return { id: pageId(p), sid, n, text, prompt: storyPrompt8(p), refs: refs8(p), k0: prevK0[pageId(p)] ?? Math.max(0, ...ks) + 1, masterOf, needs: masters.length }
})
const rank = (x) => (x.masterOf ? 0 : x.needs === 0 && !x.refs.some((r) => r.startsWith('story/unit-')) ? 1 : 2)
items.sort((a, b) => rank(a) - rank(b))
fs.writeFileSync(path.join(HERE, '_prompts8.json'), JSON.stringify(items, null, 2) + '\n')
console.log(`_prompts8.json: ${items.length} · 원화 원본 ${items.filter((x) => x.masterOf).length} · k0>1 ${items.filter((x) => x.k0 > 1).length}`)

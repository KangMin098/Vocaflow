// art-src/game/tools/ledger.mjs
// 원장 — prompts.mjs(프롬프트) + judge/*.json(독립 판정, 회차 순) + 받은 파일을 합쳐 art-src/game/ledger.json 을 쓴다.
// judge 파일 형식: { "<id>": { "verdict": "pass"|"fail", "checks": {"1":"PASS",...}, "fix": null|"...", "note": "..." }, "_meta": { "judge": "...", "round": n } }
// retries.json: { "<id>": { "prompt"?: 마지막 시도 프롬프트, "override"?: "pass", "reason"?: "..." } } — override 는 여섯 판정이 모두 참일 때만 쓴다.
// 사용: node tools/ledger.mjs  → ledger.json 갱신 + 요약 출력
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ITEMS as BASE_ITEMS } from './prompts.mjs'
import { storyItems } from '../story/story-prompts.mjs'
import { ITEMS as I2_ITEMS } from '../I2/prompts.mjs'

// 7회차 ②: 이야기 쪽 그림(묶음 S)은 판정 통과한 쪽만 원장에 넣는다(story/manifest.json 기준)
// 15회차: 섬 2 첫 묶음(I2 — 상징물·섬 안 지도)도 같은 원장으로(앱 그림 목록에 넣으려고). 판정 파일 i2-*.json 그대로.
const ITEMS = [...BASE_ITEMS, ...I2_ITEMS.map((it) => ({ ...it, batch: 'I2', file: `I2/${it.id}.png` })), ...storyItems()]

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const judgeDir = path.join(GAME, 'judge')
const judgeFiles = fs.existsSync(judgeDir) ? fs.readdirSync(judgeDir).filter((f) => f.endsWith('.json') && !f.endsWith('.small.json')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : [] // batch4 < batch13(숫자 차례 — 글자 차례면 옛 판정이 마지막이 된다)
const rounds = judgeFiles.map((f) => ({ file: f, data: JSON.parse(fs.readFileSync(path.join(judgeDir, f), 'utf8')) }))
const extra = fs.existsSync(path.join(GAME, 'retries.json')) ? JSON.parse(fs.readFileSync(path.join(GAME, 'retries.json'), 'utf8')) : {}

const entries = ITEMS.map((it) => {
  // 다시 만든 그림은 <id>.rN.png 로 따로 받는다(원본은 시도 기록으로 남긴다). 판정 키도 <id>.rN — 같은 줄의 시도로 모은다.
  const keys = (data) => Object.keys(data).filter((k) => k === it.id || (k.startsWith(`${it.id}.r`) && /^\d+$/.test(k.slice(it.id.length + 2))))
  const judgements = rounds.flatMap((r) => keys(r.data).map((k) => ({ judge_file: r.file, judge: r.data._meta?.judge ?? null, attempt_file: k === it.id ? it.file : it.file.replace(/\.png$/, `.${k.split('.').pop()}.png`), ...r.data[k] })))
  const last = judgements[judgements.length - 1]
  // 쓰는 파일 = 마지막 판정을 받은 시도(통과면 그 시도가 정본). 판정 전이면 원래 이름.
  const accepted = last?.attempt_file ?? it.file
  const exists = fs.existsSync(path.join(GAME, accepted))
  const retry = extra[it.id] ?? null
  return {
    id: it.id,
    batch: it.batch,
    file: accepted,
    canonical_file: it.file,
    exists,
    tool: 'chatgpt-web (Chrome, 로그인된 ChatGPT 이미지 생성)',
    refs_attached: Array.isArray(it.refs) ? it.refs : it.refs === false ? [] : ['ref/ref-pip.png', 'ref/ref-island1.png', 'ref/ref-props.png'],
    prompt: retry?.prompt ?? it.prompt,
    attempts: Math.max(1, judgements.length),
    verdict: retry?.override ?? (last ? last.verdict : exists ? 'unjudged' : 'missing'),
    ...(retry?.override ? { override: { verdict: retry.override, reason: retry.reason, by: 'producer (판정자 이유가 여섯 판정 밖 — 투명하게 기록)' } } : {}),
    judgements,
  }
})
const ledger = {
  generated_at: new Date().toISOString(),
  canon: 'docs/vocaflow-2.0/PLAY_GAME_ART_DESIGN.md §7 (여섯 가지 판정)',
  note: '기준 그림(ref/)이 바뀌면 그 뒤 그림은 모두 다시 만든다.',
  entries,
}
fs.writeFileSync(path.join(GAME, 'ledger.json'), JSON.stringify(ledger, null, 2) + '\n')
const count = (v) => entries.filter((e) => e.verdict === v).length
console.log(`ledger: ${entries.length} · pass ${count('pass')} · fail ${count('fail')} · unjudged ${count('unjudged')} · missing ${count('missing')}`)
for (const e of entries.filter((e) => e.verdict !== 'pass')) console.log(`  ${e.verdict.padEnd(9)} ${e.id} (시도 ${e.attempts})`)

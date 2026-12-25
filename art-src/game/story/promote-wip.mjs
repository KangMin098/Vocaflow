// art-src/game/story/promote-wip.mjs
// 11회차 — 작업 중 폴더(story/_wip/<sid>/)에서 독립 판정을 통과한 쪽 그림을 책 폴더(story/<sid>/p<n>.png)로 옮긴다.
// 순서(어드민은 커밋된 그림만 가져간다): ① 이 스크립트로 옮김 → ② 옮긴 png·판정 JSON 을 커밋 → ③ manifest.mjs 로 webp·목록 갱신 → ④ 목록 커밋.
// 옮기는 조건: 그 쪽의 마지막 큰 판정(.small.json 제외)이 pass 이고 _wip/<sid>/p<n>.png 가 그 시도 그림과 같은 바이트.
// 시도 그림(pN.rK.png)은 _wip 에 남긴다(커밋하지 않음). 사용(art-src/game 에서): node story/promote-wip.mjs [--dry]
// 재실행 안전: 이미 같은 바이트면 건너뛴다. 원화는 옮기지 않는다(얼린 원화를 바꿀 쪽이 생기면 따로 정한다).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { ALL_MASTERS } from './story-prompts.mjs'
import { masterFile } from './story-r8.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const WIP = path.join(HERE, '_wip')
const dry = process.argv.includes('--dry')
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')

const moved = []
const frozen = []
for (const sid of fs.existsSync(WIP) ? fs.readdirSync(WIP).filter((d) => fs.statSync(path.join(WIP, d)).isDirectory()) : []) {
  for (const f of fs.readdirSync(path.join(WIP, sid))) {
    const m = f.match(/^p(\d+)\.png$/)
    if (!m) continue
    const n = Number(m[1])
    const judged = fs.readdirSync(path.join(GAME, 'judge'))
      .map((j) => j.match(new RegExp(`^story-${sid}-p${n}-r(\\d+)\\.json$`)))
      .filter(Boolean).map((x) => Number(x[1])).sort((a, b) => a - b)
    const k = judged.at(-1)
    if (!k) continue
    const v = Object.entries(JSON.parse(fs.readFileSync(path.join(GAME, 'judge', `story-${sid}-p${n}-r${k}.json`), 'utf8'))).find(([x]) => x !== '_meta')[1]
    const src = path.join(WIP, sid, f)
    const attempt = path.join(WIP, sid, `p${n}.r${k}.png`)
    if (v.verdict !== 'pass' || !fs.existsSync(attempt) || sha(attempt) !== sha(src)) { console.log(`건너뜀 ${sid} p${n}: 마지막 판정 r${k} ${v.verdict}`); continue }
    const dst = path.join(HERE, sid, `p${n}.png`)
    if (fs.existsSync(dst) && sha(dst) === sha(src)) continue
    if (!dry) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst) } // 13회차: 새 책은 폴더가 아직 없다
    // 13회차: 얼리지 않은 새 원화의 원본 쪽이면 통과 그림을 masters/<낱말>.png 로 얼린다(이미 있으면 그대로 — 얼린 원화는 바꾸지 않는다)
    for (const [w, m] of Object.entries(ALL_MASTERS)) {
      if (m.frozen || m.from !== `${sid}/p${n}`) continue
      const mf = path.join(GAME, masterFile(w))
      if (fs.existsSync(mf)) continue
      if (!dry) fs.copyFileSync(src, mf)
      console.log(`${dry ? '(dry) ' : ''}원화 얼림 ${w} ← ${sid} p${n}`)
      frozen.push(`art-src/game/${masterFile(w).replace(/\\/g, '/')}`) // 커밋할 경로에 원화도 넣는다(13회차 soup 빠뜨림)
    }
    // 13회차 그림 규칙 6 · 어드민 「그림 받기 규칙」(계약 문서 2026-12-24): 쪽마다 받기 모양 판정 JSON
    //   { id, image(저장소 경로), sha256, must_show, items, verdict, _meta } — 어드민은 이것을 Codex 판정으로 받아 쓰고 Claude 하나만 더 돌린다.
    const png = path.relative(path.resolve(GAME, '../..'), dst).replace(/\\/g, '/')
    const jd = JSON.parse(fs.readFileSync(path.join(GAME, 'judge', `story-${sid}-p${n}-r${k}.json`), 'utf8'))
    const intake = {
      id: `story-${sid}-p${n}`,
      image: png,
      sha256: sha(src),
      must_show: jd._meta?.list?.must ?? [],
      must_not_show: jd._meta?.list?.not ?? [],
      items: { ...(v.checks ?? {}), ...(v.admin ?? {}) },
      verdict: v.verdict,
      seen: v.seen ?? null,
      _meta: { model: jd._meta?.model ?? null, at: jd._meta?.date ?? null, judge: 'codex-cli-independent (ai_review)', table: jd._meta?.table ?? null, source: `art-src/game/judge/story-${sid}-p${n}-r${k}.json`, question: jd._meta?.question ?? null },
    }
    const intakeRel = `judge/intake/story-${sid}-p${n}.json`
    if (!dry && intake.must_show.length) { fs.mkdirSync(path.join(GAME, 'judge/intake'), { recursive: true }); fs.writeFileSync(path.join(GAME, intakeRel), JSON.stringify(intake, null, 2) + '\n') }
    moved.push({ sid, n, k, png, judge: `art-src/game/judge/story-${sid}-p${n}-r${k}.json`, ...(intake.must_show.length ? { intake: `art-src/game/${intakeRel}` } : {}) })
  }
}
for (const x of moved) console.log(`${dry ? '(dry) ' : ''}옮김 ${x.sid} p${x.n} ← r${x.k}`)
console.log(`옮김 ${moved.length}쪽 — 커밋할 경로: ${moved.flatMap((x) => [x.png, x.judge, ...(x.intake ? [x.intake] : [])]).concat(frozen).join(' ')}`)

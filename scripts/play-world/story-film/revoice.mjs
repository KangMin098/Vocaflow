#!/usr/bin/env node
// revoice.mjs <films.json 이 있는 폴더> <plan.json> <새 낭독 폴더> [--bake <조각 폴더>] [이야기…]
//   낭독의 목소리나 길이가 바뀌었을 때 쓴다. 새 낭독은 <폴더>/<이야기>/<문장 번호>.(wav|mp3|m4a).
//   길이를 재서 편마다 가른다: 「소리만」 = 구운 화면에 그대로 얹는다 · 「다시 굽기」 = 입이 다무는 때가 0.25초 넘게 어긋나거나 장면보다 길다.
//   --bake 를 주면 그 자리에서 굽고 소리를 얹는다. 없으면 무엇을 해야 하는지와 걸리는 시간만 적는다(아무것도 바꾸지 않는다).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), args = process.argv.slice(2), at = args.indexOf('--bake'), cuts = at < 0 ? null : args.splice(at, 2)[1], [dir, planFile, voices, ...only] = args
/** 1초를 굽는 데 걸리는 시간(12-28, 두 알 CPU · 그림 장치 없음). 그림 장치가 있으면 더 짧다 */
const BAKE_PER_S = 3.3, DRIFT = 0.25
export const verdict = (old, sec) => old.some((s, i) => sec[i] > (s.sceneEndMs - s.speechStartMs) / 1000 || Math.abs(sec[i] - (s.speechEndMs - s.speechStartMs) / 1000) > DRIFT) ? '다시 굽기' : '소리만'
if (process.argv[1]?.endsWith('revoice.mjs')) {
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8')), listFile = path.join(dir, 'films.json'), films = JSON.parse(fs.readFileSync(listFile, 'utf8')), narr = path.join(dir, 'narr'), bake = []; let wait = 0
  for (const name of only.length ? only : Object.keys(plan)) {
    const p = plan[name], key = Object.keys(films).find(k => k.endsWith(name)), f = films[key]; if (!f) { console.log(`${name}\t영상 없음`); continue }
    const got = p.sentences.map((_, i) => ['wav', 'mp3', 'm4a'].map(x => path.join(voices, name, `${i + 1}.${x}`)).find(x => fs.existsSync(x))), miss = got.findIndex(x => !x); if (miss >= 0) { console.log(`${name}\t낭독 없음(${miss + 1}번째 문장)`); continue }
    const sec = got.map(x => +(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', x])).toFixed(3)), v = verdict(f.sentences, sec), long = f.durationMs / 1000 + sec.reduce((a, s, i) => a + s - (f.sentences[i].speechEndMs - f.sentences[i].speechStartMs) / 1000, 0), cost = v === '소리만' ? 1 : Math.round(long * BAKE_PER_S); wait += cost
    console.log(`${name}\t${v}\t${(f.durationMs / 1000).toFixed(1)}초 → ${(v === '소리만' ? f.durationMs / 1000 : long).toFixed(1)}초\t약 ${cost}초 걸림`)
    if (!cuts) continue
    fs.mkdirSync(narr, { recursive: true }); got.forEach((x, i) => { const b = fs.readFileSync(x), h = createHash('sha256').update(b).digest('hex'); fs.writeFileSync(path.join(narr, `${h}.wav`), b); Object.assign(p.sentences[i], { sec: sec[i], h }); Object.assign(f.sentences[i], { sha256: h }) }); p.est = false
    if (v === '소리만') { f.timing = 'measured'; if (f.silent) { f.file = f.silent; delete f.silent } } else { delete films[key]; bake.push(name) }
  }
  console.log(`모두 약 ${Math.ceil(wait / 60)}분`)
  if (cuts) {
    fs.writeFileSync(planFile, JSON.stringify(plan, null, 1)); fs.writeFileSync(listFile, JSON.stringify(films, null, 1)); const run = (f, ...a) => execFileSync(process.execPath, [path.join(here, f), ...a], { stdio: 'inherit' })
    if (bake.length) run('bake.mjs', cuts, planFile, dir, ...bake)
    run('sound.mjs', dir, '--narr', narr, ...(only.length ? only : Object.keys(plan)))
  }
}

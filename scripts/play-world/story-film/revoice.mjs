#!/usr/bin/env node
// revoice.mjs <films.json 이 있는 폴더> <plan.json> <새 낭독 폴더> [--map <표.json,표.json>] [--bake <조각 폴더>] [이야기…]
//   낭독의 목소리나 길이가 바뀌었을 때 쓴다. 새 낭독은 <폴더>/<이야기>/<문장 번호>.(wav|mp3|m4a). 한 장면의 말이 여러 토막이면 <번호>-1.wav, <번호>-2.wav …
//   토막은 앞뒤의 빈 소리를 다듬어 0.3초 사이로 잇고, 말하는 구간을 재어 입과 낱말 시각을 거기에 맞춘다.
//   길이를 재서 편마다 가른다: 「소리만」 = 구운 화면에 그대로 얹는다 · 「다시 굽기」 = 말하는 때가 0.25초 넘게 어긋나거나 장면보다 길다.
//   --map 콘텐츠의 연결 표(map-n4.json 처럼 entries 에 text · url · seconds · source.file_sha256)에서 글이 같은 토막을 받아 폴더에 놓는다. 표에 없는 글은 적고 그 편은 건너뛴다. 저장소에 쓰지 않는다.
//   --lengths 를 --map 과 같이 주면 소리를 받지 않고 표의 seconds 만으로 새 길이를 어림해 적는다(앞뒤 빈 소리가 든 값이라 실제는 이보다 짧다).
//   --bake 를 주면 그 자리에서 굽고 소리를 얹는다. 없으면 무엇을 해야 하는지와 걸리는 시간만 적는다.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
/** 1초를 굽는 데 걸리는 시간(12-28, 두 알 CPU · 그림 장치 없음). 그림 장치가 있으면 더 짧다 */
const BAKE_PER_S = 3.3, DRIFT = 0.25, GAP = 0.3, EXT = ['wav', 'mp3', 'm4a'], sha = b => createHash('sha256').update(b).digest('hex')
export const verdict = (old, sec) => old.some((s, i) => sec[i] > (s.sceneEndMs - s.speechStartMs) / 1000 || Math.abs(sec[i] - (s.speechEndMs - s.speechStartMs) / 1000) > DRIFT) ? '다시 굽기' : '소리만'
/** ffmpeg silencedetect 의 글 → 말하는 구간. 0.12초보다 짧은 소리는 잡음으로 본다 */
export function talkOf(log, sec) { const out = []; let at = 0; for (const [, kind, v] of log.matchAll(/silence_(start|end): (-?[\d.]+)/g)) { const t = Math.max(0, +v); if (kind === 'start') { if (t - at > 0.12) out.push([+at.toFixed(3), +t.toFixed(3)]); at = Infinity } else at = t } if (sec - at > 0.12) out.push([+at.toFixed(3), +sec.toFixed(3)]); return out }
/** 「I see a cat. Look!」 → 문장 토막 */
export const pieces = t => (t.match(/[^.!?]+[.!?]+/g) ?? [t]).map(s => s.trim())
export const plainText = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
/** 토막마다 표에서 찾는다. 두 문장이 한 클립인 것도 있어 긴 것부터 본다. 없으면 null */
export function fromMap(t, byText) { const p = pieces(t), out = []; for (let i = 0; i < p.length;) { let j = p.length; while (j > i && !byText.has(plainText(p.slice(i, j).join(' ')))) j--; if (j === i) return null; out.push(byText.get(plainText(p.slice(i, j).join(' ')))); i = j } return out }

if (process.argv[1]?.endsWith('revoice.mjs')) {
  const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), args = process.argv.slice(2), take = k => { const at = args.indexOf(k); return at < 0 ? null : args.splice(at, 2)[1] }, cuts = take('--bake'), maps = take('--map'), ahead = args.includes('--lengths') && !!args.splice(args.indexOf('--lengths'), 1), [dir, planFile, voices, ...only] = args
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8')), listFile = path.join(dir, 'films.json'), films = JSON.parse(fs.readFileSync(listFile, 'utf8')), narr = path.join(dir, 'narr'), bake = [], names = [], tmp = fs.mkdtempSync(path.join(voices, '_join-')); let wait = 0
  const probe = x => +(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', x])).toFixed(3)
  const byText = new Map(); for (const m of maps?.split(',') ?? []) for (const e of JSON.parse(fs.readFileSync(m, 'utf8')).entries) if (!byText.has(plainText(e.text))) byText.set(plainText(e.text), e)
  try {
    for (const name of only.length ? only : Object.keys(plan)) {
      const p = plan[name], key = Object.keys(films).find(k => k.endsWith(name)), f = films[key], home = path.join(voices, name); if (!f) { console.log(`${name}\t영상 없음`); continue }
      if (maps) {
        const found = p.sentences.map(s => fromMap(s.t, byText)), gone = p.sentences.flatMap((s, i) => (found[i] ? [] : pieces(s.t).filter(q => !byText.has(plainText(q))))); if (gone.length) { console.log(`${name}\t표에 없는 글 ${gone.length}: ${gone.join(' / ')}`); continue }
        if (ahead) { const sec = found.map(l => l.reduce((a, e) => a + e.seconds, 0)), now = f.sentences.map(x => (x.speechEndMs - x.speechStartMs) / 1000), long = f.durationMs / 1000 + sec.reduce((a, v, i) => a + v - now[i], 0); console.log(`${name}\t${verdict(f.sentences, sec)}\t${(f.durationMs / 1000).toFixed(1)}초 → 길어야 ${long.toFixed(1)}초\t${sec.map(v => v.toFixed(1)).join(' ')}`); continue }
        fs.mkdirSync(home, { recursive: true }); for (const [i, l] of found.entries()) for (const [j, e] of l.entries()) { const out = path.join(home, `${i + 1}-${j + 1}.wav`); if (fs.existsSync(out) && sha(fs.readFileSync(out)) === e.source.file_sha256) continue; const r = await fetch(e.url); if (!r.ok) throw new Error(`${name} ${i + 1}: 받지 못함 ${r.status}`); const b = Buffer.from(await r.arrayBuffer()); if (sha(b) !== e.source.file_sha256) throw new Error(`${name} ${i + 1}: 낭독 파일이 다르다`); fs.writeFileSync(out, b) }
      }
      const one = n => EXT.map(x => path.join(home, `${n}.${x}`)).find(x => fs.existsSync(x)), parts = i => { const l = []; for (let j = 1, x; (x = one(`${i}-${j}`)); j++) l.push(x); return l.length ? l : one(i) ? [one(i)] : [] }
      const got = p.sentences.map((_, i) => parts(i + 1)), miss = got.findIndex(x => !x.length); if (miss >= 0) { console.log(`${name}\t낭독 없음(${miss + 1}번째)`); continue }
      const joined = got.map((l, i) => { const out = path.join(tmp, `${name}-${i + 1}.wav`), trim = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06', chain = l.map((_, j) => `[${j}:a]aresample=24000,aformat=channel_layouts=mono,${trim},areverse,${trim},areverse${j < l.length - 1 ? `,apad=pad_dur=${GAP}` : ''}[p${j}]`).join(';'); execFileSync('ffmpeg', ['-v', 'error', '-y', ...l.flatMap(x => ['-i', x]), '-filter_complex', `${chain};${l.map((_, j) => `[p${j}]`).join('')}concat=n=${l.length}:v=0:a=1[a]`, '-map', '[a]', out]); return out })
      const sec = joined.map(probe), talk = joined.map((x, i) => talkOf(spawnSync('ffmpeg', ['-hide_banner', '-i', x, '-af', 'silencedetect=noise=-38dB:d=0.16', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, sec[i])), v = verdict(f.sentences, sec), long = f.durationMs / 1000 + sec.reduce((a, s, i) => a + s - (f.sentences[i].speechEndMs - f.sentences[i].speechStartMs) / 1000, 0), cost = v === '소리만' ? 1 : Math.ceil(long * BAKE_PER_S); wait += cost; names.push(name)
      console.log(`${name}\t${v}\t${(f.durationMs / 1000).toFixed(1)}초 → ${(v === '소리만' ? f.durationMs / 1000 : long).toFixed(1)}초\t약 ${cost}초 걸림`)
      if (!cuts) continue
      fs.mkdirSync(narr, { recursive: true }); joined.forEach((x, i) => { const b = fs.readFileSync(x), h = sha(b); fs.writeFileSync(path.join(narr, `${h}.wav`), b); Object.assign(p.sentences[i], { sec: sec[i], talk: talk[i], h }); Object.assign(f.sentences[i], { sha256: h }) }); delete p.est
      if (v === '소리만') { f.timing = 'measured'; if (f.silent) { f.file = f.silent; delete f.silent } } else { delete films[key]; bake.push(name) }
    }
    console.log(`모두 약 ${Math.ceil(wait / 60)}분`)
    if (cuts && names.length) {
      fs.writeFileSync(planFile, JSON.stringify(plan, null, 1)); fs.writeFileSync(listFile, JSON.stringify(films, null, 1)); const run = (f, ...a) => execFileSync(process.execPath, [path.join(here, f), ...a], { stdio: 'inherit' })
      if (bake.length) run('bake.mjs', cuts, planFile, dir, ...bake)
      run('sound.mjs', dir, '--narr', narr, ...names)
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
}

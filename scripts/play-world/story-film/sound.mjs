#!/usr/bin/env node
// sound.mjs <films.json 이 있는 폴더> [--narr <낭독 폴더>] [이야기…] — 구운 화면에 이미 있는 낭독을 문장 시각에 얹는다.
// 소리는 films.json 의 주소에서 읽고 sha256 이 다르면 멈춘다. 새 소리를 만들지 않는다. 화면은 다시 굽지 않는다(-c:v copy). 저장소에 쓰지 않는다.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
const args = process.argv.slice(2), at = args.indexOf('--narr'), narr = at < 0 ? null : args.splice(at, 2)[1], [dir, ...only] = args, file = path.join(dir, 'films.json'), films = JSON.parse(fs.readFileSync(file, 'utf8')), keep = narr ?? path.join(dir, 'narr'), sha = b => createHash('sha256').update(b).digest('hex')
fs.mkdirSync(keep, { recursive: true })
for (const f of Object.values(films)) {
  if (only.length && !only.some(n => f.storyId.endsWith(n))) continue
  const inputs = [], mix = []
  for (const [i, s] of f.sentences.entries()) {
    const wav = path.join(keep, `${s.sha256}.wav`)
    if (!fs.existsSync(wav)) { const r = await fetch(s.url); if (!r.ok) throw new Error(`${f.storyId} ${s.n}: 낭독을 받지 못함 ${r.status}`); fs.writeFileSync(wav, Buffer.from(await r.arrayBuffer())) }
    if (sha(fs.readFileSync(wav)) !== s.sha256) throw new Error(`${f.storyId} ${s.n}: 낭독 파일이 다르다`)
    const ms = Math.round(1000 * +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav])); if (s.speechStartMs + ms > s.sceneEndMs) throw new Error(`${f.storyId} ${s.n}: 낭독이 장면보다 길다`)
    inputs.push('-i', wav); mix.push(`[${i + 1}:a]aresample=48000,adelay=${s.speechStartMs}:all=1[a${i}]`)
  }
  const src = path.join(dir, f.silent ?? f.file), out = f.file.replace('-silent', ''), n = f.sentences.length
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, ...inputs, '-filter_complex', `${mix.join(';')};${f.sentences.map((_, i) => `[a${i}]`).join('')}amix=inputs=${n}:normalize=0,apad[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-t', String(f.durationMs / 1000), '-movflags', '+faststart', path.join(dir, out)])
  const b = fs.readFileSync(path.join(dir, out)); f.silent ??= f.file; f.file = out; f.sha256 = sha(b); f.bytes = b.length; console.log(f.storyId, out, (b.length / 1e6).toFixed(1) + 'MB')
}
fs.writeFileSync(file, JSON.stringify(films, null, 1))

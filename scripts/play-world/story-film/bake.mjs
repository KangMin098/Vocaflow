#!/usr/bin/env node
// bake.mjs — 오려 둔 조각으로 이야기 영상을 굽는다(소리 없음).
//   python3 cut.py <쪽 그림 폴더> <조각 폴더>
//   node bake.mjs <조각 폴더> <narration-plan.json> <나갈 폴더> [이야기…]          한 편에 한 mp4 와 films.json
//   SHEET=1 node bake.mjs …                                                      굽지 않고 문장마다 네 순간을 한 장에 모아 본다
//   소리 얹기는 sound.mjs (낭독 저장소에 닿는 PC 에서).
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), web = path.resolve(here, '../../../apps/web'), need = createRequire(path.join(web, 'package.json'))
const [, , cuts, planFile, out, ...only] = process.argv, FPS = 30, plan = JSON.parse(fs.readFileSync(planFile, 'utf8')), names = only.length ? only : ['sky-things', 'colors', 'numbers', 'animals', 'my-room', 'body-friends', 'breakfast', 'hands-help', 'feet-go']
fs.mkdirSync(out, { recursive: true })
const { build } = process.env.ESBUILD ? createRequire(import.meta.url)(process.env.ESBUILD) : need('esbuild'), js = (await build({ entryPoints: [path.join(here, 'page.ts')], bundle: true, write: false, format: 'iife', loader: { '.css': 'empty', '.module.css': 'empty' }, nodePaths: [path.join(web, 'node_modules')], alias: { '@': path.join(web, 'src') }, define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error' })).outputFiles[0].text
const server = createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><meta charset=utf-8><script src=/page.js></script>') } if (u === '/page.js') { r.setHeader('content-type', 'text/javascript'); return r.end(js) } const f = u.startsWith('/film/') ? path.join(cuts, path.basename(u)) : path.join(process.env.PUBLIC ?? path.join(web, 'public'), u); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end() } r.setHeader('content-type', f.endsWith('.json') ? 'application/json' : 'image/webp'); fs.createReadStream(f).pipe(r) }).listen(0)
const url = `http://127.0.0.1:${server.address().port}/`, { chromium } = need('@playwright/test'), b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const listFile = path.join(out, 'films.json'), list = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : {}
for (const name of names) {
  const id = plan[name] ? name : `unit-fit-${name}`, lines = plan[id].sentences.map(s => ({ t: s.t, sec: s.sec, talk: s.talk })), p = await b.newPage(); p.on('pageerror', e => console.error(name, String(e).slice(0, 400))); await p.goto(url); await p.waitForFunction('window.ready')
  const f = await p.evaluate(([n, l]) => window.film(n, l), [name, lines]), T0 = Date.now(), shot = async (t, q) => Buffer.from((await p.evaluate(([t, q]) => window.shot(t, q), [t, q])).split(',')[1], 'base64')
  if (process.env.SHEET) { for (const [i, t] of f.time.entries()) for (const [k, at] of [t.start + 0.25, t.speech + 0.25, (t.words.at(-1) + 0.45), t.end - 0.12].entries()) fs.writeFileSync(path.join(out, `${name}-${i + 1}-${k}.jpg`), await shot(at, 0.85)); console.log(name, f.end.toFixed(1), 's'); await p.close(); continue }
  const file = `${name}-2d-v1-silent.mp4`, tmp = path.join(out, `_${file}`), n = Math.round(f.end * FPS), ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((ok, no) => ff.on('close', c => c ? no(new Error(`ffmpeg ${c}`)) : ok()))
  for (let i = 0; i < n; i++) if (!ff.stdin.write(await shot(i / FPS, 0.95))) await new Promise(r => ff.stdin.once('drain', r))
  ff.stdin.end(); await done; fs.renameSync(tmp, path.join(out, file)); const bytes = fs.readFileSync(path.join(out, file)), ms = v => Math.round(v * 1000)
  list[plan[id].story ?? id] = { storyId: plan[id].story ?? id, ...(plan[id].est ? { timing: 'estimated' } : {}), bookId: plan[id].book, file, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, durationMs: ms(n / FPS), width: f.size[0], height: f.size[1], fps: FPS, sentences: f.time.map((t, i) => ({ n: i + 1, text: lines[i].t, sceneStartMs: ms(t.start), speechStartMs: ms(t.speech), speechEndMs: ms(t.speech + lines[i].sec), sceneEndMs: ms(t.end), url: plan[id].sentences[i].u, sha256: plan[id].sentences[i].h })) }
  fs.writeFileSync(listFile, JSON.stringify(list, null, 1)); console.log(name, (n / FPS).toFixed(1) + 's', (bytes.length / 1e6).toFixed(1) + 'MB', Math.round((Date.now() - T0) / 1000) + 's 걸림'); await p.close()
}
await b.close(); server.close()

// apps/play/scripts/copy-assets.mjs
// 빌드 뒤: Play 그림·소리(apps/web/public/kids)를 앱 묶음(out/kids)에 담는다 — 첫 실행부터 오프라인, 소리 지연 없음.
// 웹 public 의 다른 폴더는 Play 가 쓰지 않으므로 담지 않는다(앱 크기). 큰 꾸러미 내려받기는 P4.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const from = path.resolve(here, '../../web/public/kids')
const to = path.resolve(here, '../out/kids')
if (!fs.existsSync(path.resolve(here, '../out'))) throw new Error('out/ 이 없습니다. 먼저 next build 를 실행하세요.')
fs.rmSync(to, { recursive: true, force: true })
fs.cpSync(from, to, { recursive: true })
let files = 0, bytes = 0
const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, entry.name); if (entry.isDirectory()) walk(p); else { files++; bytes += fs.statSync(p).size } } }
walk(to)
console.log(`[play assets] ${files} files · ${(bytes / 1024 / 1024).toFixed(1)} MB → out/kids`)

// art-src/game/codex-judge.mjs
// 17회차(사용자 지시 2026-12-25): Gemini 열쇠는 TTS 몫이라 둘째 판정을 Codex CLI 로 옮긴다.
// 독립: 그림을 그린 Codex 세션과 다른 새 세션(--ephemeral · read-only) 이 첨부 그림과 판정 물음만 본다 —
//   그리기 프롬프트·생성 기록·다른 판정 결과는 넘기지 않는다. 결과는 judge/codex/ 에 둔다(ai_review).
// 쓰는 쪽: story/codex-page.mjs(쪽) · cutout/judge-symbol.mjs codex · cutout/judge-generic.mjs codex
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

export const GAME = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
export const CODEX_DIR = path.join(GAME, 'judge', 'codex')
export const JUDGE_LABEL = 'codex-cli (ai_review · 새 세션 · 그리기 기록 안 봄 · 다른 판정 안 봄)'

// 판정 시간 상한(단계마다 상한 — 17회차 지시 3)
const LIMIT_MS = Number(process.env.CODEX_JUDGE_LIMIT_MS || 8 * 60 * 1000)

function run(args, input) {
  return new Promise((resolve) => {
    const ch = spawn('codex', args, { cwd: GAME, shell: true })
    let out = ''
    const t = setTimeout(() => { out += '\n[TIMEOUT]'; ch.kill() }, LIMIT_MS)
    ch.stdout.on('data', (d) => { out += d })
    ch.stderr.on('data', (d) => { out += d })
    ch.stdin.write(input); ch.stdin.end()
    ch.on('close', (code) => { clearTimeout(t); resolve({ code, out }) })
  })
}

// schema 는 JSON Schema(object). Codex 구조화 출력은 모든 속성 required · additionalProperties:false 를 요구한다.
const strict = (s) => {
  if (s?.type === 'object') {
    const props = Object.fromEntries(Object.entries(s.properties || {}).map(([k, v]) => [k, strict(v)]))
    return { type: 'object', properties: props, required: Object.keys(props), additionalProperties: false }
  }
  if (s?.type === 'array') return { ...s, items: strict(s.items) }
  return s
}

/** images: 절대 경로(첫 장이 판정 대상) · 반환 { json, seconds, model } */
export async function codexJudge({ prompt, images, schema }) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cxj-'))
  try {
    const files = []
    for (const [i, f] of images.entries()) {
      const o = path.join(tmp, `${i}.jpg`)
      await sharp(f).flatten({ background: '#ffffff' }).resize({ width: i === 0 ? 1536 : 1024, height: i === 0 ? 1536 : 1024, fit: 'inside' }).jpeg({ quality: 90 }).toFile(o)
      files.push(o)
    }
    const schemaFile = path.join(tmp, 'schema.json'); fs.writeFileSync(schemaFile, JSON.stringify(strict(schema)))
    const outFile = path.join(tmp, 'out.txt')
    const model = process.env.CODEX_JUDGE_MODEL || ''
    const args = ['exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', ...(model ? ['-m', model] : []), '-C', tmp, '--output-schema', schemaFile, '-o', outFile, ...files.flatMap((f) => ['-i', f]), '-']
    const full = `${prompt}\n\n(첨부 순서는 위 설명과 같다. 첫째 첨부가 판정할 그림이다. 다른 판정자의 결과는 없다. 명령을 실행하거나 파일을 쓰지 말고 JSON 하나만 답한다. 한국어 note · 영어 fix.)`
    const t0 = Date.now()
    const r = await run(args, full)
    const raw = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : ''
    const m = raw.match(/\{[\s\S]*\}/)
    if (!m) throw new Error(`Codex 판정 출력 없음(exit ${r.code}${r.out.includes('[TIMEOUT]') ? ' · 시간 상한' : ''}): ${r.out.slice(-400)}`)
    return { json: JSON.parse(m[0]), seconds: Math.round((Date.now() - t0) / 1000), model: model || 'codex-default' }
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }) } catch { /* Windows 잠금 — 임시 폴더만 남는다 */ }
  }
}

export const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
export function writeCodex(name, obj) { fs.mkdirSync(CODEX_DIR, { recursive: true }); fs.writeFileSync(path.join(CODEX_DIR, name), JSON.stringify(obj, null, 2) + '\n') }
/** 둘째 판정 읽기: judge/codex 가 있으면 그것, 없으면 예전 judge/gemini(이미 끝난 판정 보존) */
export function readSecond(name) {
  for (const d of [CODEX_DIR, path.join(GAME, 'judge', 'gemini')]) { const f = path.join(d, name); if (fs.existsSync(f)) return { ...JSON.parse(fs.readFileSync(f, 'utf8')), _from: path.basename(d) } }
  return null
}

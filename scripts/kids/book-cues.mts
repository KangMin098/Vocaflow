// scripts/kids/book-cues.mts
// Play D 묶음 — 원작 그림책 낭독 따라 읽기 정렬(cues)을 어댑트 기록에 더한다.
//   node --experimental-strip-types scripts/kids/book-cues.mts --adaptation scripts/kids/book-adaptations/<slug>.json [--write]
// 1) 쪽 원문(imageAlt)을 book-audio.ps1 과 같은 음성·속도로 다시 합성(book-cues.ps1)
// 2) 다시 합성한 WAV 가 공개 파일과 바이트가 같고, 그 해시가 어댑트 기록 assets 의 해시와 같을 때만 시각을 받는다
// 3) 말한 낱말을 문장 토큰에 차례로 맞춘다. 한 토큰이라도 못 맞추면 그 쪽은 line 을 만들지 않는다(추정 금지)
// --write 없으면 결과만 출력(재실행 안전). --write 는 어댑트 기록 JSON 의 activity.pages[].line 만 고친다.
// public/ 의 소리·그림은 쓰지 않는다. 서비스 반영은 기존 제작 공정(book-unit.mts → 검수)에서 새 개정으로.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'

type Page = { imageAlt: string; audio: string; line?: { text: string; cues: number[] } }
type Spoken = { text: string; at: number }

const args = process.argv.slice(2)
const opt = (name: string) => { const i = args.indexOf(name); if (i < 0 || !args[i + 1]) throw new Error(`${name} 필요`); return args[i + 1] }
const repository = path.resolve(import.meta.dirname, '../..')
const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9']/g, '')
const tokens = (text: string) => text.split(/\s+/).filter(Boolean)

/** 말한 낱말 → 토큰별 시작 초. 같은 낱말이 쪼개져 여러 번 보고되면(예: 1-2-3) 첫 보고만 쓴다. */
export function alignTokens(text: string, spoken: readonly Spoken[]): number[] | null {
  const cues: number[] = []
  let cursor = 0
  for (const token of tokens(text)) {
    const want = key(token)
    if (!want) return null
    let found = -1
    for (let i = cursor; i < spoken.length; i++) if (key(spoken[i].text) === want) { found = i; break }
    if (found < 0) return null
    const at = spoken[found].at
    if (cues.length && at <= cues[cues.length - 1]) return null
    cues.push(at)
    cursor = found + 1
  }
  return cues
}

function main() {
  const file = path.resolve(opt('--adaptation'))
  const record = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (record.voice?.voice !== 'Microsoft Zira Desktop') throw new Error('이 정렬기는 설치 음성(Zira) 낭독만 다룬다')
  const pages: Page[] = record.activity.pages
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'book-cues-'))
  try {
    const request = path.join(work, 'request.json'), output = path.join(work, 'cues.json')
    const wav = (page: Page) => path.join(repository, 'apps/web/public', ...page.audio.replace(/^\//, '').split('/'))
    fs.writeFileSync(request, JSON.stringify({ clips: pages.map(page => ({ file: wav(page), transcript: page.imageAlt || '...' })) }))
    const run = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', path.join(repository, 'scripts/kids/book-cues.ps1'), '-RequestFile', request, '-OutputFile', output], { stdio: 'inherit', windowsHide: true })
    if (run.status !== 0) throw new Error('다시 합성·대조 실패 — 정렬을 만들지 않는다')
    const result = JSON.parse(fs.readFileSync(output, 'utf8').replace(/^﻿/, '')) as { pages: { sha256: string; words: Spoken[] }[] }
    const report: string[] = []
    pages.forEach((page, index) => {
      const measured = result.pages[index]
      const recorded = record.assets?.[page.audio]
      if (!measured || measured.sha256 !== recorded) throw new Error(`${index + 1}쪽 소리 해시가 어댑트 기록과 다르다`)
      const cues = alignTokens(page.imageAlt, measured.words)
      if (cues) page.line = { text: page.imageAlt, cues }
      else delete page.line
      report.push(`${index + 1}쪽 ${cues ? `정렬 ${cues.length}낱말` : '정렬 못 함(line 없음)'}`)
    })
    record.read_along = { schema: 'vocaflow/play-read-along@1', method: 'installed_voice_respeak_byte_identical', voice: 'Microsoft Zira Desktop', pages_aligned: pages.filter(page => page.line).length, activity_sha256: createHash('sha256').update(JSON.stringify(record.activity)).digest('hex') }
    console.log(report.join('\n'))
    if (args.includes('--write')) { fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n'); console.log(`기록함: ${path.relative(repository, file)}`) }
    else console.log('확인만 했다(--write 로 기록)')
  } finally { fs.rmSync(work, { recursive: true, force: true }) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main()

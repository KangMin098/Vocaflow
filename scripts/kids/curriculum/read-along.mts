// scripts/kids/curriculum/read-along.mts
// Play D 묶음 — 커리큘럼 그림책 쪽(<book>-page-N) 낭독의 따라 읽기 정렬을 만든다.
//   node --experimental-strip-types scripts/kids/curriculum/read-along.mts [--write]
// media.json 원문을 같은 음성(Zira)·속도로 다시 합성해 공개 WAV 와 바이트가 같을 때만 낱말 시작 초를 받는다(book-cues.ps1).
// --write 는 scripts/kids/curriculum/read-along.json 만 쓴다(재실행 안전). 소리 파일·DB·카탈로그는 건드리지 않는다.
// 카탈로그는 발행된 섬 1 꾸러미와 같아야 하므로, 화면 반영은 다음 꾸러미 개정 발행 때 이 파일을 넣는다.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { alignTokens } from '../book-cues.mts'

const repository = path.resolve(import.meta.dirname, '../../..')
const media = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'media.json'), 'utf8')) as { voices: { en: string }; clips: { id: string; lang: string; text: string }[] }
if (media.voices.en !== 'Microsoft Zira Desktop') throw new Error('영어 음성이 Zira 가 아니다')
const pages = media.clips.filter(clip => clip.lang === 'en' && /-page-\d+$/.test(clip.id))
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'curriculum-cues-'))
try {
  const wav = (id: string) => path.join(repository, 'apps/web/public/kids/media/curriculum', `${id}.wav`)
  const request = path.join(work, 'request.json'), output = path.join(work, 'cues.json')
  fs.writeFileSync(request, JSON.stringify({ clips: pages.map(clip => ({ file: wav(clip.id), transcript: clip.text })) }))
  const run = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', path.join(repository, 'scripts/kids/book-cues.ps1'), '-RequestFile', request, '-OutputFile', output], { stdio: 'inherit', windowsHide: true })
  if (run.status !== 0) throw new Error('다시 합성·대조 실패 — 정렬을 만들지 않는다')
  const result = JSON.parse(fs.readFileSync(output, 'utf8').replace(/^﻿/, '')) as { pages: { sha256: string; words: { text: string; at: number }[] }[] }
  const lines: Record<string, { text: string; cues: number[]; sha256: string }> = {}
  const missed: string[] = []
  pages.forEach((clip, index) => {
    const cues = alignTokens(clip.text, result.pages[index].words)
    if (cues) lines[`/kids/media/curriculum/${clip.id}.wav`] = { text: clip.text, cues, sha256: result.pages[index].sha256 }
    else missed.push(clip.id)
  })
  console.log(`정렬 ${Object.keys(lines).length}/${pages.length}쪽${missed.length ? ` · 못 함: ${missed.join(', ')}` : ''}`)
  if (process.argv.includes('--write')) {
    const out = path.join(import.meta.dirname, 'read-along.json')
    fs.writeFileSync(out, JSON.stringify({ schema: 'vocaflow/play-read-along@1', method: 'installed_voice_respeak_byte_identical', voice: media.voices.en, lines }, null, 2) + '\n')
    console.log(`기록함: ${path.relative(repository, out)}`)
  }
} finally { fs.rmSync(work, { recursive: true, force: true }) }

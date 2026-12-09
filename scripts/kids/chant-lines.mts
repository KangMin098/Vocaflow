// scripts/kids/chant-lines.mts
// Play E 묶음 — 커리큘럼 유닛 챈트 묶음마다 가사 소리를 굽고 낱말 시작 초를 함께 기록한다.
//   node --experimental-strip-types scripts/kids/chant-lines.mts [--write]
// 묶음은 화면(projectPlayChantUnits)과 같은 규칙(유닛 낱말을 2~4개로 고르게 나눔)으로 만든다.
// --write: public/kids/media/chants/*.mp3 와 apps/web/src/lib/play-content/chant-lines.json 을 쓴다(재실행 안전, 같은 바이트).
// 정렬을 못 맞춘 묶음은 기록하지 않는다(화면은 그 묶음에서 기존 박자 놀이만 보여 준다). DB 는 건드리지 않는다.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { alignTokens } from './book-cues.mts'
import { UNIT_WORDS } from '../../apps/web/src/app/kids/_data/content-words.ts'

const repository = path.resolve(import.meta.dirname, '../..')
const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)
// apps/web/src/lib/play-content/chant-lines.ts 의 chantLyric·chantAudio 와 같은 규칙(테스트가 대조한다).
function lyric(words: string[]) {
  const list = `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
  return `${words.map(word => `${cap(word)}, ${word}, ${word}!`).join(' ')} ${cap(list)}!`
}
const audio = (words: string[]) => `/kids/media/chants/${words.map(word => word.toLowerCase().replace(/[^a-z0-9]/g, '')).join('-')}.mp3`
function groups(words: string[]) {
  const count = Math.ceil(words.length / 4), out: string[][] = []
  let offset = 0
  for (let index = 0; index < count; index++) { const size = Math.ceil((words.length - offset) / (count - index)); out.push(words.slice(offset, offset + size)); offset += size }
  return out
}

// 출처: 커리큘럼 UNIT_WORDS + (--published) 지금 발행된 꾸러미의 유닛(service role 읽기 전용).
async function publishedUnits(): Promise<string[][]> {
  if (!process.argv.includes('--published')) return []
  const { createClient } = await import('@supabase/supabase-js')
  const env = Object.fromEntries(fs.readFileSync(path.join(repository, 'apps/web/.env.local'), 'utf8').split(/\r?\n/).filter(text => /^[A-Z_]+=/.test(text)).map(text => [text.slice(0, text.indexOf('=')), text.slice(text.indexOf('=') + 1).replace(/^"|"$/g, '')]))
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const release = await db.from('play_bundle_releases').select('bundle_id,bundle_revision').eq('channel', 'default').single()
  if (release.error || !release.data) throw new Error('발행 꾸러미를 읽지 못함')
  const bundle = await db.from('play_content_bundles').select('manifest').eq('id', release.data.bundle_id).eq('revision', release.data.bundle_revision).single()
  if (bundle.error || !bundle.data) throw new Error('발행 꾸러미를 읽지 못함')
  return (bundle.data.manifest as { units: { wordIds: string[] }[] }).units.map(unit => unit.wordIds).filter(words => words.length >= 2 && new Set(words).size === words.length)
}
const sources = [...Object.values(UNIT_WORDS as Record<string, string[]>), ...await publishedUnits()]
const clips = [...new Map(sources.flatMap(groups).map(words => [audio(words), { audio: audio(words), text: lyric(words) }])).values()]
console.log(`묶음 ${clips.length}개`)
if (!process.argv.includes('--write')) { for (const clip of clips) console.log(`${clip.audio}  ${clip.text}`); process.exit(0) }
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'chant-lines-'))
try {
  const file = (src: string) => path.join(repository, 'apps/web/public', src)
  const request = path.join(work, 'request.json'), output = path.join(work, 'out.json')
  fs.writeFileSync(request, JSON.stringify({ clips: clips.map(clip => ({ file: file(clip.audio), text: clip.text })) }))
  const run = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', path.join(repository, 'scripts/kids/chant-lines.ps1'), '-RequestFile', request, '-OutputFile', output], { stdio: 'inherit', windowsHide: true })
  if (run.status !== 0) throw new Error('챈트 소리 굽기 실패')
  const result = JSON.parse(fs.readFileSync(output, 'utf8').replace(/^﻿/, '')) as { voice: string; clips: { sha256: string; words: { text: string; at: number }[] }[] }
  const lines: Record<string, { text: string; cues: number[]; sha256: string }> = {}
  const missed: string[] = []
  clips.forEach((clip, index) => {
    const cues = alignTokens(clip.text, result.clips[index].words)
    if (cues) lines[clip.audio] = { text: clip.text, cues, sha256: result.clips[index].sha256 }
    else { missed.push(clip.audio); fs.rmSync(file(clip.audio), { force: true }) }
  })
  const out = path.join(repository, 'apps/web/src/lib/play-content/chant-lines.json')
  fs.writeFileSync(out, JSON.stringify({ schema: 'vocaflow/play-read-along@1', method: 'installed_voice_single_pass', voice: result.voice, lines }, null, 2) + '\n')
  console.log(`정렬 ${Object.keys(lines).length}/${clips.length}${missed.length ? ` · 못 함(소리 지움): ${missed.join(', ')}` : ''}`)
} finally { fs.rmSync(work, { recursive: true, force: true }) }

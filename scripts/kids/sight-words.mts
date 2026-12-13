// scripts/kids/sight-words.mts
// Play 「자주 쓰는 낱말 터뜨리기」 소리 굽기. 챈트와 같은 설치 음성(Zira, rate -2) 스크립트를 재사용한다.
//
//   node --experimental-strip-types scripts/kids/sight-words.mts            # 요청 파일만 만든다(쓰기 없음)
//   powershell -NoProfile -File scripts/kids/chant-lines.ps1 -RequestFile scripts/kids/sight-words.request.json -OutputFile scripts/kids/sight-words.out.json
//   node --experimental-strip-types scripts/kids/sight-words.mts --write    # 굽기 결과를 확인해 앱 목록에 쓴다
//
// --write 는 파일이 실제로 있고 해시가 굽기 결과와 같은 낱말만 목록에 넣는다. 목록이 비면 앱은 이 놀이를 보이지 않는다.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * 쉬운 순 5단계 자주 쓰는 낱말(Dolch·Fry 첫 목록 공통 기능어 중심).
 * 모든 낱말은 2022 개정 초등 목록(shared_dictionary.list_tags 'kcurr2022_1')에 있는 것만 넣는다.
 * 목록이 표제어 기준이라 빠진 굴절·대명사형(is·my·me·said·was·are·has·am·an·did·had·her·him·his·our·then·them·went·your·
 * funny·ride·saw·ate·came·were·would·us·their·been·these·its·soon)은 넣지 않았다(2026-12-13 조회).
 */
export const SIGHT_TIERS: readonly (readonly string[])[] = [
  ['a', 'the', 'I', 'you', 'it', 'in', 'and', 'to', 'we', 'see', 'can', 'go', 'look', 'here', 'up', 'no'],
  ['on', 'down', 'yes', 'he', 'she', 'like', 'big', 'little', 'come', 'play', 'red', 'blue', 'do', 'not', 'this', 'at'],
  ['have', 'for', 'with', 'of', 'that', 'what', 'they', 'all', 'be', 'get', 'one', 'two', 'three', 'run', 'jump', 'help'],
  ['how', 'into', 'out', 'so', 'some', 'want', 'who', 'will', 'from', 'make', 'now', 'find', 'good', 'new', 'put', 'say'],
  ['there', 'where', 'when', 'as', 'by', 'but', 'just', 'too', 'under', 'away', 'please', 'eat', 'again', 'could', 'because', 'very'],
]
export const SIGHT_WORDS = SIGHT_TIERS.flat()
const tierOf = (word: string) => SIGHT_TIERS.findIndex(tier => tier.includes(word)) + 1
const ROOT = resolve('apps/web/public/kids/media/sight')
const REQUEST = resolve('scripts/kids/sight-words.request.json')
const OUTPUT = resolve('scripts/kids/sight-words.out.json')
const MANIFEST = resolve('apps/web/src/lib/play-content/sight-words.json')
const fileOf = (word: string) => `${ROOT.replace(/\\/g, '/')}/${word.toLowerCase()}.mp3`

if (!process.argv.includes('--write')) {
  writeFileSync(REQUEST, JSON.stringify({ clips: SIGHT_WORDS.map(word => ({ file: fileOf(word), text: word })) }, null, 2) + '\n')
  console.log(`요청 ${SIGHT_WORDS.length}개 → ${REQUEST}`)
} else {
  const baked = JSON.parse(readFileSync(OUTPUT, 'utf8').replace(/^﻿/, '')) as { voice: string; clips: { file: string; sha256: string }[] }
  const words: Record<string, { audio: string; sha256: string; tier: number }> = {}
  let skipped = 0
  for (const word of SIGHT_WORDS) {
    const file = fileOf(word), clip = baked.clips.find(item => resolve(item.file) === resolve(file))
    if (!clip || !existsSync(file) || createHash('sha256').update(readFileSync(file)).digest('hex') !== clip.sha256) { skipped += 1; continue }
    words[word] = { audio: `/kids/media/sight/${word.toLowerCase()}.mp3`, sha256: clip.sha256, tier: tierOf(word) }
  }
  writeFileSync(MANIFEST, JSON.stringify({ schema: 'vocaflow/play-sight-words@1', voice: baked.voice, words }, null, 2) + '\n')
  console.log(`목록 ${Object.keys(words).length}개 기록 · 건너뜀 ${skipped}개 → ${MANIFEST}`)
}

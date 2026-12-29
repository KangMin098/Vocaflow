// scripts/play/sound/letter-sound-slots-r37.mts
// 37차 18:15 조율 ⑤ — 섬 3(소리와 글자) 코스에서 「낱소리(음소)」가 있어야 뜻이 서는 자리를 센다(읽기만 · 소리 만들지 않음).
//   자리: initial(첫 글자 고르기) · final(끝 글자 고르기) 의 글자 보기 소리 · missing-letter · sound-compare · word-sort(소리 갈래).
//   지금 소리: 글자 보기는 letters/letter-x.wav(글자 이름 · SAPI Zira) — 낱소리가 아니다.
// 실행(apps/web): node <tsx> --tsconfig tsconfig.json ../../scripts/play/sound/letter-sound-slots-r37.mts <out.json>
import fs from 'node:fs'
import { buildPhonicsIsland } from '../../../apps/web/src/lib/play-content/phonics-island'

const out = process.argv[2]
const m = buildPhonicsIsland()
const KINDS = ['initial', 'final', 'missing-letter', 'sound-compare', 'word-sort']
const acts = m.courses.flatMap((c) => c.activities.map((a) => ({ course: c.id, a: a as { kind: string; choices?: { letter?: string; audio?: string }[]; answer?: string; target?: { word: string } } })))
const by: Record<string, number> = {}
const letters: Record<string, number> = {}
const audio = new Set<string>()
for (const { a } of acts) {
  if (!KINDS.includes(a.kind)) continue
  by[a.kind] = (by[a.kind] ?? 0) + 1
  for (const c of a.choices ?? []) if (c.letter) { letters[c.letter] = (letters[c.letter] ?? 0) + 1; if (c.audio) audio.add(c.audio) }
}
const res = { made: '2026-12-28 37차 ⑤ · 읽기만', courses: m.courses.length, activities: acts.length, letter_slots: by, letter_choice_uses: letters, letter_audio_files: [...audio].sort(), now_plays: '글자 이름(letters/letter-x.wav · SAPI Microsoft Zira) — 낱소리 아님' }
fs.writeFileSync(out, JSON.stringify(res, null, 1) + '\n')
console.log(JSON.stringify({ courses: res.courses, activities: res.activities, letter_slots: by, distinct_letters: Object.keys(letters).length, audio_files: audio.size }, null, 1))

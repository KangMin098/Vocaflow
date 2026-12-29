// scripts/play/sound/cast/cast.mjs
// 37차 20:00 ③④ 배역표 · 말투 표의 코드 정본(사람 읽는 판 = docs/vocaflow-2.0/PLAY_VOICE_CAST.md).
//   목소리는 OpenAI 기본 목소리 가운데 Realtime(gpt-realtime-2.1-mini)에도 있는 것만 — fable · nova · onyx 는 Realtime 에 없어 뺐다.
//   소리 만든 뒤 손질(post): 빠르기가 과녁보다 빠르면 ffmpeg atempo 로 늦춘다(높이 그대로 · 0.80 아래로는 안 늦춤 · 빠르게는 안 함),
//   크기는 통합 LUFS 를 재어 같은 값(LUFS_TARGET)으로 이득만 맞춘다(눌러 찌그러뜨리지 않음), 앞뒤 고요를 정해진 길이로.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { measure, integratedLufs } from '../voice-measure-lib.mjs'

export const LUFS_TARGET = -17.5 // Gemini 과녁 낭독 -17.6 · 문장 -17.7

// 배역 — voice = OpenAI 목소리 이름
export const ROLES = {
  teacher: { voice: 'marin', who: '선생님(낱말 · 문장 · 안내 · 물음 · 승급과 확인) · 전 섬 같은 목소리', why: '과녁(213~218Hz)에 가장 가까움: Speech 213Hz · Realtime 202Hz — 두 길에서 높이가 거의 같다' },
  pip: { voice: 'coral', who: '섬 1~3 이야기꾼(핍 · 아기자기)', why: '밝고 가벼운 결 · 선생님(marin)과 음색이 갈림' },
  bix: { voice: 'ash', who: '섬 4~5 이야기꾼(Bix · 탐험가)', why: '낮고 힘 있는 결 · 억양 폭 8.3반음' },
  ren: { voice: 'ballad', who: '섬 6 이야기꾼(Ren · 이야기꾼)', why: '억양 폭이 가장 넓음(10.5반음) · 들려주는 결' },
  sea_calm: { voice: 'sage', who: '열린 바다 — 잠 · 밤 · 자연 · 조용한 책', why: '부드럽고 느림(2.4낱말/초)' },
  sea_play: { voice: 'verse', who: '열린 바다 — 웃긴 · 놀이 · 동물 장난 책', why: '표정 있는 결' },
  sea_quest: { voice: 'echo', who: '열린 바다 — 모험 · 여행 · 탈것 책', why: '또렷한 남성 결 · 쉼이 분명' },
  sea_fact: { voice: 'shimmer', who: '열린 바다 — 앎(과학 · 몸 · 숫자 · 색) 책', why: '고르고 차분' },
  sea_life: { voice: 'alloy', who: '열린 바다 — 집 · 학교 · 가족 · 하루 책', why: '중립 · 친근' },
  sea_tale: { voice: 'cedar', who: '열린 바다 — 옛이야기 · 민담 · 단계 4 긴 이야기', why: '낮고 깊은 이야기 결' },
}

// 말투 — 빠르기(초당 낱말, 문장 기준) · 문장 사이 쉼 · 쪽 넘김 쉼(초)
export const PACE = {
  slow: { wps: 2.0, gap: 0.5, page: 1.0, say: 'Speak slowly and clearly, with a short pause at each comma.' }, // 섬 1~3 · 선생님 — 과녁 2.0
  mid: { wps: 2.3, gap: 0.4, page: 0.9, say: 'Speak at a gentle, slightly slow pace, pausing briefly at commas.' }, // 섬 4~5
  natural: { wps: 2.6, gap: 0.35, page: 0.8, say: 'Speak at a natural storytelling pace, pausing briefly at commas.' }, // 섬 6 · 열린 바다
}
// 선생님은 섬을 따른다(21:20 조율: 2.0/2.3/2.6) · 섬 없는 선생님 줄은 느리게 · 이야기꾼은 무리 결
export const paceOf = (role, island) => role === 'pip' || role === 'tier1' ? 'slow' : role === 'bix' || role === 'tier2' ? 'mid' : !island || island <= 3 ? (role === 'teacher' || island ? 'slow' : 'natural') : island <= 5 ? 'mid' : 'natural'

// 장면 감정 — 쪽 글에서 뽑는다(과장 금지 · 네 가지 + 보통)
export function moodOf(text, note = '') {
  const t = `${text} ${note}`.toLowerCase()
  if (/\b(wow|oh no|oh!|look out|suddenly|surprise|what\?!)\b|!\s*$/.test(t) && /\b(wow|oh|suddenly|look)\b/.test(t)) return 'surprise'
  if (/\b(sleep|night|quiet|soft|moon|dream|still|whisper|calm|rest|bed)\b/.test(t)) return 'calm'
  if (/\?\s*["”’']?\s*$/.test(text.trim())) return 'curious'
  if (/!/.test(text) || /\b(yay|hooray|fun|run|jump|play|happy|win|great)\b/.test(t)) return 'excited'
  return 'plain'
}
export const MOOD = {
  plain: 'Warm and even.',
  surprise: 'A little surprised, gently, not dramatic.',
  excited: 'Happy and lively, but calm enough for a young child to follow.',
  calm: 'Soft and quiet.',
  curious: 'Curious and wondering; let the question rise naturally at the end.',
}
const ROLE_SAY = {
  teacher: 'You are a kind English teacher for young Korean children. Friendly, encouraging, clear. Never exaggerated.',
  pip: 'You are reading a picture book to a young child. Bright, light and friendly.',
  bix: 'You are reading an adventure picture book to a child. Warm and a little eager, like an explorer.',
  ren: 'You are a storyteller reading a picture book to a child. Warm, expressive, unhurried.',
}
export function instructionsFor({ role, island, mood = 'plain', stress = [], kind = 'sentence' }) {
  const pace = PACE[paceOf(role, island)]
  const base = ROLE_SAY[role] ?? 'You are reading a picture book to a child. Warm, natural storytelling.'
  const k = kind === 'word' ? 'Say the single word clearly once, with natural falling tone.' : kind === 'question' ? 'Ask the question naturally, with a rising or wondering ending.' : ''
  const st = stress.length ? `Give the word${stress.length > 1 ? 's' : ''} ${stress.map((w) => `"${w}"`).join(', ')} a little gentle stress, without slowing down much.` : ''
  return [base, pace.say, k, MOOD[mood] ?? MOOD.plain, st, 'Read exactly the given text. Do not add any words.'].filter(Boolean).join(' ')
}

// 손질 — 늦추기 · 크기 맞추기 · 앞 0.15초 · 뒤 tail 초 고요
export function post(inFile, outFile, { nWords, wpsTarget, tail = 0.3 }) {
  const m = measure(inFile, nWords)
  let tempo = 1
  if (nWords >= 3 && m.wps && m.wps > wpsTarget * 1.05) tempo = Math.max(0.8, wpsTarget / m.wps)
  const gain = LUFS_TARGET - (m.lufs ?? LUFS_TARGET)
  const af = [
    'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02',
    'areverse', 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05', 'areverse',
    tempo < 0.999 ? `atempo=${tempo.toFixed(3)}` : null,
    `volume=${gain.toFixed(2)}dB`,
    'adelay=150:all=1', `apad=pad_dur=${tail}`,
  ].filter(Boolean).join(',')
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', inFile, '-af', af, '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', outFile])
  // 짧은 클립은 ebur128 이 덜 정확 — 한 번 더 재어 0.7dB 넘게 어긋나면 고친다
  const l2 = integratedLufs(outFile)
  if (l2 != null && Math.abs(l2 - LUFS_TARGET) > 0.7) {
    const tmp = outFile + '.t.wav'
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', outFile, '-af', `volume=${(LUFS_TARGET - l2).toFixed(2)}dB`, '-c:a', 'pcm_s16le', tmp])
    fs.renameSync(tmp, outFile)
  }
  return { tempo: Math.round(tempo * 1000) / 1000, gain_db: Math.round(gain * 10) / 10, before: m, after: measure(outFile, nWords) }
}

// 쪽 이어 붙이기 — 문장 사이 gap · 쪽 넘김 page 초
export function joinBook(files, outFile, pageBreakAfter, pace) {
  const list = []
  files.forEach((f, i) => { list.push(f); if (i < files.length - 1) list.push(pageBreakAfter.has(i) ? `sil:${pace.page}` : `sil:${pace.gap}`) })
  const inputs = [], filt = []
  let n = 0
  for (const x of list) {
    if (x.startsWith('sil:')) { inputs.push('-f', 'lavfi', '-t', x.slice(4), '-i', 'anullsrc=r=24000:cl=mono') } else inputs.push('-i', x)
    filt.push(`[${n++}:a]`)
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', `${filt.join('')}concat=n=${n}:v=0:a=1[o]`, '-map', '[o]', '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', outFile])
}

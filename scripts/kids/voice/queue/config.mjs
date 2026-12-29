// scripts/kids/voice/queue/config.mjs
// 음성 하루 100회 한도 대응(PLAY_TTS_QUOTA_DESIGN) — 출발값 한 곳.
// 읽는 차례: cast.json 의 `quota` 칸(정본 한 곳) → scripts/kids/voice/quota-defaults.json(첫날 확인 결과 제안) → 설계 출발값.
// cast.json·quota-defaults.json 은 이 파일이 고치지 않는다(읽기만).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const HERE = path.dirname(fileURLToPath(import.meta.url))
export const VOICE_DIR = path.resolve(HERE, '..')
export const ROOT = path.resolve(HERE, '../../../..')

/** 설계 §2.1·§2.3·§2.4·§4 출발값. */
export const FALLBACK = Object.freeze({
  model: 'gemini-3.8-flash-tts',
  request_max_seconds: 360, // 요청 하나 6분 이하
  silence_seconds: 0.6, // 이보다 긴 무음에서 자른다
  words_per_request: 25, // 낱말 클립 한 요청에
  word_daily_max: null, // 낱말 요청 하루 상한(생산 몫 안). null = 상한 없음 — quota-defaults/cast 에서 준다
  words_per_request_fix: 10, // 끝 올라간 낱말 고침은 10개로 줄인다(§4)
  guide_lines_per_request: 20, // 이끎 영어 문장 한 요청에
  transcribe_batch: 10, // 받아 적기 한 번에 조각 수
  single_confirm: true, // 여러 조각 요청의 통과 조각을 하나씩 다시 받아 적어 이웃 문장 섞임을 거른다(3차 §3 · 2026-12-21)
  max_voices_per_request: 2,
  sentences_per_request_max: 9, // 21차(2026-12-25 사용자): 문장 9개 넘는 묶음은 만들지 않는다 — 배치 실측 이웃 붙음 591/605 가 9~15문장 요청 · 옛 값 14(12-19 실측 15~20 exact 33% vs 11~14 75%)
  silence_fallback_seconds: [0.5, 0.8], // 무음 조각 수가 문장 수와 안 맞으면 차례로 다시 자른다
  per_segment_style: true, // 첫날 확인 2가 「조각 수만큼 센다」면 false — 이야기 낭독도 책 한 줄 연출 하나로
  pause_mark: '<long pause>',
  budget: { production: 70, fix: 20, test: 10 },
  daily_limit: 100,
  spacing_ms: 7000, // 분당 10회 미만
  reset_hour_kst: 17, // 태평양 자정 = 한국 17시(겨울)
  page_gap_seconds: 0.35,
  tokens_per_second: 25,
  dollars_per_million: 9,
  drift_db: 4.5, // 같은 요청 앞 조각 중앙값과 크기 차(8차 ④ 표본 20: 3~3.8dB 는 모두 들리는 문제 없음 → 4.5)
  drift_semitones: 5, // 같은 요청 앞 조각 중앙값과 음높이 차(8차 ④: 느낌·물음 억양 3.4~4.7반음은 정상, 실제 문제 표본은 7.3·7.8반음 → 5)
  drift_word_loudness_db: 6, // 낱말 클립(kind word)은 높이·빠르기 흔들림을 보지 않고 크기만 이 값으로(한 낱말 높이 ±5~15반음은 낱말 억양)
  drift_pace_min_words: 4, // 말한 낱말이 이보다 적은 문장은 빠르기 흔들림을 보지 않는다(「Eat, eat!」「My family!」)
  drift_pace_ratio: 1.35, // 낱말당 길이 비
  word_end_rise_semitones: 1, // 낱말 끝이 이만큼 오르면 고침
  min_loudness_db: -35,
})

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null }
}

/** quota-defaults.json(첫날 확인) 이름 → 이 파일 이름. 값 바꿈이 필요한 것은 함수. */
export const ALIASES = Object.freeze({
  request_minutes_max: ['request_max_seconds', (v) => Number(v) * 60],
  silence_split_sec: ['silence_seconds', Number],
  silence_split_fallback_sec: ['silence_fallback_seconds', (v) => (Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : [Number(v)])],
  voices_per_request_max: ['max_voices_per_request', Number],
  per_part_style_in_one_request: ['per_segment_style', Boolean],
  rpm_gap_ms: ['spacing_ms', Number],
  daily_split: ['budget', (v) => v],
  listen_batch: ['transcribe_batch', Number],
  word_end_rise_semitones_fix: ['word_end_rise_semitones', Number],
})

const pickKnown = (obj) => {
  if (!obj || typeof obj !== 'object') return {}
  const raw = obj.defaults && typeof obj.defaults === 'object' ? obj.defaults : obj
  const src = { ...raw }
  for (const [from, [to, conv]] of Object.entries(ALIASES)) if (raw[from] != null && raw[to] == null) src[to] = conv(raw[from])
  const out = {}
  for (const k of Object.keys(FALLBACK)) if (k in src && src[k] != null) out[k] = k === 'budget' ? { ...FALLBACK.budget, ...src[k] } : src[k]
  return out
}

/** 설정 합치기(순수). cast·defaults 는 읽은 JSON(없으면 null). */
export function mergeConfig(cast, defaults) {
  const fromDefaults = pickKnown(defaults)
  const fromCast = pickKnown(cast?.quota)
  const cfg = { ...FALLBACK, budget: { ...FALLBACK.budget }, ...fromDefaults, ...fromCast }
  if (cast?.model && !fromCast.model && !fromDefaults.model) cfg.model = cast.model
  const b = cfg.budget
  if (cfg.word_daily_max != null && !(Number.isInteger(cfg.word_daily_max) && cfg.word_daily_max >= 0 && cfg.word_daily_max <= b.production)) throw new Error(`낱말 하루 상한 ${cfg.word_daily_max} 은 0~생산 몫 ${b.production} 정수여야 한다`)
  if (b.production + b.fix + b.test > cfg.daily_limit) throw new Error(`하루 몫 합(${b.production + b.fix + b.test})이 하루 한도 ${cfg.daily_limit} 를 넘는다`)
  cfg.sources = { cast_quota: Object.keys(fromCast), quota_defaults: Object.keys(fromDefaults) }
  return cfg
}

export function loadCast() { return JSON.parse(fs.readFileSync(path.join(VOICE_DIR, 'cast.json'), 'utf8')) }

export function loadConfig() {
  const cast = loadCast()
  return { cast, cfg: mergeConfig(cast, readJson(path.join(VOICE_DIR, 'quota-defaults.json'))) }
}

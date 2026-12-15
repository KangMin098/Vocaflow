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
  words_per_request_fix: 10, // 끝 올라간 낱말 고침은 10개로 줄인다(§4)
  guide_lines_per_request: 20, // 이끎 영어 문장 한 요청에
  transcribe_batch: 10, // 받아 적기 한 번에 조각 수
  max_voices_per_request: 2,
  per_segment_style: true, // 첫날 확인 2가 「조각 수만큼 센다」면 false — 이야기 낭독도 책 한 줄 연출 하나로
  pause_mark: '<long pause>',
  budget: { production: 70, fix: 20, test: 10 },
  daily_limit: 100,
  spacing_ms: 7000, // 분당 10회 미만
  reset_hour_kst: 17, // 태평양 자정 = 한국 17시(겨울)
  page_gap_seconds: 0.35,
  tokens_per_second: 25,
  dollars_per_million: 9,
  drift_db: 3, // 같은 요청 앞 조각 중앙값과 크기 차
  drift_semitones: 3, // 같은 요청 앞 조각 중앙값과 음높이 차
  drift_pace_ratio: 1.35, // 낱말당 길이 비
  word_end_rise_semitones: 1, // 낱말 끝이 이만큼 오르면 고침
  min_loudness_db: -35,
})

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null }
}

const pickKnown = (obj) => {
  if (!obj || typeof obj !== 'object') return {}
  const src = obj.defaults && typeof obj.defaults === 'object' ? obj.defaults : obj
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
  if (b.production + b.fix + b.test > cfg.daily_limit) throw new Error(`하루 몫 합(${b.production + b.fix + b.test})이 하루 한도 ${cfg.daily_limit} 를 넘는다`)
  cfg.sources = { cast_quota: Object.keys(fromCast), quota_defaults: Object.keys(fromDefaults) }
  return cfg
}

export function loadCast() { return JSON.parse(fs.readFileSync(path.join(VOICE_DIR, 'cast.json'), 'utf8')) }

export function loadConfig() {
  const cast = loadCast()
  return { cast, cfg: mergeConfig(cast, readJson(path.join(VOICE_DIR, 'quota-defaults.json'))) }
}

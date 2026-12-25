// world-src/review/gemini.mjs (scripts/play/gemini-judge/gemini.mjs 를 그대로 옮김 — main 의 판정기와 같은 요청 · 열쇠 가리기)
// Gemini 그림 판정기 공용 모듈 — 요청 조립 · 모델 고르기 · 응답 꺼내기 · 열쇠 가리기 · 간단 스키마 검사.
// 열쇠는 호출하는 쪽이 process.env.GEMINI_API_KEY 에서 읽어 넘긴다. 이 모듈은 열쇠를 URL·로그·파일에 넣지 않는다(헤더 x-goog-api-key 만).
// 외부 패키지 없음(node 20 fetch). fetch·sleep 은 주입 가능(테스트는 네트워크 없이 돈다).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

export const API = 'https://generativelanguage.googleapis.com/v1beta'
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' }
export function mimeOf(file) {
  const m = MIME[path.extname(file).toLowerCase()]
  if (!m) throw new Error(`그림 형식을 모른다: ${path.basename(file)}`)
  return m
}

/** 인라인 그림 합계 상한(base64 전 바이트). generateContent 요청 전체 20MB 한도 아래로 둔다. */
export const INLINE_LIMIT = 14 * 1024 * 1024

/** 그림 파일 → inline_data 부분. bytes 를 넘기면 파일을 다시 읽지 않는다. */
export function imagePart(file, bytes = fs.readFileSync(file), mime = mimeOf(file)) {
  return { inline_data: { mime_type: mime, data: Buffer.from(bytes).toString('base64') } }
}

/** apps/web 에 이미 깔린 sharp(새 패키지 추가 아님). 없으면 null. */
export function loadSharp() {
  try { return createRequire(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../apps/web/package.json'))('sharp') } catch { return null }
}

/**
 * 투명 칸이 있는 그림은 흰 바탕에 눕혀 PNG 로 보낸다(Claude 가 본 화면과 같게).
 * 까닭(2026-12-25 실측): 섬 3 낱말 webp 는 투명 칸(알파 0)의 RGB 에 분홍 덩어리·조각이 숨어 있어, Gemini 가 알파를 버리고 그것을
 * 「배경 깨짐·분홍 블록」으로 보고 fail 을 냈다. 투명이 없으면 원본 그대로. 반환 { part, flattened }.
 */
export async function preparedImagePart(file, bytes = fs.readFileSync(file), { sharp = loadSharp() } = {}) {
  if (!sharp) throw new Error('sharp 를 못 읽음(apps/web 의존성) — 투명 그림을 흰 바탕에 눕힐 수 없다')
  const meta = await sharp(bytes).metadata()
  if (!meta.hasAlpha) return { part: imagePart(file, bytes), flattened: false }
  const png = await sharp(bytes).flatten({ background: '#ffffff' }).png().toBuffer()
  return { part: imagePart(file, png, 'image/png'), flattened: true }
}

/**
 * JSON Schema(codex-schema 모양) → Gemini responseSchema(OpenAPI 부분집합).
 * additionalProperties 는 지원하지 않아 뺀다 · type 은 대문자(OBJECT…) · enum 만 있으면 STRING · required/properties/items 는 그대로.
 */
export function toGeminiSchema(s) {
  if (Array.isArray(s)) return s.map(toGeminiSchema)
  if (!s || typeof s !== 'object') return s
  const out = {}
  for (const [k, v] of Object.entries(s)) {
    if (k === 'additionalProperties' || k === '$schema' || k === '$comment') continue
    if (k === 'properties') out.properties = Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, toGeminiSchema(pv)]))
    else if (k === 'items') out.items = toGeminiSchema(v)
    else if (k === 'type') out.type = String(v).toUpperCase()
    else out[k] = v
  }
  if (out.enum && !out.type) out.type = 'STRING'
  if (out.properties && !out.propertyOrdering) out.propertyOrdering = Object.keys(out.properties)
  return out
}

/** generateContent 요청 본문. parts = [{text}|{inline_data}]. */
export function buildRequest({ prompt, images = [], schema, temperature = 0 }) {
  return {
    contents: [{ role: 'user', parts: [{ text: prompt }, ...images] }],
    generationConfig: { temperature, responseMimeType: 'application/json', responseSchema: toGeminiSchema(schema) },
  }
}

/** 요청 본문 안 인라인 그림 바이트 합(디코드 기준 어림). */
export function inlineBytes(body) {
  let n = 0
  for (const c of body.contents ?? []) for (const p of c.parts ?? []) if (p.inline_data) n += Math.floor(p.inline_data.data.length * 3 / 4)
  return n
}

/** 문자열에서 열쇠를 가린다 — 넘긴 열쇠 그대로 · key= 쿼리 · AIza 로 시작하는 구글 열쇠 모양. */
export function redact(s, key) {
  let t = String(s ?? '')
  if (key) t = t.split(key).join('[REDACTED]')
  return t.replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]').replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
}

/** 모델 목록에서 기본 모델: 이름이 gemini-<숫자>-flash 인 것 중 판 번호가 가장 큰 것(lite·tts·image·preview 제외). */
export function pickFlash(names) {
  const ver = (n) => n.match(/^gemini-(\d+(?:\.\d+)*)-flash$/)?.[1]
  const cands = names.map((n) => n.replace(/^models\//, '')).filter((n) => ver(n))
  cands.sort((a, b) => {
    const x = ver(a).split('.').map(Number), y = ver(b).split('.').map(Number)
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (y[i] ?? 0) - (x[i] ?? 0)
    return 0
  })
  return cands[0] ?? null
}

async function readError(r, key) {
  let msg = ''
  try { const j = await r.json(); msg = j?.error?.message ?? JSON.stringify(j).slice(0, 300) } catch { msg = '' }
  return redact(`HTTP ${r.status}${msg ? ` ${msg.slice(0, 300)}` : ''}`, key)
}

/** 실제 모델 이름 목록(generateContent 지원). */
export async function listModels({ key, fetchImpl = fetch }) {
  if (!key) throw new Error('GEMINI_API_KEY 없음')
  const r = await fetchImpl(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } })
  if (!r.ok) throw new Error(await readError(r, key))
  const j = await r.json()
  return (j.models ?? []).filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent')).map((m) => m.name.replace(/^models\//, ''))
}

/** 모델 이름 확정: 인자로 받은 이름이면 목록에 있는지, 없으면 pickFlash. */
export async function resolveModel({ key, model, fetchImpl = fetch }) {
  const names = await listModels({ key, fetchImpl })
  if (model) { if (!names.includes(model)) throw new Error(`모델 목록에 없음: ${model}`); return model }
  const m = pickFlash(names)
  if (!m) throw new Error('flash 모델을 찾지 못함')
  return m
}

/** 응답에서 JSON 꺼내기. 막힘(blockReason)·빈 응답이면 throw. */
export function parseResponse(j) {
  const block = j?.promptFeedback?.blockReason
  if (block) throw new Error(`막힘: ${block}`)
  const cand = j?.candidates?.[0]
  const text = (cand?.content?.parts ?? []).filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('')
  if (!text) throw new Error(`빈 응답(finishReason ${cand?.finishReason ?? '?'})`)
  try { return JSON.parse(text) } catch { throw new Error('JSON 이 아닌 응답') }
}

/** generateContent 한 번(429·5xx 는 최대 retries 번 다시). 반환 { json, usage, modelVersion }. */
export async function generate({ key, model, body, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), retries = 3 }) {
  if (!key) throw new Error('GEMINI_API_KEY 없음')
  if (!/^[a-z0-9.-]+$/i.test(model ?? '')) throw new Error('모델 이름이 이상하다')
  if (inlineBytes(body) > INLINE_LIMIT) throw new Error(`인라인 그림이 너무 크다(${inlineBytes(body)} > ${INLINE_LIMIT} 바이트)`)
  const url = `${API}/models/${model}:generateContent`
  let last = null
  for (let a = 0; a <= retries; a++) {
    let r
    try {
      r = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) })
    } catch (e) { last = new Error(redact(`요청 실패: ${e?.message ?? e}`, key)); await sleep(2000 * (a + 1)); continue }
    if (r.ok) {
      const j = await r.json()
      return { json: parseResponse(j), usage: j.usageMetadata ?? null, modelVersion: j.modelVersion ?? model }
    }
    last = new Error(await readError(r, key))
    if (r.status !== 429 && r.status < 500) break
    await sleep(5000 * (a + 1))
  }
  throw last
}

/**
 * 아주 작은 JSON Schema 검사(type object/array/string/integer/number/boolean · enum · required · additionalProperties:false · items).
 * 문제 목록을 돌려준다(빈 배열 = 통과).
 */
export function validate(v, s, at = '$') {
  const errs = []
  if (s.enum && !s.enum.includes(v)) errs.push(`${at}: enum 밖 ${JSON.stringify(v)}`)
  const t = s.type
  if (t === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return [...errs, `${at}: object 아님`]
    for (const r of s.required ?? []) if (!(r in v)) errs.push(`${at}.${r}: 없음`)
    for (const [k, val] of Object.entries(v)) {
      if (s.properties?.[k]) errs.push(...validate(val, s.properties[k], `${at}.${k}`))
      else if (s.additionalProperties === false) errs.push(`${at}.${k}: 정의 밖 칸`)
    }
  } else if (t === 'array') {
    if (!Array.isArray(v)) return [...errs, `${at}: array 아님`]
    if (s.items) v.forEach((x, i) => errs.push(...validate(x, s.items, `${at}[${i}]`)))
  } else if (t === 'string' && typeof v !== 'string') errs.push(`${at}: string 아님`)
  else if (t === 'integer' && !Number.isInteger(v)) errs.push(`${at}: integer 아님`)
  else if (t === 'number' && typeof v !== 'number') errs.push(`${at}: number 아님`)
  else if (t === 'boolean' && typeof v !== 'boolean') errs.push(`${at}: boolean 아님`)
  return errs
}

/** runs.jsonl 한 줄 — 열쇠 칸은 받지 않는다(넘겨도 버림). */
export function runRecord({ mode, model, id, sha256: sha = null, ok, seconds = null, error = null, usage = null, at }, key) {
  const rec = { at, mode, model, id, ...(sha ? { sha256: sha } : {}), ok: !!ok, seconds }
  if (usage) rec.tokens = { prompt: usage.promptTokenCount ?? null, out: usage.candidatesTokenCount ?? null, thoughts: usage.thoughtsTokenCount ?? null }
  if (error) rec.error = redact(error, key).slice(0, 400)
  return rec
}

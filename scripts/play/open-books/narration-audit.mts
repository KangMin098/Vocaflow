// scripts/play/open-books/narration-audit.mts
// 낭독 듣기 판정(계약 판 16 · 21차 사용자 결정 2026-12-25) — 꾸러미의 클립 있는 모든 문장(clear·story 두 벌)을
// 러너와 다른 모델로 받아 적어 글과 대조하고, 관문 입력 기록 audit-records/<bundle_id>.json(narration-audit/1)을 쓴다.
// 뜻 가르기·clips_sha 는 관문과 같은 정의(apps/web/src/lib/play-factory/narration-audit.ts)를 쓴다.
// DB 는 읽기만(쓰기 0). 결과는 파일만. 받아 적기 = 10클립 한 번 · 어긋난 것만 하나씩 다시 듣기 · 429/5xx 는 기다렸다 다시.
// 모델 = 환경 AUDIT_MODEL(기본 gemini-pro-latest — 응답 gemini-3.1-pro-preview 확인 · gemini-3.7-flash 는 실제로 3.8-flash 가 응답해 쓰지 않음 · 러너 계열 gemini-3.8-flash·flash-latest 는 거부). 열쇠 = 환경 GEMINI_API_KEY 만
// (요청 헤더 x-goog-api-key 로만 · 로그·파일에 적지 않음).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/narration-audit.mts
//   (--bundle <꾸러미 id> | --books <책 id 목록 파일(줄마다)>) [--dry] [--max-calls N] [--force]
// --dry = 클립 수·내려받기·sha 만 보고 받아 적지 않음(API 0). --max-calls = 이 수를 넘기면 그 꾸러미 기록을 쓰지 않고 멈춤.
// 재실행 안전: 같은 elements_sha256·clips_sha·모델 기록이 있으면 건너뛴다(--force 로 다시).
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { SupabaseClient } from '@supabase/supabase-js'
import { auditClips, classifyMismatch, clipsSha, isRunnerModel, narrationAuditGate, NARRATION_AUDIT_SCHEMA, type AuditClip, type NarrationAuditChange, type NarrationAuditRecord } from '../../../apps/web/src/lib/play-factory/narration-audit'
// .mjs(형 없음) — 러너와 같은 받아 적기 대조(sameSpeech)
import { sameSpeech } from '../../kids/voice/gemini-tts.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const AUDIT_DIR = path.join(HERE, 'audit-records')
const TOOL = 'scripts/play/open-books/narration-audit.mts'
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const DRY = args.includes('--dry')
const FORCE = args.includes('--force')
const MAX_CALLS = val('max-calls') ? Number(val('max-calls')) : Infinity
// 29차(12-27 · Gemini 지출 상한) — Gemini 밖 길: ① --export <dir> 로 클립을 내려받아 <dir>/list.json([{id: sha256, path}])만 쓰고 멈춤
// ② 로컬 받아 적기(transformers.js Whisper 등)가 { tool, model, items:[{id: sha256, text}] } 를 만든다 ③ --heard <그 파일> 로 받아 적기 자리를 채우고
// --judge <파일>({ model, items:[{ id, set, verdict: 'same'|'changed', why }] } · Claude 하위 작업의 원문 대조 뜻 판정)로 어긋난 줄의 뜻을 정한다.
// --heard 를 쓰면 Gemini 를 부르지 않는다. 판정 파일에 없는 어긋남은 자동 분류(classifyMismatch)를 그대로 쓴다. 기록 model = 받아 적기 모델 · served_models 에 받아 적기·판정 모델.
const EXPORT_DIR = val('export')
const HEARD_FILE = val('heard')
const JUDGE_FILE = val('judge')
const HEARD = HEARD_FILE ? (JSON.parse(fs.readFileSync(HEARD_FILE, 'utf8')) as { tool: string; model: string; items: { id: string; text: string | null }[] }) : null
const JUDGE = JUDGE_FILE ? (JSON.parse(fs.readFileSync(JUDGE_FILE, 'utf8')) as { model: string; items: { id: string; set: string; verdict: 'same' | 'changed'; why?: string }[] }) : null
const MODEL = (HEARD ? HEARD.model : process.env.AUDIT_MODEL || 'gemini-pro-latest').trim()
if (isRunnerModel(MODEL)) throw new Error(`받아 적을 모델이 러너 계열이다(${MODEL}) — 다른 모델을 AUDIT_MODEL 로`)
const key = (process.env.GEMINI_API_KEY ?? '').trim()
if (!DRY && !EXPORT_DIR && !HEARD && !key) throw new Error('환경 GEMINI_API_KEY 가 없다(--env-file 로 넣는다)')
const exported: { id: string; path: string }[] = []

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient

type Row = { id: string; book_id: string; revision: number; elements: Record<string, unknown>; elements_sha256: string; book?: { title?: string } }
const SELECT = 'id,book_id,revision,elements,elements_sha256,book:library_books(title)'

async function targets(): Promise<Row[]> {
  const bundle = val('bundle')
  if (bundle) {
    const { data, error } = await db.from('play_book_bundles').select(SELECT).eq('id', bundle).single()
    if (error || !data) throw new Error('꾸러미를 찾지 못했다')
    return [data as unknown as Row]
  }
  const file = val('books')
  if (!file) throw new Error('--bundle <id> 또는 --books <파일> 이 필요하다')
  const ids = [...new Set(fs.readFileSync(file, 'utf8').split(/\r?\n/).map((x) => x.trim()).filter(Boolean))]
  const out: Row[] = []
  for (let at = 0; at < ids.length; at += 50) {
    const { data, error } = await db.from('play_book_bundles').select(SELECT).is('edition_id', null).in('book_id', ids.slice(at, at + 50)).order('revision', { ascending: false })
    if (error) throw new Error(error.message)
    const seen = new Set<string>()
    for (const r of (data ?? []) as unknown as Row[]) if (!seen.has(r.book_id)) { seen.add(r.book_id); out.push(r) }
  }
  const missing = ids.filter((id) => !out.some((r) => r.book_id === id))
  if (missing.length) console.log(`꾸러미 없음 ${missing.length}: ${missing.map((x) => x.slice(0, 8)).join(', ')}`)
  return out
}

// ── 받아 적기 ──
const API = 'https://generativelanguage.googleapis.com/v1beta'
let calls = 0
/** 응답 modelVersion — 요청 모델과 다른 모델(러너 계열)이 응답한 것을 잡는다(판 16 · served_models). */
let served = new Set<string>()
class CallLimit extends Error {}
const hide = (m: string) => (key ? m.split(key).join('***') : m).replace(/key=[^&\s]+/g, 'key=***')
async function gen(parts: unknown[]): Promise<string> {
  for (let t = 0; t < 6; t++) {
    if (calls >= MAX_CALLS) throw new CallLimit(`호출 상한 ${MAX_CALLS} 에 닿았다`)
    await new Promise((r) => setTimeout(r, 3000))
    calls++
    let res: Response
    try {
      res = await fetch(`${API}/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0 } }) })
    } catch (e) { console.log(`  받아 적기 연결 실패: ${hide(String((e as Error).message))} — 다시`); await new Promise((r) => setTimeout(r, 30000 * (t + 1))); continue }
    if (res.status === 200) { const j = await res.json() as { modelVersion?: string; candidates?: { content?: { parts?: { text?: string }[] } }[] }; served.add(typeof j.modelVersion === 'string' && j.modelVersion ? j.modelVersion : '(modelVersion 없음)'); return (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim() }
    if (res.status !== 429 && res.status < 500) throw new Error(`받아 적기 HTTP ${res.status}`)
    console.log(`  받아 적기 HTTP ${res.status} — ${30 * (t + 1)}초 뒤 다시`)
    await new Promise((r) => setTimeout(r, 30000 * (t + 1)))
  }
  throw new Error('받아 적기 거듭 실패')
}
const prompt = (k: number) => `You will hear ${k} separate English audio clips, attached in order as clip 1 to clip ${k}. Transcribe ALL speech in each clip verbatim. Output exactly ${k} lines, one per clip, in the form "<number>: <transcript>". No other text.`
const ONE = 'Transcribe all speech in this English audio clip verbatim. Output only the transcript, nothing else.'
const parse = (text: string, k: number): string[] | null => {
  const out: (string | null)[] = new Array(k).fill(null)
  for (const line of String(text).split(/\r?\n/)) { const m = line.match(/^\s*(?:clip\s*)?(\d+)\s*[:.)-]\s*(.*)$/i); if (m && +m[1] >= 1 && +m[1] <= k && out[+m[1] - 1] === null) out[+m[1] - 1] = m[2].trim() }
  return out.every((x) => x !== null) ? (out as string[]) : null
}
const mimeOf = (u: string) => (/\.mp3(\?|$)/i.test(u) ? 'audio/mpeg' : /\.ogg(\?|$)/i.test(u) ? 'audio/ogg' : /\.m4a(\?|$)/i.test(u) ? 'audio/mp4' : 'audio/wav')
const part = (c: AuditClip, buf: Buffer) => ({ inlineData: { mimeType: mimeOf(c.url), data: buf.toString('base64') } })

async function auditOne(r: Row): Promise<NarrationAuditRecord | null> {
  const title = r.book?.title ?? r.book_id.slice(0, 8)
  const clips = auditClips(r.elements)
  const cSha = clipsSha(r.elements)
  const outFile = path.join(AUDIT_DIR, `${r.id}.json`)
  if (!FORCE && fs.existsSync(outFile)) {
    try { const old = JSON.parse(fs.readFileSync(outFile, 'utf8')) as NarrationAuditRecord; if (old.elements_sha256 === r.elements_sha256 && old.clips_sha === cSha && old.model === MODEL) { console.log(`${title}: 같은 내용 기록 있음 — 건너뜀`); return old } } catch { /* 깨진 기록은 다시 만든다 */ }
  }
  const names: string[] = Array.isArray((r.elements.premeet as { names?: unknown } | undefined)?.names) ? ((r.elements.premeet as { names: unknown[] }).names.filter((x) => typeof x === 'string') as string[]) : []
  const nameSet = new Set(names.map((n) => n.toLowerCase()))
  const meaning: NarrationAuditChange[] = [], nameOnly: NarrationAuditChange[] = [], minor: NarrationAuditChange[] = []
  // 내려받기(주소마다 한 번 — 되풀이 문장은 같은 클립) · sha 대조
  const bytes = new Map<string, Buffer | null>()
  const items: { c: AuditClip; buf: Buffer }[] = []
  for (const c of clips) {
    if (!bytes.has(c.url)) { try { const res = await fetch(c.url); bytes.set(c.url, res.ok ? Buffer.from(await res.arrayBuffer()) : null) } catch { bytes.set(c.url, null) } }
    const buf = bytes.get(c.url)
    if (!buf) { meaning.push({ id: c.id, set: c.set, text: c.text, heard: null, kinds: ['download_fail'] }); continue }
    if (createHash('sha256').update(buf).digest('hex') !== c.sha256) { meaning.push({ id: c.id, set: c.set, text: c.text, heard: null, kinds: ['sha_mismatch'] }); continue }
    items.push({ c, buf })
  }
  console.log(`${title} (${r.id.slice(0, 8)} r${r.revision}): 클립 ${clips.length} · 받음 ${items.length} · 예상 호출 ${Math.ceil(items.length / 10)}+어긋남 수`)
  if (DRY) return null
  if (EXPORT_DIR) {
    fs.mkdirSync(EXPORT_DIR, { recursive: true })
    for (const p of items) { const f = path.join(EXPORT_DIR, `${p.c.sha256}.wav`); if (!fs.existsSync(f)) fs.writeFileSync(f, p.buf); if (!exported.some((x) => x.id === p.c.sha256)) exported.push({ id: p.c.sha256, path: f }) }
    return null
  }
  served = new Set<string>()
  const heard = new Map<AuditClip, string>()
  if (HEARD) {
    const byId = new Map(HEARD.items.map((x) => [x.id, x.text]))
    served.add(`${HEARD.model} (${HEARD.tool})`)
    if (JUDGE) served.add(JUDGE.model)
    for (const p of items) { const t = byId.get(p.c.sha256); if (typeof t === 'string') heard.set(p.c, t) }
  }
  for (let at = 0; !HEARD && at < items.length; at += 10) {
    const chunk = items.slice(at, at + 10)
    let lines = parse(await gen([...chunk.map((p) => part(p.c, p.buf)), { text: prompt(chunk.length) }]), chunk.length)
    if (!lines) { lines = []; for (const p of chunk) lines.push(await gen([part(p.c, p.buf), { text: ONE }])) }
    chunk.forEach((p, i) => heard.set(p.c, lines![i]))
  }
  for (const p of items) {
    if (HEARD && !heard.has(p.c)) continue
    let h = heard.get(p.c) ?? ''
    // 묶음에서 어긋난 것은 하나씩 다시 들어 확인(묶음 번호 밀림 오탐 줄이기)
    if (!HEARD && !sameSpeech(p.c.text, h, 'en', { names: nameSet })) h = await gen([part(p.c, p.buf), { text: ONE }])
    heard.set(p.c, h)
    if (sameSpeech(p.c.text, h, 'en', { names: nameSet })) continue
    const k = classifyMismatch(p.c.text, h, names)
    const row = { id: p.c.id, set: p.c.set, text: p.c.text, heard: h, kinds: k.kinds }
    const jv = JUDGE?.items.find((x) => x.id === p.c.id && x.set === p.c.set)
    if (jv) { (row as typeof row & { judge?: string }).judge = `${jv.verdict}${jv.why ? ` · ${jv.why}` : ''}`; if (jv.verdict === 'changed') meaning.push(row); else minor.push(row); continue }
    if (k.meaning) meaning.push(row)
    else if (k.kinds.includes('name')) nameOnly.push(row)
    else minor.push(row)
  }
  const runner = [...new Set(clips.map((c) => c.model).filter(Boolean))].join(',')
  const sets = [...new Set(clips.map((c) => c.set))]
  const rec: NarrationAuditRecord = {
    schema: NARRATION_AUDIT_SCHEMA, bundle_id: r.id, book_id: r.book_id, model: MODEL, served_models: [...served].sort(), runner_model: runner,
    elements_sha256: r.elements_sha256, clips_sha: cSha, sets, clips: clips.length, heard: heard.size,
    meaning_changes: meaning, name_only: nameOnly, minor, at: new Date().toISOString(), tool: TOOL,
  }
  fs.mkdirSync(AUDIT_DIR, { recursive: true })
  fs.writeFileSync(outFile, JSON.stringify(rec, null, 1) + '\n')
  const g = narrationAuditGate(rec, r.elements, r.elements_sha256)
  console.log(`  응답 모델 ${rec.served_models.join(', ') || '없음'}`)
  console.log(`  들음 ${rec.heard}/${rec.clips} · 뜻 어긋남 ${meaning.length} · 이름만 ${nameOnly.length} · 작은 차이 ${minor.length} · 관문 ${g.ok ? '통과' : g.reasons.join(', ')}`)
  for (const m of meaning) console.log(`  - ${m.id}/${m.set} ${m.kinds.join('+')}: 「${m.text}」→「${m.heard ?? ''}」`)
  return rec
}

const list = await targets()
let pass = 0, fail = 0
for (const r of list) {
  try {
    const rec = await auditOne(r)
    if (rec) { if (narrationAuditGate(rec, r.elements, r.elements_sha256).ok) pass++; else fail++ }
  } catch (e) {
    if (e instanceof CallLimit) { console.log(`멈춤: ${e.message} — ${r.id} 기록은 쓰지 않았다`); break }
    console.log(`실패 ${r.id}: ${hide(String((e as Error).message))}`)
    fail++
  }
}
if (EXPORT_DIR) { fs.writeFileSync(path.join(EXPORT_DIR, 'list.json'), JSON.stringify(exported, null, 1)); console.log(`내보냄 클립 ${exported.length} → ${EXPORT_DIR}/list.json`) }
console.log(JSON.stringify({ model: MODEL, bundles: list.length, pass, fail, calls, dry: DRY }))

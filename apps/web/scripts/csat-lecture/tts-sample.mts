// apps/web/scripts/csat-lecture/tts-sample.mts
//
// **강의 조각 하나를 Gemini-TTS(Cloud Text-to-Speech)로 뽑아 소리로 확인한다(지시문 5 §2).**
// SSML 대신 **지시문(prompt) + 본문(text)** 두 칸을 만든다. 지시문은 SPEC_V2 §5-6 의 초안 그대로다.
// 대본 표시 → 본문 표기 변환은 `--markup` 으로 고른다(어떤 대괄호 표기가 한국어에서 먹는지 비교용):
//   plain   — 표기 없음. `//` 는 「…」 말줄임으로, 속말 「」 · 후렴은 지시문만 믿는다
//   pause   — `//` → [short pause] · 큐 사이 → [medium pause] · 후렴 앞 [medium pause]
//   style   — pause + 속말 앞 [mimicking a student, higher pitch] · 후렴 앞 [crisp, forceful]
//   punct   — 구두점만. `//` → 「, 」 + 줄바꿈 · 속말은 큰따옴표 · 후렴 끝 「!」
// 인증: GOOGLE_TTS_API_KEY(또는 GOOGLE_API_KEY) API 키, 없으면 GOOGLE_CLOUD_ACCESS_TOKEN + GOOGLE_CLOUD_PROJECT.
// 실행 환경의 .env.local 을 앱과 같은 방식으로 읽는다. 키 · 토큰 값은 출력하지 않는다.
//
//   npx tsx scripts/csat-lecture/tts-sample.mts --bundle purpose-01 --item 2026#18 --kind lure --choice 3
//     [--markup plain|pause|style|punct|all] [--voice Kore|all] [--model gemini-2.5-pro-tts] [--dry]
//   (--dry = 지시문 · 본문만 쓰고 부르지 않는다)

import fs from 'node:fs'
import path from 'node:path'

function arg(name: string, fallback = ''): string {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : fallback
}
const has = (name: string) => process.argv.includes(`--${name}`)

/** .env.local 을 읽어 process.env 에 채운다(이미 있으면 두고) — 값은 어디에도 출력하지 않는다 */
function loadEnvLocal() {
  const p = path.resolve('.env.local')
  if (!fs.existsSync(p)) return
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
    if (!m || process.env[m[1]] != null) continue
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

/** SPEC_V2 §5-6 지시문 초안 — 특정 인물 흉내 지시는 넣지 않는다 */
export const LECTURE_PROMPT = [
  'Read this as a high-energy Korean exam-prep lecturer speaking directly to one high-school student: fast, warm, confident, never mocking.',
  'Text inside 「 」 (or marked as inner voice) is the student\'s own inner thought: raise the tone and lightly play it back as if imitating the student, then return to the lecturer voice.',
  'After every question, leave a half-beat pause before answering it.',
  'The refrain line must be spoken crisply and deliberately, word by word, with force.',
  'English words and phrases are read in clear American English pronunciation.',
].join(' ')

/** 바꿔 가며 비교할 목소리 — 여성 둘 · 남성 둘(Gemini-TTS 공용 목소리) */
export const VOICES = { female: ['Kore', 'Aoede'], male: ['Charon', 'Fenrir'] } as const
export const MARKUPS = ['plain', 'pause', 'style', 'punct'] as const
export type Markup = (typeof MARKUPS)[number]

type Short = { r: string; t: string; p?: number; s: (string | { en: string } | { to: string })[] }
type Frag = { cues: Short[] }

const flat = (s: string) => s.replace(/\s+/g, '')

/** 대본 조각 → 본문 표기. 후렴(refrain)이 든 문장은 따로 표시한다 */
export function fragmentText(f: Frag, markup: Markup, refrain?: string): string {
  const cuePieces: string[] = []
  for (const c of f.cues) {
    const parts: string[] = []
    for (const x of c.s) {
      if (typeof x !== 'string') {
        if ('en' in x) parts.push(x.en)
        continue // { to } = 화면 시점 표시 — 소리 없음
      }
      x.split('//').forEach((piece, i) => {
        const t = piece.trim()
        if (i > 0) parts.push(markup === 'plain' ? '…' : markup === 'punct' ? ',\n' : '[short pause]')
        if (!t) return
        parts.push(markRefrain(markInner(t, markup), markup, refrain))
      })
    }
    cuePieces.push(parts.join(' ').replace(/ ,\n/g, ',\n').replace(/\s+…\s+/g, '… '))
  }
  return cuePieces.join(markup === 'pause' || markup === 'style' ? '\n[medium pause]\n' : '\n\n')
}

function markInner(t: string, m: Markup): string {
  if (m === 'style') return t.replace(/「([^」]*)」/g, '[mimicking a student, higher pitch] 「$1」 [normal voice]')
  if (m === 'punct') return t.replace(/「([^」]*)」/g, '"$1"')
  return t
}

function markRefrain(t: string, m: Markup, refrain?: string): string {
  if (!refrain || !flat(t).includes(flat(refrain))) return t
  if (m === 'pause') return `[medium pause] ${t}`
  if (m === 'style') return `[medium pause] [crisp, forceful] ${t}`
  if (m === 'punct') return t.replace(/[.。]?\s*$/, '!')
  return t
}

async function authHeaders(): Promise<{ url: string; headers: Record<string, string>; via: string } | null> {
  const endpoint = 'https://texttospeech.googleapis.com/v1/text:synthesize'
  const keyName = process.env.GOOGLE_TTS_API_KEY ? 'GOOGLE_TTS_API_KEY' : process.env.GOOGLE_API_KEY ? 'GOOGLE_API_KEY' : null
  if (keyName) return { url: `${endpoint}?key=${encodeURIComponent(process.env[keyName]!)}`, headers: {}, via: keyName }
  if (process.env.GOOGLE_CLOUD_ACCESS_TOKEN && process.env.GOOGLE_CLOUD_PROJECT)
    return {
      url: endpoint,
      headers: { Authorization: `Bearer ${process.env.GOOGLE_CLOUD_ACCESS_TOKEN}`, 'x-goog-user-project': process.env.GOOGLE_CLOUD_PROJECT },
      via: 'GOOGLE_CLOUD_ACCESS_TOKEN',
    }
  return null
}

async function main() {
  const bundle = arg('bundle', 'purpose-01')
  const item = arg('item', '2026#18')
  const kind = arg('kind', 'lure') as 'open' | 'transform' | 'lure'
  const out = path.resolve(arg('out', '../../docs/csat-lecture/tts-sample'))
  const model = arg('model', 'gemini-2.5-pro-tts')
  const choice = arg('choice', '3')
  const size = arg('size', 'long') as 'long' | 'short'
  const markupArg = arg('markup', 'all')
  const voiceArg = arg('voice', 'Kore')
  const markups: Markup[] = markupArg === 'all' ? [...MARKUPS] : [markupArg as Markup]
  const voices: string[] = voiceArg === 'all' ? [...VOICES.female, ...VOICES.male] : [voiceArg]

  const lec = JSON.parse(fs.readFileSync(path.resolve(`src/lib/csat/bundles/${bundle}.lecture.json`), 'utf8')) as {
    spec: string
    refrain?: string
    items: Record<string, { open?: Frag; transform?: Frag; lures?: Record<string, { long?: Frag; short?: Frag }> }>
  }
  const it = lec.items[item]
  const frag = kind === 'lure' ? it?.lures?.[choice]?.[size] : it?.[kind]
  if (!frag) throw new Error(`조각 없음: ${bundle} ${item} ${kind}`)
  const base = `${bundle}.${item.replace('#', '-')}.${kind === 'lure' ? `lure${choice}-${size}` : kind}`
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, `${base}.prompt.txt`), LECTURE_PROMPT + '\n')
  for (const m of markups) fs.writeFileSync(path.join(out, `${base}.${m}.txt`), fragmentText(frag, m, lec.refrain) + '\n')
  if (has('dry')) {
    console.log(`지시문 · 본문만 썼다(${markups.join(', ')}):`, out)
    return
  }
  loadEnvLocal()
  const auth = await authHeaders()
  if (!auth) {
    console.log('인증 없음 — GOOGLE_TTS_API_KEY, 또는 GOOGLE_CLOUD_ACCESS_TOKEN + GOOGLE_CLOUD_PROJECT 가 필요하다')
    process.exit(2)
  }
  for (const m of markups)
    for (const v of voices) {
      const text = fragmentText(frag, m, lec.refrain)
      const config = { voice: { languageCode: 'ko-KR', name: v, modelName: model }, audioConfig: { audioEncoding: 'MP3' } }
      const res = await fetch(auth.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth.headers },
        body: JSON.stringify({ input: { prompt: LECTURE_PROMPT, text }, ...config }),
      })
      const body = (await res.json()) as { audioContent?: string; error?: { code: number; status: string } }
      if (!res.ok || !body.audioContent) {
        // 메시지에 키가 섞일 수 있어 상태 · 코드만 낸다
        console.log(`실패 ${m}/${v} ${res.status} ${body.error?.status ?? ''} (인증 ${auth.via})`)
        process.exitCode = 3
        continue
      }
      const name = `${base}.${m}.${v}`
      fs.writeFileSync(path.join(out, `${name}.mp3`), Buffer.from(body.audioContent, 'base64'))
      fs.writeFileSync(
        path.join(out, `${name}.settings.json`),
        JSON.stringify({ api: 'texttospeech.googleapis.com/v1/text:synthesize', model, markup: m, prompt: `${base}.prompt.txt`, text: `${base}.${m}.txt`, ...config, spec: lec.spec, auth: auth.via }, null, 2) + '\n',
      )
      console.log('썼다:', path.join(out, `${name}.mp3`))
    }
}

void main()

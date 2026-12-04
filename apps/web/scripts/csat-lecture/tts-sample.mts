// apps/web/scripts/csat-lecture/tts-sample.mts
//
// **강의 조각 하나를 Google Cloud Text-to-Speech 로 뽑아 소리로 확인한다(지시문 4 §4-6).**
// 규격 v2.1 표기를 SSML 로 옮긴다: 한국어 안의 ` // ` → <break time="500ms"/> · 큐 사이 p → <break> ·
// 영어 조각 → <lang xml:lang="en-US"> · 한 방(punch) 문장 → <emphasis level="strong">.
// 키는 실행 환경(.env.local 을 앱과 같은 방식으로 읽음)의 GOOGLE_TTS_API_KEY, 없으면 GOOGLE_API_KEY. 키 값은 출력하지 않는다.
//
//   npx tsx scripts/csat-lecture/tts-sample.mts --bundle purpose-01 --item 2026#18 --kind transform --out ../../docs/csat-lecture/tts-sample
//   [--voice ko-KR-Chirp3-HD-Charon] [--dry]   (--dry = SSML 만 쓰고 부르지 않는다)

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

type Short = { r: string; t: string; p?: number; s: (string | { en: string } | { to: string })[] }
type Frag = { cues: Short[]; punch?: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const flat = (s: string) => s.replace(/\s+/g, '')

export function fragmentSsml(f: Frag): string {
  const parts: string[] = []
  f.cues.forEach((c, ci) => {
    for (const x of c.s) {
      if (typeof x !== 'string') {
        if (!('en' in x)) continue // 큐 안 시점 표시(v2.2) — 소리 없음
        parts.push(`<lang xml:lang="en-US">${esc(x.en)}</lang>`)
        continue
      }
      x.split('//').forEach((piece, i) => {
        if (i > 0) parts.push('<break time="500ms"/>')
        const t = piece.trim()
        if (!t) return
        // 한 방이 든 문장만 세게
        if (f.punch && flat(t).includes(flat(f.punch))) {
          const at = t.indexOf(f.punch)
          parts.push(at >= 0 ? `${esc(t.slice(0, at))}<emphasis level="strong">${esc(f.punch)}</emphasis>${esc(t.slice(at + f.punch.length))}` : `<emphasis level="strong">${esc(t)}</emphasis>`)
        } else parts.push(esc(t))
      })
    }
    if (ci < f.cues.length - 1) parts.push(`<break time="${c.p ?? 500}ms"/>`)
  })
  // 속말 인용 「…」 = 어조 전환(4B §6) — 조금 높고 빠르게
  const body = parts.join(' ').replace(/「([^」]*)」/g, '<prosody pitch="+2st" rate="110%">$1</prosody>')
  return `<speak>${body}</speak>`
}

async function main() {
  const bundle = arg('bundle', 'purpose-01')
  const item = arg('item', '2026#18')
  const kind = arg('kind', 'lure') as 'open' | 'transform' | 'lure'
  const out = path.resolve(arg('out', '../../docs/csat-lecture/tts-sample'))
  const voice = arg('voice', 'ko-KR-Chirp3-HD-Charon')
  const choice = arg('choice', '3')
  const size = arg('size', 'long') as 'long' | 'short'
  const lec = JSON.parse(fs.readFileSync(path.resolve(`src/lib/csat/bundles/${bundle}.lecture.json`), 'utf8')) as { spec: string; items: Record<string, { open?: Frag; transform?: Frag; lures?: Record<string, { long?: Frag; short?: Frag }> }> }
  const it = lec.items[item]
  const frag = kind === 'lure' ? it?.lures?.[choice]?.[size] : it?.[kind]
  if (!frag) throw new Error(`조각 없음: ${bundle} ${item} ${kind}`)
  const ssml = fragmentSsml(frag)
  const base = `${bundle}.${item.replace('#', '-')}.${kind === 'lure' ? `lure${choice}-${size}` : kind}`
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, `${base}.ssml.xml`), ssml + '\n')
  const config = { voice: { languageCode: 'ko-KR', name: voice }, audioConfig: { audioEncoding: 'MP3', speakingRate: 1.08, pitch: 0 } }
  if (has('dry')) {
    console.log('SSML 만 썼다:', path.join(out, `${base}.ssml.xml`))
    return
  }
  loadEnvLocal()
  const keyName = process.env.GOOGLE_TTS_API_KEY ? 'GOOGLE_TTS_API_KEY' : process.env.GOOGLE_API_KEY ? 'GOOGLE_API_KEY' : null
  if (!keyName) {
    console.log('키 없음 — GOOGLE_TTS_API_KEY 가 필요하다')
    process.exit(2)
  }
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(process.env[keyName]!)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input: { ssml }, ...config }),
  })
  const body = (await res.json()) as { audioContent?: string; error?: { code: number; status: string; message: string } }
  if (!res.ok || !body.audioContent) {
    // 메시지에 키가 섞일 수 있어 상태 · 코드만 낸다
    console.log(`실패 ${res.status} ${body.error?.status ?? ''} (키 이름 ${keyName})`)
    process.exit(3)
  }
  fs.writeFileSync(path.join(out, `${base}.${voice}.mp3`), Buffer.from(body.audioContent, 'base64'))
  fs.writeFileSync(path.join(out, `${base}.${voice}.settings.json`), JSON.stringify({ api: 'texttospeech.googleapis.com/v1/text:synthesize', input: 'ssml', ssml: `${base}.ssml.xml`, ...config, spec: lec.spec, keyName }, null, 2) + '\n')
  console.log('썼다:', path.join(out, `${base}.${voice}.mp3`))
}

void main()

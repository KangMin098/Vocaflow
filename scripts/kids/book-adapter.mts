// scripts/kids/book-adapter.mts
// 책 어댑터 CLI — 승인된 책 꾸러미 + 원문 책 → Play book 활동(로컬 webp·wav + SHA-256).
// Run (apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json ../../scripts/kids/book-adapter.mts placement --bundle <bundle uuid> --out <placement.json>
//   (배치 파일에서 그림 속 낱말 위치를 확인하고 "reviewed": true)
//   pnpm exec tsx --tsconfig tsconfig.json ../../scripts/kids/book-adapter.mts build --placement <placement.json>
// DB 는 읽기만 한다. 원문 글은 바꾸지 않는다. 낭독(Readalong) 음원은 쓰지 않고 쪽 음성을 설치형 음성으로 새로 만든다.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { createClient } from '@supabase/supabase-js'
import { buildBookActivity, checkPlacement, pageAsset, placementDraft, type BookPlacement } from '../../apps/web/src/lib/play-factory/book-adapter'

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
// sharp 는 apps/web 의존성 — scripts/ 에서는 그 위치로 해석한다.
const sharp = createRequire(path.join(repository, 'apps/web/package.json'))('sharp') as typeof import('sharp')
for (const line of fs.readFileSync(path.join(repository, 'apps/web/.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const command = args[0]
const opt = (name: string) => { const i = args.indexOf(name); if (i < 0 || !args[i + 1]) throw new Error(`필요: ${name}`); return args[i + 1] }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
const ARCHIVED = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/book-reader-assets\//
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex')

async function loadBundleAndBook(bundleId: string) {
  const { data: bundle, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements').eq('id', bundleId).single()
  if (error || !bundle) throw new Error('꾸러미를 찾지 못했다')
  if (bundle.status !== 'approved') throw new Error(`꾸러미가 승인 상태가 아니다(${bundle.status})`)
  const { data: book, error: bErr } = await db.from('library_books').select('id,title,illustrations,curation_metadata').eq('id', bundle.book_id).single()
  if (bErr || !book) throw new Error('책을 찾지 못했다')
  const ills = (Array.isArray(book.illustrations) ? book.illustrations : []) as { url?: string; alt?: string; idx?: number }[]
  const pages = [...ills].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  if (!pages.length || pages.some((p) => !ARCHIVED.test(p.url ?? ''))) throw new Error('보관되지 않은 삽화가 있다')
  const attribution = (book.curation_metadata as { publication_attribution?: { credit?: string } } | null)?.publication_attribution
  if (!attribution?.credit) throw new Error('출처 표기(publication_attribution)가 없다')
  return { bundle, book, pages, attribution }
}

async function main() {
  if (command === 'placement') {
    const { bundle, book, pages } = await loadBundleAndBook(opt('--bundle'))
    const draft = placementDraft({ bookId: book.id, bundleId: bundle.id, bundleRevision: bundle.revision, title: book.title, pageTexts: pages.map((p) => p.alt ?? ''), bundleWords: (bundle.elements as { words?: string[] }).words ?? [] })
    const out = path.resolve(opt('--out'))
    await writeFile(out, JSON.stringify(draft, null, 2) + '\n', { flag: 'wx' })
    const empty = draft.pages.filter((p) => p.spots.length === 0).map((p) => p.page + 1)
    console.log(`배치 초안: ${out}\n  ${draft.pages.length}쪽 · 낱말 없는 쪽 ${empty.length ? empty.join(', ') : '없음'} — 그림을 보고 위치·낱말을 채운 뒤 reviewed=true`)
    return
  }
  if (command === 'build') {
    const placementFile = path.resolve(opt('--placement'))
    const placement = JSON.parse(await readFile(placementFile, 'utf8')) as BookPlacement
    const { bundle, book, pages, attribution } = await loadBundleAndBook(placement.bundle_id)
    if (placement.book_id !== book.id || placement.bundle_revision !== bundle.revision) throw new Error('배치 파일이 현재 승인 꾸러미 개정과 다르다')
    const texts = pages.map((p) => (p.alt ?? '').trim())
    const issues = checkPlacement(placement, pages.length)
    if (issues.length) throw new Error(issues.join('\n'))
    const dir = path.join(repository, 'apps/web/public', 'kids/media/books', placement.slug)
    await mkdir(dir, { recursive: true })
    const assets: Record<string, string> = {}
    for (let i = 0; i < pages.length; i++) {
      const res = await fetch(pages[i].url!)
      if (!res.ok) throw new Error(`삽화 내려받기 실패 ${i + 1}쪽: HTTP ${res.status}`)
      const webp = await sharp(Buffer.from(await res.arrayBuffer())).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
      const rel = pageAsset(placement.slug, i, 'webp')
      const file = path.join(repository, 'apps/web/public', rel)
      if (fs.existsSync(file) && sha(fs.readFileSync(file)) !== sha(webp)) throw new Error(`기존 그림과 다르다(새 slug 로): ${rel}`)
      if (!fs.existsSync(file)) await writeFile(file, webp)
      assets[rel] = sha(webp)
    }
    const request = { slug: placement.slug, clips: texts.map((t, i) => ({ file: path.basename(pageAsset(placement.slug, i, 'wav')), transcript: t || '...' })) }
    const requestFile = path.join(dir, 'audio-request.json')
    await writeFile(requestFile, JSON.stringify(request, null, 2) + '\n')
    const run = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', path.join(repository, 'scripts/kids/book-audio.ps1'), '-RequestFile', requestFile, '-OutputDirectory', dir], { stdio: 'inherit', windowsHide: true })
    fs.rmSync(requestFile)
    if (run.status !== 0) throw new Error('쪽 음성 생성 실패')
    for (let i = 0; i < pages.length; i++) {
      const rel = pageAsset(placement.slug, i, 'wav')
      assets[rel] = sha(fs.readFileSync(path.join(repository, 'apps/web/public', rel)))
    }
    const el = bundle.elements as { talk_card: { question_ko: string; answer_en: string }; home_mission_ko: string }
    const credit = { text: attribution.credit!, license: (attribution as { license?: string }).license ?? 'CC BY 4.0' }
    const activity = buildBookActivity({ placement, pageTexts: texts, activityId: `${placement.slug}-book`, credit, guardian: { talkKo: el.talk_card.question_ko, answerEn: el.talk_card.answer_en, missionKo: el.home_mission_ko } })
    const record = {
      schema: 'vocaflow/play-book-adaptation@1',
      book_id: book.id, title: book.title, bundle_id: bundle.id, bundle_revision: bundle.revision,
      placement_sha256: sha(Buffer.from(JSON.stringify(placement))),
      voice: { pipeline: 'installed_voice', voice: 'Microsoft Zira Desktop', pronunciation_review: 'pending' },
      attribution: attribution,
      assets,
      activity,
      bundle: bundle.elements,
    }
    const outDir = path.join(repository, 'scripts/kids/book-adaptations')
    await mkdir(outDir, { recursive: true })
    const out = path.join(outDir, `${placement.slug}.json`)
    await writeFile(out, JSON.stringify(record, null, 2) + '\n')
    console.log(`어댑트 완료: ${out}\n  ${pages.length}쪽 · 자산 ${Object.keys(assets).length}개(SHA-256 기록) · 발음 검수 대기`)
    return
  }
  throw new Error('usage: book-adapter.mts placement --bundle <id> --out <file> | build --placement <file>')
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1) })

// scripts/play/open-books/press-clips-r18.mts
// 열리는 책 18차 — 계약 판 15 들으며 읽기 「눌러 들을 낱말」의 낱말 클립 요청 범위(읽기만 · DB 0 · 대기열·장부·색인 쓰기 0 · TTS 0 · 시계를 읽지 않는다).
//   입력: 17차 계획 reviews/r17/build-plan.json 의 listen_read_plan(통과 60권 · 16차 셈 press_words) + reviews/r17/judge/chunk-*.json 의 쪽 글(쪽 글 검사용).
//   책 집합 둘: 60권 그대로 · 59권(Sister Where Does the Sun Go at Night? 71dac5c6… 중복이라 이번에 넣지 않음).
//   낱말 클립 열쇠: 실제로 만들어진·대기 중인 낱말 클립은 모두 공용 `word/<w>`(main 장부·대기열 · 출력 /kids/media/<revision>/word/<w>.wav · 목소리 cast.roles.model ·
//     말투 cast.content_styles.word · kind/group 'word' · 생산 길 · 우선 2). 판 3 §7 의 `word/<w>@<bookId>`(그 책 문장 속) 는 만든 것도 만드는 도구도 없다 — 개수만 적는다.
//   「있음」 판정(실제 코드 그대로): ① 색인 voice-g1.json `word` 맵(앱 wordClipSrc) ② 장부 ledger.clips 열쇠(assemble.mjs segmentKey = 글+목소리+말투+모델 · dedupe)
//     「대기 중」: queue.json 의 queued·sent 항목 조각 열쇠(queue.mjs enqueue 의 live — 같은 열쇠는 다시 넣지 않는다). 나머지 = 없음 → assemble(cfg) 로 요청을 묶는다.
//   sha: 요청 id 범위 = 요청 id 정렬 · \n · sha256(cli.mjs scopeSha · enqueue-r17 과 같음) · 낱말 범위 = `word/<w>\t<글>` 정렬 · \n · sha256.
//   한국어 음성 없음(영어 낱말만 · targets.mjs textCheck/blockedReason 으로 확인).
// 실행(admin apps/web): node ../../node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.json ../../scripts/play/open-books/press-clips-r18.mts
//   [--voice-root D:/workspace/Vocaflow-main-serving] [--plan <build-plan.json>] [--judge <judge 폴더>] [--out <json>] [--md <md>] [--at <ISO>]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { checkListenRead } from '../../../apps/web/src/lib/play-factory/book-bundle'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const VOICE_ROOT = path.resolve(val('voice-root') ?? 'D:/workspace/Vocaflow-main-serving')
const PLAN = path.resolve(val('plan') ?? path.join(HERE, 'reviews/r17/build-plan.json'))
const JUDGE = path.resolve(val('judge') ?? path.join(HERE, 'reviews/r17/judge'))
const OUT = path.resolve(val('out') ?? path.join(HERE, 'reviews/r18/press-clips.json'))
const MD = path.resolve(val('md') ?? OUT.replace(/\.json$/, '.md'))
const AT = val('at') ?? '2026-12-25T00:00:00.000Z' // 계획 시각 고정 — 같은 입력이면 같은 파일
const EXCLUDE = ['71dac5c6-23dc-4126-a4e8-5d77601dc618'] // Sister Where Does the Sun Go at Night? — 중복이라 이번에 넣지 않음

const QDIR = path.join(VOICE_ROOT, 'scripts/kids/voice/queue')
const imp = (f: string) => import(pathToFileURL(path.join(QDIR, f)).href)
const { loadConfig } = await imp('config.mjs')
const { assemble, dedupe, segmentKey, totals } = await imp('assemble.mjs')
const { textCheck } = await imp('targets.mjs')
const { scopeSha } = await imp('cli.mjs')

const sha = (s: string | Buffer) => crypto.createHash('sha256').update(s).digest('hex')
const readJ = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))
const fileSha = (f: string) => sha(fs.readFileSync(f))

type PlanBook = { bookId: string; title: string; band: string; press_words: string[] }
const planRaw = readJ(PLAN)
const plan: PlanBook[] = planRaw.listen_read_plan
if (!Array.isArray(plan) || plan.length !== 60) throw new Error(`listen_read_plan 60권이 아니다: ${plan?.length}`)

// 쪽 글(17차 내보내기 · pagesSha 로 묶임) — 판 15 checkListenRead 로 press_words 가 쪽 글에 있는지 본다
const pagesOf = new Map<string, { pagesSha: string; texts: string[] }>()
for (const f of fs.readdirSync(JUDGE).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
  for (const it of readJ(path.join(JUDGE, f)).items as { bookId: string; pagesSha: string; pages: { text: string }[] }[]) pagesOf.set(it.bookId, { pagesSha: it.pagesSha, texts: it.pages.map((p) => p.text ?? '') })
}
const basis = { words: 'r16 frequent-300-final', names: 'names-v14', threshold: 0.95 }
const pageCheck = plan.map((b) => {
  const p = pagesOf.get(b.bookId)
  return { bookId: b.bookId, issues: p ? checkListenRead({ version: 1, press_words: b.press_words, basis }, p.texts) : ['쪽 글 없음(17차 내보내기에 없음)'] }
}).filter((r) => r.issues.length)

// 대기열 런타임(main · git 밖) — 읽기만
const { cast, cfg } = loadConfig()
const ledgerFile = path.join(QDIR, 'ledger.json'), queueFile = path.join(QDIR, 'queue.json')
const indexFile = path.join(VOICE_ROOT, 'apps/web/src/lib/play-content/voice-g1.json')
const ledger = readJ(ledgerFile), queue = readJ(queueFile), index = readJ(indexFile)
const indexWord: Record<string, string> = index.word ?? {}
const ledgerIds = new Set(Object.values(ledger.clips as Record<string, { id?: string; aliases?: string[] }>).flatMap((c) => [c.id, ...(c.aliases ?? [])]).filter(Boolean) as string[])
type QSeg = { id: string; key?: string }
const items = queue.items as { state: string; kind: string; segments: QSeg[] }[]
const liveKeys = new Set(items.filter((i) => i.state === 'queued' || i.state === 'sent').flatMap((i) => i.segments.map((s) => s.key)).filter(Boolean) as string[])
const queuedIds = new Set(items.filter((i) => i.state === 'queued' || i.state === 'sent').flatMap((i) => i.segments.map((s) => s.id)))
const fixOnlyIds = new Set(items.filter((i) => i.state === 'fix').flatMap((i) => i.segments.map((s) => s.id)))
const allAtIds = new Set([...ledgerIds, ...items.flatMap((i) => i.segments.map((s) => s.id)), ...Object.keys(indexWord)].filter((id) => id.includes('@')))

const voice = cast.roles.model.voice as string
const style = cast.content_styles.word as string
if (!voice || !style) throw new Error('cast 의 model 목소리·낱말 말투가 없다')
// 대기열의 실제 낱말 조각(kind word · 열쇠 있음)으로 이 도구의 조각 모양(글·목소리·말투·모델 → 열쇠)이 같은지 본다
const qWord = items.filter((i) => i.kind === 'word').flatMap((i) => i.segments as (QSeg & { text: string; voice: string; style: string; model: string; out: string })[]).filter((x) => x.key)
const qWordNow = qWord.filter((x) => x.style === style) // 앞 말투(roles.model.style)로 넣은 조각은 따로 센다
const probeOk = qWordNow.length ? qWordNow.every((x) => x.key === segmentKey({ text: x.text, voice, style, model: cfg.model }) && x.out === `/kids/media/${cast.revision}/word/${x.text}.wav`) : null
// 장부의 낱말 클립 말투 — 앞 말투(cast.roles.model.style)로 만든 것은 열쇠가 달라 코드가 다시 만든다(같은 id 로 따로 센다)
const ledgerWordStyles = Object.values(ledger.clips as Record<string, { id: string; style: string }>).filter((c) => c.id?.startsWith('word/')).reduce<Record<string, number>>((a, c) => { const k = c.style === style ? 'content_styles.word' : c.style === cast.roles.model.style ? 'roles.model.style(앞 말투)' : 'other'; a[k] = (a[k] ?? 0) + 1; return a }, {})

type Status = 'indexed' | 'ledger' | 'queued' | 'missing'
const REQS = new Map<number, { id: string }[]>() // 책 수 → 요청(대기열 넣기용 · 결과 파일에는 안 씀)
function scopeFor(books: PlanBook[]) {
  const order: string[] = []
  const booksOf = new Map<string, string[]>()
  for (const b of books) for (const w of b.press_words) { if (!booksOf.has(w)) { booksOf.set(w, []); order.push(w) } booksOf.get(w)!.push(b.bookId) }
  const lemmaOnly: { bookId: string; word: string }[] = []
  for (const b of books) {
    const p = pagesOf.get(b.bookId)
    if (!p) continue
    const lit = new Set(p.texts.join(' ').toLowerCase().replace(/[’']/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? [])
    for (const w of b.press_words) if (!lit.has(w)) lemmaOnly.push({ bookId: b.bookId, word: w })
  }
  const segs = order.map((w, i) => ({
    id: `word/${w}`, out: `/kids/media/${cast.revision}/word/${w}.wav`, group: 'word', kind: 'word', lane: 'production', priority: 2, lang: 'en',
    text: w, voice, style, model: cfg.model, order: i, book_count: booksOf.get(w)!.length,
  }))
  const rejected = segs.map((s) => ({ id: s.id, why: textCheck(s) as string[] })).filter((r) => r.why.length)
  const ok = segs.filter((s) => !rejected.some((r) => r.id === s.id))
  const status = new Map<string, Status>()
  const idOnly: string[] = [], fixOnly: string[] = []
  for (const s of ok) {
    const key = segmentKey(s)
    if (indexWord[s.id]) status.set(s.id, 'indexed')
    else if (ledger.clips[key]) status.set(s.id, 'ledger')
    else if (liveKeys.has(key)) status.set(s.id, 'queued')
    else {
      status.set(s.id, 'missing')
      if (ledgerIds.has(s.id) || queuedIds.has(s.id)) idOnly.push(s.id) // 같은 id 이나 열쇠(글·목소리·말투·모델)가 다름 — 코드는 새로 만든다
      if (fixOnlyIds.has(s.id)) fixOnly.push(s.id)
    }
  }
  const missing = ok.filter((s) => status.get(s.id) === 'missing')
  const { fresh, reused } = dedupe(missing, ledger.clips)
  const requests = assemble(fresh, cfg) as { id: string; seconds: number; segments: { id: string }[]; lane: string }[]
  REQS.set(books.length, requests)
  const t = totals(requests, cfg)
  const cnt = (st: Status) => [...status.values()].filter((v) => v === st).length
  const wordLines = (ss: { id: string; text: string }[]) => ss.map((s) => `${s.id}\t${s.text}`).sort()
  const perDay = cfg.word_daily_max ?? null
  return {
    books: books.length,
    books_sha: sha(books.map((b) => b.bookId).sort().join('\n')),
    press_entries: books.reduce((a, b) => a + b.press_words.length, 0),
    words: order.length,
    words_sha: sha(wordLines(segs).join('\n')),
    text_check_rejected: rejected,
    status: { indexed: cnt('indexed'), ledger: cnt('ledger'), queued: cnt('queued'), missing: cnt('missing') },
    missing_words: missing.length,
    missing_words_sha: sha(wordLines(missing).join('\n')),
    id_only_matches: idOnly.sort(),
    lemma_only: { entries: lemmaOnly.length, words: [...new Set(lemmaOnly.map((x) => x.word))].sort() },
    fix_state_only: fixOnly.sort(),
    dedupe_reused: reused.length,
    requests: requests.length,
    request_segments: t.segments,
    seconds: t.seconds, minutes: t.minutes, audio_tokens: t.audioTokens, dollars: t.dollars,
    request_ids_sha: scopeSha(requests.map((r) => r.id)),
    word_daily_max: perDay,
    days_at_word_daily_max: perDay ? Math.ceil(requests.length / perDay) : null,
    per_book_at_ids: { ids: books.reduce((a, b) => a + b.press_words.length, 0), existing: books.reduce((a, b) => a + b.press_words.filter((w) => allAtIds.has(`word/${w}@${b.bookId}`)).length, 0) },
    request_ids: requests.map((r) => r.id).sort(),
    word_status: segs.map((s) => ({ id: s.id, book_count: s.book_count, status: status.get(s.id) ?? 'rejected' })),
  }
}

const s60 = scopeFor(plan)
const s59 = scopeFor(plan.filter((b) => !EXCLUDE.includes(b.bookId)))
if (s59.books !== 59) throw new Error(`59권이 아니다: ${s59.books}`)
const out = {
  at: AT,
  tool: 'scripts/play/open-books/press-clips-r18.mts',
  writes: { db: 0, queue: 0, ledger: 0, index: 0, tts: 0 },
  inputs: {
    plan: { file: path.relative(path.resolve(HERE, '../../..'), PLAN).replace(/\\/g, '/'), sha256: fileSha(PLAN), plan_sha: planRaw.summary?.plan_sha ?? null },
    queue: { file: queueFile.replace(/\\/g, '/'), sha256: fileSha(queueFile), items: items.length },
    ledger: { file: ledgerFile.replace(/\\/g, '/'), sha256: fileSha(ledgerFile), clips: Object.keys(ledger.clips).length },
    index: { file: indexFile.replace(/\\/g, '/'), sha256: fileSha(indexFile), word_map: Object.keys(indexWord).length },
    config: { model: cfg.model, words_per_request: cfg.words_per_request, request_max_seconds: cfg.request_max_seconds, word_daily_max: cfg.word_daily_max ?? null, revision: cast.revision, voice, style },
  },
  clip_key: {
    used: 'word/<w>',
    out: `/kids/media/${cast.revision}/word/<w>.wav`,
    evidence: 'main 장부 ledger.clips 의 낱말 클립과 queue.json kind word 조각이 모두 word/<w>(@ 없음) · 앱 GuideBookReader wordClipSrc(`word/${w}`) · 판 3 §7 wordClipIds',
    probe_queue_word_segments: { all: qWord.length, content_style: qWordNow.length },
    probe_key_matches_queue: probeOk,
    ledger_word_styles: ledgerWordStyles,
    per_book_form: 'word/<w>@<bookId> — 판 3 §7 두 번째 id(그 책 문장 속). 장부·대기열·색인 어디에도 없고 만드는 도구도 없다(개수만).',
  },
  excluded: EXCLUDE.map((id) => ({ bookId: id, title: plan.find((b) => b.bookId === id)?.title ?? null, why: '중복 — 이번에 넣지 않음' })),
  page_check: { books_checked: plan.length - pageCheck.filter((r) => r.issues[0]?.startsWith('쪽 글 없음')).length, issues: pageCheck },
  scope60: s60,
  scope59: s59,
}
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n')

const row = (label: string, s: typeof s60) => `| ${label} | ${s.books} | ${s.press_entries} | ${s.words} | ${s.status.indexed} | ${s.status.ledger} | ${s.status.queued} | ${s.status.missing} | ${s.text_check_rejected.length} | ${s.requests} | ${s.seconds} (${s.minutes}분) | ${s.days_at_word_daily_max ?? '-'} |`
const L = [
  '# 열리는 책 18차 — 들으며 읽기 낱말 클립 요청 범위(계획만 · 대기열에 넣지 않음)',
  '',
  `> 도구 \`scripts/play/open-books/press-clips-r18.mts\` · 시각 ${AT} · 쓰기 0(DB·대기열·장부·색인·TTS). 계약 판 15 \`elements.listen_read\`. 낱말 클립은 영어 TTS 라 **별도 승인** 대상이다.`,
  '',
  `- 입력: \`${out.inputs.plan.file}\` sha256 \`${out.inputs.plan.sha256}\` (plan_sha \`${out.inputs.plan.plan_sha}\`) · 대기열 ${items.length}항목 sha256 \`${out.inputs.queue.sha256}\` · 장부 ${out.inputs.ledger.clips}클립 sha256 \`${out.inputs.ledger.sha256}\` · 색인 word 맵 ${out.inputs.index.word_map}개.`,
  `- 열쇠: 공용 \`word/<w>\` → \`${out.clip_key.out}\` · 목소리 ${voice} · 말투 cast.content_styles.word · 모델 ${cfg.model} · 요청당 ${cfg.words_per_request}낱말 · 낱말 하루 상한 ${cfg.word_daily_max ?? '없음'}요청. 대기열 낱말 조각 ${qWord.length}개 중 낱말 말투 ${qWordNow.length}개와 열쇠·출력 대조 ${probeOk === true ? '모두 같음' : probeOk === false ? '다름' : '대기열에 낱말 조각 없음'} · 장부 낱말 클립 말투 ${Object.entries(ledgerWordStyles).map(([k, v]) => `${k} ${v}`).join(' · ')}.`,
  `- 있음 = 색인 \`word\` 맵 또는 장부 열쇠 · 대기 중 = queue queued/sent 조각 열쇠 · 나머지 없음. 책마다 \`word/<w>@<bookId>\` 는 만든 것·도구 없음(60권 ${s60.per_book_at_ids.ids}개 · 59권 ${s59.per_book_at_ids.ids}개 · 있음 ${s60.per_book_at_ids.existing}).`,
  `- 뺀 책(59권 기준): ${out.excluded.map((e) => `${e.title} \`${e.bookId}\``).join(', ')} — 중복.`,
  `- 쪽 글 검사(checkListenRead · 17차 쪽 글): ${pageCheck.length ? pageCheck.map((r) => `${r.bookId} ${r.issues.join('; ')}`).join(' / ') : `${out.page_check.books_checked}권 모두 통과`}.`,
  '',
  '| 범위 | 책 | 눌러 들을 낱말(책별 합) | 낱말(중복 없음) | 색인 있음 | 장부 있음 | 대기 중 | 없음 | 글 검사 걸림 | 요청 | 예상 초 | 날(하루 상한) |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  row('60권', s60),
  row('59권', s59),
  '',
  '| 범위 | 요청 id 범위 sha(정렬 · \\n · sha256) | 낱말 범위 sha(없음 낱말 `word/<w>\\t글` 정렬) | 전체 낱말 sha | 책 목록 sha |',
  '| --- | --- | --- | --- | --- |',
  `| 60권 | \`${s60.request_ids_sha}\` | \`${s60.missing_words_sha}\` | \`${s60.words_sha}\` | \`${s60.books_sha}\` |`,
  `| 59권 | \`${s59.request_ids_sha}\` | \`${s59.missing_words_sha}\` | \`${s59.words_sha}\` | \`${s59.books_sha}\` |`,
  '',
  `- 같은 id 이나 열쇠가 다른 것(앞 말투로 만든 장부 클립 등 — 코드는 새로 만든다 · 「없음」에 셈): 60권 ${s60.id_only_matches.length}개 ${s60.id_only_matches.join(', ') || ''}.`,
  `- 쪽 글 꼴이 아니라 원형으로만 맞는 낱말(16차 셈 원형 · 클립은 원형을 읽는다): 60권 ${s60.lemma_only.entries}항목 · ${s60.lemma_only.words.length}낱말 — ${s60.lemma_only.words.join(', ')}.`,
  `- 고침(fix) 상태 항목에만 있는 낱말(대기열 live 가 아니라 enqueue 가 다시 넣는다): 60권 ${s60.fix_state_only.length ? s60.fix_state_only.join(', ') : '없음'}.`,
  `- 글 검사 걸림: ${s60.text_check_rejected.length ? s60.text_check_rejected.map((r) => `${r.id}(${r.why.join(',')})`).join(', ') : '없음'}.`,
  '- 다음: 사용자가 59권(또는 60권) 요청 id 범위 sha 를 승인하면 같은 조각으로 enqueue → approve(이번 요청 id 만). 승인 전에는 대기열에 넣지 않는다.',
  '',
]
fs.writeFileSync(MD, L.join('\n'))
console.log(JSON.stringify({ out: OUT, md: MD, s60: { words: s60.words, status: s60.status, requests: s60.requests, seconds: s60.seconds, request_ids_sha: s60.request_ids_sha, missing_words_sha: s60.missing_words_sha }, s59: { words: s59.words, status: s59.status, requests: s59.requests, seconds: s59.seconds, request_ids_sha: s59.request_ids_sha, missing_words_sha: s59.missing_words_sha }, probeOk, pageIssues: pageCheck.length }, null, 1))

// 18차 승인 뒤(2026-12-25 사용자 「승인」): --enqueue --confirm-sha <59권 요청 id sha> — 대기열 잠금 안에서 59권 요청만 넣고 approved. 앞 모습 --backup.
if (args.includes('--enqueue')) {
  if (val('confirm-sha') !== s59.request_ids_sha) { console.error(`요청 sha 가 다르다: 지금 ${s59.request_ids_sha}`); process.exit(2) }
  const backup = val('backup')
  if (!backup) throw new Error('--backup 필요')
  const { acquireLock } = await imp('lock.mjs')
  const { enqueue, readJsonFile, writeJsonFile } = await imp('queue.mjs')
  const lock = acquireLock({ file: path.join(QDIR, '.run.lock') })
  if (!lock.ok) { console.error(`대기열 잠금 사용 중: ${JSON.stringify(lock.holder)}`); process.exit(3) }
  try {
    if (fileSha(queueFile) !== out.inputs.queue.sha256) throw new Error('계획 뒤 대기열이 바뀌었다 — 다시 계획')
    fs.copyFileSync(queueFile, backup)
    const q = readJsonFile(queueFile, null)
    const reqs = REQS.get(59)!
    const at = new Date().toISOString()
    const res = enqueue(q, reqs, at)
    const mine = new Set(reqs.map((r) => r.id))
    let approved = 0
    for (const it of q.items) if (mine.has(it.id) && it.state === 'queued' && it.approved !== true) { it.approved = true; approved++ }
    q.approvals = [...(q.approvals ?? []), { sha: s59.request_ids_sha, words_sha: s59.missing_words_sha, requests: reqs.length, at, by: 'user-chat', scope: '열리는 책 18차 — 판 15 눌러 들을 낱말 클립(59권)' }]
    writeJsonFile(queueFile, q)
    console.log(JSON.stringify({ enqueued: true, ...res, approved }))
  } finally { lock.release() }
}

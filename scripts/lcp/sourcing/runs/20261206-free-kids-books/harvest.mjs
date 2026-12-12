// scripts/lcp/sourcing/runs/20261206-free-kids-books/harvest.mjs
// 서가·공개 WP REST 메타데이터만. PDF는 HEAD로 접근만 점검하며 본문·이미지·DB를 받거나 쓰지 않는다.
// node scripts/lcp/sourcing/runs/20261206-free-kids-books/harvest.mjs [--phase all|discover|verify|build] [--limit 600]
// raw-metadata.json: 목록·소개·검증 결과만 캐시. enrichment.json: 에이전트 판단. candidates.jsonl: 최종 적재 준비.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { BASE, SHELVES, USER_AGENT, text, parseListing, itemLicense, englishEvidence, genresOf, dedupeItems, norm, robotsPolicy } from './core.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const read = (name, fallback) => fs.existsSync(path.join(HERE, name)) ? JSON.parse(fs.readFileSync(path.join(HERE, name), 'utf8')) : fallback
function write(name, value) {
  if (isDeepStrictEqual(read(name, null), value)) return false
  fs.writeFileSync(path.join(HERE, name), JSON.stringify(value, null, 1) + '\n')
  return true
}

export async function run({ phase = 'all', limit = 600, now = new Date(), fetchImpl = fetch } = {}) {
  const date = now.toISOString().slice(0, 10)
  const state = { source: 'free_kids_books', as_of: date, body_gets: 0, image_gets: 0, db_writes: 0, requests: 0, head_checks: 0, stopped: null }
  if (phase === 'build') {
    const previous = read('status.json', {})
    state.stopped = previous.stopped ?? null
    if (previous.access_policy) state.access_policy = previous.access_policy
    if (previous.listing_failures) state.listing_failures = previous.listing_failures
  }
  let lastRequest = 0, robots = null, spacing = 1100
  async function request(url, method = 'GET') {
    const u = new URL(url)
    if (u.origin !== BASE) throw new Error('이 수확기는 다른 도메인에 요청하지 않음: ' + u.origin)
    if (method === 'GET' && u.pathname !== '/robots.txt' && (/\.(?:pdf|epub|txt|zip|docx?|pptx?|jpe?g|png|svg)(?:$|\?)/i.test(u.pathname) || u.pathname.startsWith('/wp-content/'))) throw new Error('본문·이미지 GET 금지')
    if (robots && !robotsPolicy(robots, u.pathname + u.search).allowed) throw new Error('STOP robots 금지: ' + u.pathname)
    for (let attempt = 0; attempt < 3; attempt++) {
      const wait = lastRequest + spacing - Date.now()
      if (wait > 0) await sleep(wait)
      lastRequest = Date.now()
      state.requests++
      const response = await fetchImpl(url, { method, redirect: 'manual', headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(40_000) })
      if ([401, 403, 429].includes(response.status)) throw new Error(`STOP 접근/속도 제한 HTTP ${response.status}: ${u.pathname}`)
      if (response.status >= 300 && response.status < 400) throw new Error('STOP 자동 리디렉션 미지원: ' + u.pathname)
      if (response.status < 500 || attempt === 2) return response
      await sleep((attempt + 1) * 3000)
    }
  }
  let items = read('raw-metadata.json', [])
  try {
    if (phase !== 'build') {
      const robotResponse = await request(`${BASE}/robots.txt`)
      if (!robotResponse.ok) throw new Error('STOP robots 미확인 HTTP ' + robotResponse.status)
      robots = await robotResponse.text()
      spacing = robotsPolicy(robots, '/').delayMs
      const aboutResponse = await request(`${BASE}/about/`)
      if (!aboutResponse.ok) throw new Error('STOP About 저작권 정책 미확인 HTTP ' + aboutResponse.status)
      const about = text(await aboutResponse.text())
      if (!/not all our free material carries an open licen[cs]e/i.test(about) || !/the others belong to the individual creators/i.test(about)) throw new Error('STOP About 정책 문구 변경 — 재검토 필요')
      state.access_policy = { robots_url: `${BASE}/robots.txt`, robots_allowed: true, minimum_delay_ms: spacing, terms_url: `${BASE}/about/`, checked_on: date, item_rights_required: true }
    }
    if (phase === 'discover' || phase === 'all') {
      const discovered = []
      const discovery = read('discovery.json', {})
      for (const shelf of SHELVES) {
        let maxPages = 1
        for (let page = 1; page <= maxPages; page++) {
          const url = `${BASE}${shelf}${page > 1 ? `page/${page}/` : ''}`
          let parsed = discovery[url]
          if (!parsed || parsed.parser_revision !== 2) {
            const response = await request(url)
            if (!response.ok) {
              if (response.status >= 500) {
                ;(state.listing_failures ??= []).push({ url, http_status: response.status, attempts: 3 })
                console.warn(`부분 목록: HTTP ${response.status} ${url}. 이 서가의 남은 쪽은 보류`)
                break
              }
              throw new Error('STOP 목록 HTTP ' + response.status + ': ' + url)
            }
            parsed = parseListing(await response.text(), `${BASE}${shelf}`)
            if (!parsed.items.length) throw new Error('STOP 목록 파싱 0행: ' + url)
            discovery[url] = parsed
            write('discovery.json', discovery)
          }
          if (page === 1) maxPages = parsed.pages
          if (!parsed.items.length) throw new Error('STOP 목록 파싱 0행: ' + url)
          discovered.push(...parsed.items)
          console.log(`목록 ${shelf} ${page}/${maxPages}: ${parsed.items.length}`)
        }
      }
      const cached = new Map(items.map((item) => [item.url, item]))
      items = dedupeItems(discovered).sort((a, b) => (b.downloads ?? 0) - (a.downloads ?? 0) || a.url.localeCompare(b.url)).slice(0, limit)
        .map((item) => ({ ...item, ...(cached.get(item.url)?.verification ? { verification: cached.get(item.url).verification } : {}) }))
      write('raw-metadata.json', items)
    }
    if (phase === 'verify' || phase === 'all') {
      const pending = items.filter((item) => !item.verification)
      for (let i = 0; i < pending.length; i += 20) {
        const chunk = pending.slice(i, i + 20)
        const ids = chunk.map((item) => item.postId).filter(Boolean)
        const response = await request(`${BASE}/wp-json/wp/v2/posts?include=${ids.join(',')}&per_page=100&_fields=id,date,link,content`)
        if (!response.ok) throw new Error('STOP 항목 메타데이터 HTTP ' + response.status)
        const posts = await response.json()
        const byUrl = new Map(posts.map((post) => [post.link, post]))
        for (const item of chunk) {
          const post = byUrl.get(item.url)
          if (!post || post.link !== item.url || post.content?.protected) {
            item.verification = { checked_on: date, rights: { verdict: 'hold', reason: '공개 항목 서지 확인 실패' }, body_accessible: false }
            continue
          }
          item.postId = String(post.id)
          const rights = itemLicense(post.content?.rendered ?? '')
          const language = englishEvidence(item)
          let head = null
          if (rights.verdict === 'pass' && language.language === 'en' && item.fileUrl?.startsWith(`${BASE}/wp-content/`)) {
            const file = await request(item.fileUrl, 'HEAD')
            state.head_checks++
            head = { http_status: file.status, mime: file.headers.get('content-type'), method: 'HEAD' }
          }
          item.verification = { checked_on: date, rights, language, published_year: Number(post.date?.slice(0, 4)) || null,
            body_accessible: head?.http_status === 200 && /application\/pdf/i.test(head?.mime ?? ''), head }
        }
        write('raw-metadata.json', items)
        console.log(`항목별 권리 점검 ${Math.min(i + 20, pending.length)}/${pending.length}`)
      }
    }
  } catch (error) {
    state.stopped = error.message
    write('raw-metadata.json', items)
    write('status.json', state)
    console.error(state.stopped)
    return { ...state, failed: true }
  }
  const enrichment = read('enrichment.json', {})
  const observations = read('observations.json', {})
  if (phase === 'build' && observations.source_stop_reason) state.stopped = observations.source_stop_reason
  const existing = []
  for (const source of ['book_dash', 'african_storybook', 'gdl']) {
    const file = path.resolve(HERE, `../catalog/${source}.jsonl`)
    if (!fs.existsSync(file)) continue
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) if (line.trim()) existing.push(JSON.parse(line))
  }
  const candidates = [], pending = [], excluded = []
  const stats = { rows: items.length, enriched: 0, pass: 0, hold: 0, reject: 0, excluded: 0, receivable_pass: 0, cross_source_matches: 0 }
  const genreCounts = {}
  for (const item of items) {
    const value = enrichment[item.postId]
    if (value?.exclude_reason) { excluded.push({id:item.postId,title:item.title,reason:value.exclude_reason});stats.excluded++;continue }
    const genres = value?.genres ?? genresOf(item)
    if (!value?.appeal || value.appeal.length < 15 || !genres.length || !value.audience_fit) { pending.push({ id: item.postId, title: item.title, author: item.author, description: item.description, genres, categories: item.categories.map((c) => c.name), verification: item.verification }); continue }
    const verification = item.verification ?? observations.verified_items?.[item.postId] ?? { rights: { verdict: 'hold', reason: '항목별 권리 검증 미실행' }, body_accessible: false }
    const language = verification.language ?? englishEvidence(item)
    const reason = verification.rights.verdict === 'reject' ? verification.rights.reason : [state.stopped, verification.rights.reason, language.reason, !verification.body_accessible ? '공개 PDF의 HEAD 도달 미확인 — 본문 경로 확인 전 보류' : null].filter(Boolean).join(' · ')
    const verdict = verification.rights.verdict === 'reject' ? 'reject' : reason ? 'hold' : 'pass'
    const match = existing.filter((r) => norm(r.title) === norm(item.title) && r.author && item.author && norm(r.author) === norm(item.author))
      .map((r) => ({ source: r.source, source_id: r.source_id, by: 'exact_normalized_title_and_author' }))
    const meta = {
      content_type: item.categories.some((c) => /Story Collections/i.test(c.name)) ? 'short_story' : 'book',
      genre_norm: genres, age_band: item.categories.some((c) => /13\+/.test(c.name)) ? '13+' : '10-13',
      images_excluded: true, item_license_verified: verification.rights.verdict === 'pass',
      ...(verification.rights.license ? { license: verification.rights.license, license_url: verification.rights.url ?? item.url, license_evidence: verification.rights.evidence } : {}),
      ...(reason ? { rights_hold_reason: reason } : {}),
      attribution_text: `"${item.title}" by ${item.author ?? 'unknown'}, Free Kids Books, ${item.url}${verification.rights.license ? `, ${verification.rights.license}` : ''}`,
      body_source: item.fileUrl ? { source: 'free_kids_books', id: String(item.postId), url: item.fileUrl, format: 'pdf', access_verified: verification.body_accessible } : null,
      body_accessible: verification.body_accessible, body_access_check: verification.head ?? null,
      source_processing_supported: false,
      cross_source_matches: match, language_evidence: language.evidence ?? language.reason,
      rights_preview: { verdict, basis: verification.rights.verdict === 'pass' ? 'license_cc' : 'unverified', checked_on: verification.checked_on },
      value: { appeal: value.appeal, audience_fit: value.audience_fit, cautions: value.cautions ?? [] },
      harvest: { signals: { downloads: item.downloads, views: item.views }, scopes: item.scopes, harvested_at: date, metadata_only: true },
    }
    stats.enriched++; stats[verdict]++
    if (verdict === 'pass' && language.language === 'en' && verification.body_accessible) stats.receivable_pass++
    if (match.length) stats.cross_source_matches++
    for (const genre of genres) genreCounts[genre] = (genreCounts[genre] ?? 0) + 1
    candidates.push({ source: 'free_kids_books', source_id: String(item.postId), title: item.title, author: item.author, author_birth_year: null, author_death_year: null,
      language: language.language, genre: item.categories.map((c) => c.name).join('; '), subjects: genres, popularity_rank: null, cover_url: null, source_url: item.url,
      published_year: verification.published_year ?? null, word_count: null, description: item.description, est_v_level: null, curation_meta: meta })
  }
  write('pending-enrichment.json', pending)
  write('excluded.json', excluded)
  const output = candidates.map((row) => JSON.stringify(row)).join('\n') + (candidates.length ? '\n' : '')
  const out = path.join(HERE, 'candidates.jsonl')
  if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== output) fs.writeFileSync(out, output)
  Object.assign(state, stats, { pending_enrichment: pending.length, genres: genreCounts })
  write('status.json', state)
  console.log(JSON.stringify(state))
  return state
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), at = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback
  const phase = at('--phase', 'all'), limit = Number(at('--limit', 600))
  if (!['all', 'discover', 'verify', 'build'].includes(phase) || !Number.isInteger(limit) || limit < 1 || limit > 600) throw new Error('phase all|discover|verify|build, limit 1–600 필요')
  const result = await run({ phase, limit })
  if (result.failed) process.exitCode = 1
}

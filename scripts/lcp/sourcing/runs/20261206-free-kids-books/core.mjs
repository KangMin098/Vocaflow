// scripts/lcp/sourcing/runs/20261206-free-kids-books/core.mjs
// Free Kids Books의 서지·항목별 라이선스·공개 파일 링크만 판독한다. 책 본문/이미지는 저장하지 않는다.
export const BASE = 'https://freekidsbooks.org'
export const SHELVES = ['/age-group/stories-for-age-10-13/', '/age-group/books-for-age-13-years-and-up/', '/young_adult/']
export const USER_AGENT = 'VocaflowCatalog/1.0 (research)'

export const decode = (s) => String(s ?? '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;|&rsquo;|&lsquo;/g, "'")
  .replace(/&ldquo;|&rdquo;/g, '"').replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—')
export const text = (s) => decode(String(s ?? '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
export const norm = (s) => text(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** 가장 구체적인 User-agent·경로 규칙을 고른다. robots 미취득은 호출부에서 중단한다. */
export function robotsPolicy(robots, pathname, agent = USER_AGENT) {
  const groups = []
  let group = null, rulesSeen = false
  for (const line of robots.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([^:]+):\s*(.*?)\s*$/)
    if (!m) continue
    const key = m[1].toLowerCase(), value = m[2]
    if (key === 'user-agent') {
      if (!group || rulesSeen) { group = { agents: [], rules: [], delay: 0 }; groups.push(group); rulesSeen = false }
      group.agents.push(value.toLowerCase())
    } else if (group && ['allow', 'disallow', 'crawl-delay'].includes(key)) {
      rulesSeen = true
      if (key === 'crawl-delay') group.delay = Math.max(group.delay, Number(value) || 0)
      else if (value) group.rules.push({ allow: key === 'allow', path: value })
    }
  }
  const ua = agent.toLowerCase()
  const score = (g) => Math.max(-1, ...g.agents.map((a) => a === '*' ? 0 : ua.includes(a) ? a.length : -1))
  const best = Math.max(-1, ...groups.map(score)), selected = groups.filter((g) => score(g) === best && best >= 0)
  const matching = selected.flatMap((g) => g.rules).filter((r) => {
    const escaped = r.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
    return new RegExp('^' + escaped).test(pathname)
  }).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))
  return { allowed: matching[0]?.allow ?? true, delayMs: Math.max(1100, ...selected.map((g) => g.delay * 1000)) }
}

export function parseListing(html, shelfUrl) {
  const heads = [...html.matchAll(/<div class=["']book_header["'][^>]*>\s*<h2><a href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a><\/h2>/gi)]
  const items = heads.map((m, i) => {
    const segment = html.slice(m.index, heads[i + 1]?.index ?? html.length)
    const categories = [...segment.matchAll(/<a href=["']([^"']+)["'][^>]*rel=["']category tag["'][^>]*>([\s\S]*?)<\/a>/gi)].map((a) => ({ url: decode(a[1]), name: text(a[2]) }))
    const author = text(segment.match(/<p class=["']author["'][^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? '').replace(/^Written\s+By\s*/i, '').split(/\s+Illustrated\s+By\s+/i)[0].trim() || null
    const description = text(segment.match(/<p class=["']description["'][^>]*>\s*(?:<p>)?([\s\S]*?)<\/p>/i)?.[1] ?? '').slice(0, 400) || null
    const anchors = [...segment.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<a\b[^>]*>/gi)].map((a) => a[0])
    const download = anchors.find((a) => /\bclass=["'][^"']*download-book/i.test(a) && /\bhref=["'][^"']+\.pdf(?:[?#][^"']*)?["']/i.test(a)) ?? ''
    const fileUrl = decode(download.match(/\bhref=["']([^"']+)["']/i)?.[1] ?? '')
    const postId = download.match(/\bdata-id=["'](\d+)["']/)?.[1] ?? download.match(/\bid=["'](\d+)["']/)?.[1] ?? null
    return { postId, url: decode(m[1]), title: text(m[2]), author, description, categories, fileUrl: /\.pdf(?:$|[?#])/i.test(fileUrl) ? fileUrl : null,
      downloads: Number(segment.match(/Downloads\s*:\s*([\d,]+)/i)?.[1]?.replaceAll(',', '')) || null,
      views: Number(segment.match(/Views\s*:\s*([\d,]+)/i)?.[1]?.replaceAll(',', '')) || null, scopes: [shelfUrl] }
  })
  const pageNumbers = [...html.matchAll(/href=["'][^"']*\/page\/(\d+)\//g)].map((m) => Number(m[1]))
  return { items, pages: Math.max(1, ...pageNumbers), parser_revision: 2 }
}

/** CC 분류 메뉴로 허락을 추정하지 않는다. 소개 안의 책 전체에 대한 명시적 문구만 읽는다. */
export function itemLicense(html) {
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => ({ html: m[1], plain: text(m[1]) }))
  const claims = paragraphs.filter((p) => /\b(book|story|work|stories|resource)\b/i.test(p.plain) && /\b(licens(?:e|ed|ing)|copyright|published under|released under|public domain)\b/i.test(p.plain) && !/\b(cover|image|photo|photograph|illustration)\b/i.test(p.plain))
  const found = []
  for (const p of claims) {
    const link = p.html.match(/https?:\/\/(?:www\.)?creativecommons\.org\/licenses\/([a-z-]+)\/([\d.]+)/i)
    const code = p.plain.match(/\bCC[ -]?(BY(?:[ -](?:NC|ND|SA)){0,2}|0)\b/i)?.[1]?.toUpperCase().replaceAll(' ', '-')
    const label = link ? `CC ${link[1].toUpperCase()} ${link[2]}` : code ? `CC ${code}` : null
    if (label) found.push({ license: label, url: link?.[0] ?? null, evidence: p.plain.slice(0, 300), restricted: /\bNC\b|\bND\b/.test(label) })
    else if (/\bpublic domain\b/i.test(p.plain)) found.push({ license: 'Public domain (item statement)', url: null, evidence: p.plain.slice(0, 300), pd: true })
  }
  if (!found.length) return { verdict: 'hold', reason: '책별 상업·개작 가능한 라이선스 문구 없음 — 무료·CC 분류만으로 통과하지 않음' }
  const restrictive = found.find((f) => f.restricted)
  if (restrictive) return { ...restrictive, verdict: 'reject', reason: '책별 라이선스 NC/ND — 상업·개작 요건 불충족' }
  const distinct = new Set(found.map((f) => f.license))
  if (distinct.size > 1) return { verdict: 'hold', reason: '서로 다른 책별 라이선스 문구 — 범위 확인 필요' }
  const first = found[0]
  if (first.pd) return { ...first, verdict: 'hold', reason: '책 페이지 PD 주장만 있음 — 저자·번역자와 KR/US 보호기간 개별 확인 전 보류' }
  return { ...first, verdict: 'pass' }
}

export function englishEvidence(item) {
  const foreign = item.categories.filter((c) => /\/foreign-language\/|\/(farsi|french|german|hindi-stories|spanish|irish)\//i.test(c.url))
  if (foreign.length) return { language: null, reason: '외국어 서가 표시 — 영어 판본 확인 필요' }
  const prose = `${item.title} ${item.description ?? ''}`
  const count = prose.match(/\b(the|and|of|to|in|is|a|an|for|with|her|his|this|that|was|on|from)\b/gi)?.length ?? 0
  const latin = prose.match(/[a-z]/gi)?.length ?? 0, letters = prose.match(/\p{L}/gu)?.length ?? 0
  if (count >= 4 && latin > letters * .9) return { language: 'en', evidence: '책 제목·서지 소개의 영어 기능어 4개 이상·라틴 문자 우세. 본문 언어는 미다운로드.' }
  return { language: null, reason: '서지 소개만으로 영어 판본 확인 불충분' }
}

const GENRES = [
  [/fantasy|dragon|magic/i,'fantasy'],[/adventure/i,'adventure'],[/mystery|detective/i,'mystery'],[/science fiction/i,'sci_fi'],
  [/horror|ghost/i,'horror'],[/romance|love stor/i,'romance'],[/humour|humor|funny/i,'humor'],[/fairytale|fairy tale|fable/i,'fairy_tale'],
  [/folklore|myth/i,'myth_folklore'],[/family|friendship|school/i,'school_family'],[/animal|cats|dogs|birds|horse|wolf|pig/i,'animal'],
  [/historical fiction/i,'historical'],[/biography/i,'biography'],[/science|chemistry|physics|space|biology/i,'science'],[/history/i,'history'],
  [/philosophy/i,'philosophy'],[/politics|current affairs/i,'current_affairs'],
]
export function genresOf(item) {
  const names = item.categories.map((c) => c.name).join(' ')
  return GENRES.filter(([re]) => re.test(names)).map(([, genre]) => genre)
}

export function dedupeItems(items) {
  const by = new Map()
  for (const it of items) {
    const prior = by.get(it.url)
    by.set(it.url, prior ? { ...prior, scopes: [...new Set([...prior.scopes, ...it.scopes])] } : it)
  }
  return [...by.values()]
}

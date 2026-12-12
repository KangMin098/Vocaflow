// scripts/lcp/death-year/resolve.mjs
// 사망연도 백필 드레인 2단 — work/chunk-NN.json → work/chunk-NN.out.json. 설명은 export.mjs 머리말.
//   node scripts/lcp/death-year/resolve.mjs [--chunk 3] [--force]
// 재실행 안전: 응답 캐시(work/cache) 덕에 네트워크를 다시 부르지 않는다. 이미 .out.json 이 있으면 --force 없이는 건너뛴다.

import { existsSync } from 'node:fs'

import { arg } from '../../dict-common.mjs'
import { authorNameVariants, isHousePseudonym } from '../../../apps/web/src/lib/library/sourcing/author-name.ts'
import { cachedJson, chunkFiles, normName, readJson, titleMatch, writeJson } from './common.mjs'

const WD = 'https://www.wikidata.org/w/api.php'
const OL = 'https://openlibrary.org'
const WRITER_OCC = new Set([
  'Q36180', 'Q6625963', 'Q49757', 'Q214917', 'Q4853732', 'Q18844224', 'Q482980', 'Q1930187', 'Q4964182',
  'Q333634', 'Q11774202', 'Q201788', 'Q1607826', 'Q28389', 'Q12144794', 'Q15949613', 'Q3589290', 'Q1231865',
  'Q11499147', 'Q864380', 'Q15980158', 'Q2526255', 'Q1622272', 'Q1234713', 'Q16533', 'Q37226', 'Q1350157',
  'Q3332711', 'Q4263842', 'Q10297252', 'Q14467526', 'Q15296811', 'Q1028181', 'Q13570226', 'Q19350898',
])
const TRANSLATOR_OCC = 'Q333634'
const WRITER_DESC = /writer|novelist|poet|author|playwright|dramatist|philosopher|essayist|translator|journalist|historian|scholar|cleric|theologian|satirist|humorist|critic|lyricist|orator|statesman|scientist|naturalist|explorer/i
const PSEUDONYM_P31 = new Set(['Q16017119', 'Q61002', 'Q108471694'])

const only = arg(process.argv, '--chunk')
const force = process.argv.includes('--force')

function yearOf(claim) {
  const v = claim?.mainsnak?.datavalue?.value
  if (!v?.time) return null
  const m = v.time.match(/^([+-])(\d+)-/)
  if (!m) return null
  const y = m[1] === '-' ? -Number(m[2]) : Number(m[2])
  const p = v.precision ?? 0
  if (p >= 9) return y
  // 연 단위가 아닌 정밀도(10년=8 · 100년=7 · 1000년=6)는 1800년 이전일 때만 받고, 범위의 가장 늦은 해로 잡는다
  // (고대·중세 저자 — 「사후 70년」 판정이 어느 쪽으로도 바뀌지 않는 범위). 근대 저자는 여전히 연 단위만.
  if (p < 6 || y >= 1800) return null
  const span = p === 8 ? 9 : p === 7 ? 99 : 999
  return y < 0 ? y : y + span
}

function claimYears(claims) {
  const live = (claims ?? []).filter((c) => c.rank !== 'deprecated')
  const pref = live.filter((c) => c.rank === 'preferred')
  const ys = (pref.length ? pref : live).map(yearOf).filter((y) => y != null)
  return [...new Set(ys)]
}

const ids = (claims) => (claims ?? []).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean)

async function wdEntities(qids, props) {
  const out = {}
  for (let i = 0; i < qids.length; i += 40) {
    const url = `${WD}?action=wbgetentities&format=json&props=${props}&languages=en|mul&ids=${qids.slice(i, i + 40).join('|')}`
    Object.assign(out, (await cachedJson(url, { minGapMs: 400 })).entities ?? {})
  }
  return out
}

/** 한 사람을 Wikidata 로 해소. titles 는 동명이인 구분용 대표작 후보, pubYear 는 정합 검사용. */
async function resolveWikidata(name, titles, pubYear, { translator = false } = {}) {
  const url = `${WD}?action=wbsearchentities&format=json&language=en&type=item&limit=8&search=${encodeURIComponent(name)}`
  const hits = (await cachedJson(url, { minGapMs: 400 })).search ?? []
  if (!hits.length) return { death_year: null, reason: 'wikidata_no_hit' }
  const ents = await wdEntities(hits.map((h) => h.id), 'claims|descriptions|labels|aliases')
  const workIds = [...new Set(hits.flatMap((h) => ids(ents[h.id]?.claims?.P800)))]
  const workEnts = workIds.length ? await wdEntities(workIds, 'labels') : {}

  let pseudonym = false
  const cands = []
  for (const [rank, h] of hits.entries()) {
    const e = ents[h.id]
    if (!e) continue
    const p31 = ids(e.claims?.P31)
    if (p31.some((q) => PSEUDONYM_P31.has(q))) { pseudonym = true; continue }
    if (!p31.includes('Q5')) continue
    const main = [e.labels?.en?.value, e.labels?.mul?.value].filter(Boolean).map(normName)
    const labels = [...main, ...[...(e.aliases?.en ?? []), ...(e.aliases?.mul ?? [])].map((a) => normName(a.value))]
    if (!labels.includes(normName(name))) continue // 이름이 실제로 같은 사람만
    const exactLabel = main.includes(normName(name))
    const occ = ids(e.claims?.P106)
    const desc = e.descriptions?.en?.value ?? ''
    const writerish = occ.some((q) => WRITER_OCC.has(q)) || WRITER_DESC.test(desc)
    const works = ids(e.claims?.P800).map((q) => workEnts[q]?.labels?.en?.value).filter(Boolean)
    const workMatch = works.find((w) => titles.some((t) => titleMatch(w, t))) ?? null
    const writerOcc = occ.some((q) => WRITER_OCC.has(q))
    const births = claimYears(e.claims?.P569)
    const deaths = claimYears(e.claims?.P570)
    const birth = births.length === 1 ? births[0] : null
    const plausible = pubYear == null || birth == null || birth + 8 <= pubYear
    cands.push({ qid: h.id, rank, exactLabel, writerOcc, desc, writerish, workMatch, birth, deaths, plausible, translatorOcc: occ.includes(TRANSLATOR_OCC) })
  }
  const pool0 = cands.filter((c) => c.plausible && (c.workMatch || c.writerish))
  const pool = pool0.some((c) => c.workMatch) ? pool0.filter((c) => c.workMatch) : pool0
  if (!pool.length) return { death_year: null, reason: pseudonym ? 'pseudonym' : cands.length ? 'wikidata_no_writer_match' : 'wikidata_no_human_match' }
  const withDeath = pool.filter((c) => c.deaths.length)
  if (!withDeath.length) return { death_year: null, reason: 'wikidata_no_p570', candidates: pool.map((c) => c.qid) }
  const years = new Set(withDeath.flatMap((c) => c.deaths))
  if (withDeath.length > 1 && years.size > 1) {
    // 필명: 그 이름을 본명(라벨)으로 가진 사람이 없고 별칭으로만 여러 명이 걸리면 공동 필명이다.
    if (!withDeath.some((c) => c.exactLabel)) {
      return { death_year: null, reason: 'pseudonym', candidates: withDeath.map((c) => `${c.qid}:${c.deaths.join('/')}`) }
    }
    // 유명 저자 vs 무명 동명이인: 라벨이 같은 후보 중 작가 직업(P106)이 있고 위키 문서 수(sitelinks)가
    // 다음 후보의 10배 이상·20개 이상이면 그 사람으로 본다. 아니면 비운다.
    const exact = withDeath.filter((c) => c.exactLabel)
    const sl = await wdEntities(exact.map((c) => c.qid), 'sitelinks')
    const ranked = exact
      .map((c) => ({ c, n: Object.keys(sl[c.qid]?.sitelinks ?? {}).length }))
      .sort((a, b) => b.n - a.n)
    const [top, next] = ranked
    if (top && top.c.writerOcc && top.c.deaths.length === 1 && top.n >= 20 && (!next || top.n >= 10 * Math.max(1, next.n))) {
      return {
        death_year: top.c.deaths[0],
        birth_year: top.c.birth,
        method: 'wikidata_p570',
        match: `notability:sitelinks ${top.n} vs ${next ? next.n : 0} (${top.c.desc})`,
        qid: top.c.qid,
        evidence: [`https://www.wikidata.org/wiki/${top.c.qid}`],
        namesakes: cands.length,
      }
    }
    return { death_year: null, reason: 'ambiguous_namesake', candidates: withDeath.map((c) => `${c.qid}:${c.deaths.join('/')}`) }
  }
  const c = withDeath[0]
  if (c.deaths.length > 1) return { death_year: null, reason: 'conflicting_p570', candidates: [`${c.qid}:${c.deaths.join('/')}`] }
  return {
    death_year: c.deaths[0],
    birth_year: c.birth,
    method: 'wikidata_p570',
    match: c.workMatch ? `p800:${c.workMatch}` : translator && c.translatorOcc ? 'occupation:translator' : `writer:${c.desc}`,
    qid: c.qid,
    evidence: [`https://www.wikidata.org/wiki/${c.qid}`],
    namesakes: cands.length,
  }
}

async function resolveOpenLibrary(name, titles) {
  const url = `${OL}/search/authors.json?q=${encodeURIComponent(name)}&limit=10`
  let body
  try { body = await cachedJson(url, { minGapMs: 1000 }) } catch { return { death_year: null, reason: 'openlibrary_unreachable' } }
  const docs = (body.docs ?? []).filter((d) => normName(d.name) === normName(name))
  const withDeath = docs
    .map((d) => ({ d, y: Number(String(d.death_date ?? '').match(/(\d{3,4})(?!.*\d{3,4})/)?.[1] ?? NaN) }))
    .filter((x) => Number.isFinite(x.y))
  const matched = withDeath.filter((x) => x.d.top_work && titles.some((t) => titleMatch(x.d.top_work, t)))
  const pick = matched.length ? matched : withDeath
  const ys = new Set(pick.map((x) => x.y))
  if (!pick.length) return { death_year: null, reason: 'openlibrary_no_death_date' }
  if (ys.size > 1 || (!matched.length && pick.length > 1)) return { death_year: null, reason: 'openlibrary_ambiguous' }
  if (!matched.length) return { death_year: null, reason: 'openlibrary_no_title_match' }
  const x = pick[0]
  return {
    death_year: x.y,
    method: 'openlibrary_author',
    match: `top_work:${x.d.top_work}`,
    evidence: [`${OL}/authors/${x.d.key}`],
  }
}

async function resolvePerson(name, titles, pubYear, opts) {
  const wd = await resolveWikidata(name, titles, pubYear, opts)
  if (wd.death_year != null || wd.reason === 'pseudonym' || wd.reason === 'ambiguous_namesake' || wd.reason === 'conflicting_p570') return { name, ...wd }
  const ol = await resolveOpenLibrary(name, titles)
  if (ol.death_year != null) return { name, ...ol, wikidata_reason: wd.reason }
  return { name, death_year: null, reason: `${wd.reason}+${ol.reason}` }
}

function splitAuthors(a) {
  return a.split(/\s*;\s*|\s+and\s+|\s*&\s*/).map((s) => s.trim()).filter(Boolean)
}

const memo = new Map()
async function personOnce(name, titles, pubYear, opts) {
  const k = `${normName(name)}|${opts?.translator ? 't' : 'a'}|${titles.join('|')}`
  if (!memo.has(k)) memo.set(k, await resolvePerson(name, titles, pubYear, opts))
  return memo.get(k)
}

/**
 * 이름 정규화 변형(괄호 본명·경칭·성/이름 순서·이니셜·가운데 이름 생략, 소스 정렬명)을 차례로 조회해
 * 처음 사망연도가 나온 것을 쓴다. 동명이인·P570 충돌이면 거기서 멈춘다(다른 변형으로 우회하지 않는다).
 * 공동·출판사 필명은 조회하지 않는다(house_pseudonym → hold).
 */
async function person(name, titles, pubYear, opts) {
  if (isHousePseudonym(name)) return { name, death_year: null, reason: 'house_pseudonym' }
  const variants = authorNameVariants(name, opts?.legalName ?? null)
  let first = null
  for (const v of variants) {
    const r = await personOnce(v, titles, pubYear, opts)
    if (r.death_year != null) return v === name ? r : { ...r, name, queried_as: v }
    first ??= r
    if (r.reason === 'ambiguous_namesake' || r.reason === 'conflicting_p570') break
  }
  return { ...first, name, tried: variants }
}

const files = chunkFiles('in').filter((f) => !only || f.endsWith(`chunk-${String(only).padStart(2, '0')}.json`))
const tally = {}
for (const f of files) {
  const outFile = f.replace(/\.json$/, '.out.json')
  if (existsSync(outFile) && !force) { console.log(`건너뜀(이미 있음) ${outFile}`); continue }
  const chunk = readJson(f)
  const groups = []
  for (const g of chunk.groups) {
    const titles = g.books.map((b) => b.title)
    const pubYears = g.books.map((b) => b.original_publish_year).filter((y) => y != null)
    const pubYear = pubYears.length ? Math.min(...pubYears) : null
    let author
    const legalNames = [...new Set(g.books.map((b) => b.legal_name).filter(Boolean))]
    const legalName = legalNames.length === 1 ? legalNames[0] : null
    if (g.author === '(null)' || /^(anonymous|unknown|various|anon\.?)$/i.test(g.author)) {
      author = { death_year: null, reason: 'anonymous_or_no_author' }
    } else if (isHousePseudonym(g.author)) {
      author = { name: g.author, death_year: null, reason: 'house_pseudonym' }
    } else {
      const names = splitAuthors(g.author)
      if (names.length > 1) {
        const persons = []
        for (const n of names) persons.push(await person(n, titles, pubYear))
        author = { death_year: null, reason: 'joint_authors', persons }
      } else {
        author = await person(names[0], titles, pubYear, { legalName })
      }
    }
    const nonEnglish = g.books.some((b) => b.translation_signals.includes('known_non_english_author'))
    const books = []
    for (const b of g.books) {
      const translators = []
      for (const c of b.contributor_candidates) {
        const r = await person(c.name, [b.title], null, { translator: true })
        translators.push({ slug: c.slug, role: nonEnglish || r.match === 'occupation:translator' ? 'translator' : 'contributor_role_unverified', ...r })
      }
      const known = translators.filter((t) => t.death_year != null)
      books.push({
        id: b.id,
        title: b.title,
        status: b.status,
        need_author: b.need_author,
        translation_signals: b.translation_signals,
        translators,
        translator_death_year: translators.length && known.length === translators.length ? Math.max(...known.map((t) => t.death_year)) : null,
        translator_reason: !b.translation_signals.length ? null : !translators.length ? 'translator_unknown' : known.length === translators.length ? null : 'translator_unresolved',
      })
    }
    tally[author.death_year != null ? 'filled' : author.reason] = (tally[author.death_year != null ? 'filled' : author.reason] ?? 0) + 1
    groups.push({ author: g.author, author_result: author, books })
    process.stdout.write('.')
  }
  writeJson(outFile, { chunk: chunk.chunk, resolved_at: new Date().toISOString(), groups })
  console.log(`\n${outFile} · 저자 ${groups.length}`)
}
console.log('저자 결과(사유별):', tally)

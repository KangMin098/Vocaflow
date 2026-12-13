// scripts/kids/curriculum-v2/export-kcurr.mts
//
// READ-ONLY 내보내기 — shared_dictionary 의 2022 개정 교육과정 기본 어휘(kcurr2022_1 초등 808,
// kcurr2022_2 중학 추가 1,211)를 everyEn Play 커리큘럼 v2 설계 입력(kcurr2022.json)으로 고정한다.
// dictionary_kid_core 소속 여부도 함께 기록한다(쓰지 않는다 — 생산 관문 격차 보고용).
//
// 실행: npx tsx scripts/kids/curriculum-v2/export-kcurr.mts
// 이 머신은 Node fetch 의 TLS(ALPN)가 막히는 일이 있어 curl 로 PostgREST 를 읽는다.
// 비밀값은 apps/web/.env.local 에서 읽기만 하고 출력하지 않는다.

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const ENV_PATH = join(ROOT, 'apps', 'web', '.env.local')
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'kcurr2022.json')
const TAGS = ['kcurr2022_1', 'kcurr2022_2'] as const
const PAGE = 1000

function loadEnv(): { url: string; key: string } {
  const raw = readFileSync(ENV_PATH, 'utf8')
  const pick = (name: string): string => {
    const m = raw.match(new RegExp('^\\s*' + name + '\\s*=\\s*(.+)\\s*$', 'm'))
    if (!m) throw new Error(name + ' not found in apps/web/.env.local')
    return m[1]!.trim().replace(/^["']|["']$/g, '')
  }
  return { url: pick('NEXT_PUBLIC_SUPABASE_URL'), key: pick('SUPABASE_SERVICE_ROLE_KEY') }
}

const env = loadEnv()

function get<T>(path: string, from: number): T[] {
  const body = execFileSync('curl', [
    '-s', '-S', '--http1.1', '--fail-with-body',
    '-H', `apikey: ${env.key}`, '-H', `Authorization: Bearer ${env.key}`,
    '-H', `Range-Unit: items`, '-H', `Range: ${from}-${from + PAGE - 1}`,
    `${env.url}/rest/v1/${path}`,
  ], { maxBuffer: 1024 * 1024 * 256, encoding: 'utf8' })
  const parsed = JSON.parse(body) as unknown
  if (!Array.isArray(parsed)) throw new Error(`unexpected response for ${path.split('?')[0]}`)
  return parsed as T[]
}

function all<T>(path: string): T[] {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const page = get<T>(path, from)
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

type Row = { word: string; meaning_ko: string | null; ipa_us: string | null; ipa: string | null; pos: string | null; primary_pos: string | null; cefr_level: string | null; frequency_rank: number | null; kid_safe: boolean | null; archived: boolean | null; list_tags: string[] | null }

const select = 'word,meaning_ko,ipa_us,ipa,pos,primary_pos,cefr_level,frequency_rank,kid_safe,archived,list_tags'
const byWord = new Map<string, Row>()
for (const tag of TAGS) {
  for (const row of all<Row>(`shared_dictionary?select=${select}&list_tags=cs.%7B${tag}%7D&order=word.asc`)) {
    const key = row.word.trim().toLowerCase()
    const prev = byWord.get(key)
    // 같은 낱말 여러 행이면 보관되지 않은 행, 그다음 빈도 순위가 높은 행을 고른다.
    if (!prev || (prev.archived && !row.archived) || ((prev.frequency_rank ?? 1e9) > (row.frequency_rank ?? 1e9) && !row.archived === !prev.archived)) byWord.set(key, row)
  }
}
const kidCore = new Map(all<{ word: string; kid_v_level: number | null }>('dictionary_kid_core?select=word,kid_v_level&order=word.asc').map(r => [r.word.trim().toLowerCase(), r.kid_v_level]))

const words = [...byWord.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([word, r]) => {
  const tags = (r.list_tags ?? []).filter(t => t.startsWith('kcurr2022_')).sort()
  return {
    word, meaningKo: r.meaning_ko, ipa: r.ipa_us ?? r.ipa ?? null, pos: r.pos, primaryPos: r.primary_pos, cefr: r.cefr_level, frequencyRank: r.frequency_rank,
    kidSafe: r.kid_safe === true, archived: r.archived === true,
    list: tags.includes('kcurr2022_1') ? 1 : 2,
    tags, kidCore: kidCore.has(word), kidVLevel: kidCore.get(word) ?? null,
  }
})

const out = {
  source: 'shared_dictionary list_tags kcurr2022_1 (초등 기본) · kcurr2022_2 (중학 추가); dictionary_kid_core 소속은 읽기만',
  counts: { kcurr2022_1: words.filter(w => w.list === 1).length, kcurr2022_2: words.filter(w => w.list === 2).length, kidCore: kidCore.size, kidSafe: words.filter(w => w.kidSafe).length },
  words,
}
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify(out.counts))

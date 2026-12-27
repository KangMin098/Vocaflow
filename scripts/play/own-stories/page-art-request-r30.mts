// scripts/play/own-stories/page-art-request-r30.mts
// 열리는 책 30차 ④ (12-27 20:35 조율 3) — 섬 2~6 유닛 맞춤 이야기의 쪽 그림 요청 목록 한 파일(읽기만 · DB 쓰기 0).
//   대상 = library_books source manual · source_id own-unitfit{2..6}-* (archived 뺌). 급한 차례 = 섬 2 → 3 → 4 → 5 → 6, 섬 안은 유닛 번호.
//   쪽마다 그릴 것 한 줄 = 지금 쪽 그림 카드 낱말(illustrations[].words · 그림의 사실) + 그 쪽 글(그림이 글과 맞아야 한다).
//   주인공(22:00 덧붙임 · PLAY_CHARACTER_GROWTH_DESIGN §13.3): 섬 1~3 핍 · 섬 4~5 둘째 무리 대표 · 섬 6 셋째 무리 대표(D2 가 정함).
//   주인공 이름의 한 곳 = own-stories/heroes.json(apply-hero-r31.mts 가 같은 파일을 읽음) — 문서 맨 위 heroes 는 그 복사 — 이야기마다 hero 는 그 열쇠만 가리킨다. 글은 1인칭(I)이라 이름이 없고, 이름이 필요한 글은 {hero} 자리표로 쓴다.
//   이미 새 그림으로 바꾼 쪽(illustrations[].art 있음)은 drawn: true 로 표시하고 남은 쪽 수에서 뺀다.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/own-stories/page-art-request-r30.mts --out <파일.json>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const heroesFile = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'heroes.json'), 'utf8')) as { tiers: Record<string, unknown> }
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const out = args[args.indexOf('--out') + 1]
if (!out || args.indexOf('--out') < 0) throw new Error('--out <파일>')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

type Ill = { idx?: number; alt?: string; words?: string[]; focus?: string; art?: unknown }
const { data, error } = await db.from('library_books').select('id,title,source_id,status,illustrations,curation_metadata').eq('source', 'manual').like('source_id', 'own-unitfit%').neq('status', 'archived')
if (error) throw new Error(error.message)
const stories = (data ?? []).flatMap((b: { id: string; title: string; source_id: string; illustrations: Ill[]; curation_metadata: { own_story?: { unit?: string; unit_no?: number; story_id?: string; title_ko?: string } } }) => {
  const m = b.source_id.match(/^own-unitfit([2-6])-/)
  if (!m) return []
  const island = Number(m[1])
  const own = b.curation_metadata?.own_story ?? {}
  const hero = island <= 3 ? 'tier1' : island <= 5 ? 'tier2' : 'tier3'
  const ht = (heroesFile.tiers as Record<string, { name: string | null }>)[hero]
  const pages = (b.illustrations ?? []).slice().sort((x, y) => (x.idx ?? 0) - (y.idx ?? 0)).map((ill, i) => {
    const words = ill.words ?? []
    const text = (ill.alt ?? '').trim()
    // 32차: 1인칭 쪽(I·me·my·we·us·our)은 말하는 「나」 = 주인공 — 섬 4~6 은 시트의 생김새로(heroes[hero].look). 섬 2~3 은 핍(이미 그린 것 그대로).
    const heroIn = /\b(I|I'm|I'll|I've|me|my|we|us|our|We|My|Our|Let's)\b/.test(text)
    const who = heroIn && ht?.name ? `주인공 ${ht.name}(시트 닻 그대로 · heroes.${hero}.look) + ` : ''
    const draw = `${who}${words.length ? words.join(' + ') : '장면'}${words.length === 2 ? '(둘이 함께 보이게 · 글에 없는 관계는 그리지 않음)' : ''} — 글 「${text}」`
    return { page: i + 1, draw, hero_in_picture: heroIn, words, text, drawn: !!ill.art }
  })
  return [{ island, hero, unit: own.unit ?? b.source_id.replace(/^own-unitfit\d-/, ''), unit_no: own.unit_no ?? null, story_id: own.story_id ?? null, title: b.title, title_ko: own.title_ko ?? null, book_id: b.id, pages: pages.length, left: pages.filter((p) => !p.drawn).length, page_list: pages }]
}).sort((a, b) => a.island - b.island || (a.unit_no ?? 999) - (b.unit_no ?? 999) || a.unit.localeCompare(b.unit))
const byIsland = Object.fromEntries([2, 3, 4, 5, 6].map((k) => { const s = stories.filter((x) => x.island === k); return [k, { stories: s.length, pages: s.reduce((a, x) => a + x.pages, 0), left: s.reduce((a, x) => a + x.left, 0) }] }))
const doc = {
  made: '2026-12-27 30차(20:35 조율 3) · 32차 주인공 생김새(23:05 조율 2)', pip_left_in_isl4to6_draw: stories.filter((s) => s.island >= 4).reduce((a, s) => a + s.page_list.filter((p) => /핍|\bPip\b/.test(p.draw)).length, 0), for: 'D1(그래픽) — 쪽 그림을 그린다', order: '급한 차례 = 섬 2 → 3 → 4 → 5 → 6 · 섬 안은 유닛 번호',
  heroes: heroesFile.tiers,
  hero_rule: '주인공 이름은 heroes 한 곳에만 — 이야기 글은 1인칭(I)이라 이름이 없다(지금 0곳) · 이름이 필요한 글은 {hero} 자리표로 쓰고 보일 때 heroes[hero].name 으로 바꿔 끼운다 · 그림의 「나」 = 그 주인공',
  rules: ['쪽 그림의 「I」(말하는 아이) = 그 이야기의 주인공(hero) — 사람 아이를 그리지 않음', '그림은 그 쪽 글과 맞아야 한다(글에 없는 사람·동물·물건·색·수를 더하지 않음)', '카드 낱말 둘인 쪽은 둘이 모두 또렷이 보이게 · 글이 말하지 않는 관계(in·on·under·크기 견주기)는 정하지 않음', 'everyEn Play 그림 기준 PLAY_VISUAL_STYLE.md · 타사 캐릭터 복제 금지', '같은 이야기 안에서 주인공 모습을 바꾸지 않음'],
  source: 'library_books(own-unitfit2~6) illustrations 의 words·alt — DB 가 정본', summary: byIsland, stories,
}
fs.writeFileSync(out, JSON.stringify(doc, null, 1) + '\n')
console.log(JSON.stringify(byIsland))

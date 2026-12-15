// scripts/play/stem/stem-index.mjs
//
// StoryWeaver STEM 수업안 80개 → 주제 색인(정적 파일). PLAY_STORYWEAVER_STEM_DESIGN §2.2·§7.1, STEM 지시문 R1·L1.
// 로그인 토큰을 쓰지 않는다. 요청 사이 1.5초. 저장하는 것: 주제 이름·과목·학년·수업안 번호·연결 책 번호와 역할·
// 칸별 개수·낱말(낱말만). 수업안의 문장(교사 말·활동 설명·질문·오개념·뜻풀이·책 소개)과 생활 속 예 그림 주소는
// 읽은 자리에서 버리고 어디에도 쓰지 않는다. DB 쓰기 없음.
//
//   node scripts/play/stem/stem-index.mjs            드라이런 — 요약만 출력
//   node scripts/play/stem/stem-index.mjs --write    apps/web/src/lib/play-factory/stem-index.json 갱신(재실행 안전: 통째로 다시 씀)

import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://strapi.storyweaver.org.in/api/lesson-plans'
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../apps/web/src/lib/play-factory/stem-index.json')
const GAP_MS = 1500
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function get(url) {
  for (let i = 0; i < 3; i += 1) {
    const res = await fetch(url, { headers: { accept: 'application/json' } })
    if (res.status === 429) { await sleep(GAP_MS * 4); continue }
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    return res.json()
  }
  throw new Error(`429 반복 ${url}`)
}

const len = (v) => (Array.isArray(v) ? v.length : 0)
/** 낱말만 — 1~3낱말, 30자 이하. 뜻풀이(description)는 읽지 않는다. */
const wordOnly = (w) => (typeof w === 'string' && w.trim().length <= 30 && w.trim().split(/\s+/).length <= 3 ? w.trim().toLowerCase() : null)
const gradeNum = (g) => Number(String(g ?? '').match(/\d+/)?.[0] ?? 0) || null
const ids = (arr) => [...new Set((Array.isArray(arr) ? arr : []).map((x) => String(x?.bookId ?? '').trim()).filter((x) => /^\d+$/.test(x)))]

async function main() {
  const write = process.argv.includes('--write')
  const list = []
  for (let page = 1; ; page += 1) {
    const j = await get(`${BASE}?pagination[page]=${page}&pagination[pageSize]=100&locale=en`)
    list.push(...j.data)
    if (page >= (j.meta?.pagination?.pageCount ?? 1)) break
    await sleep(GAP_MS)
  }
  const plans = []
  for (const p of list) {
    await sleep(GAP_MS)
    const d = (await get(`${BASE}/${p.documentId}?populate=*`)).data
    await sleep(GAP_MS)
    const more = (await get(`${BASE}/${p.documentId}?populate[moreStories][populate][story]=*`)).data
    plans.push({
      id: d.legacyId ?? d.id,
      doc: d.documentId,
      topic: String(d.name ?? "").trim(),
      subject: d.subject === 'EVS' ? 'science' : /math/i.test(d.subject ?? '') ? 'math' : String(d.subject ?? '').toLowerCase(),
      grade: gradeNum(d.grade),
      books: [
        ...ids(d.activity).map((b) => ({ id: b, role: 'activity' })),
        ...ids(more?.moreStories?.story).map((b) => ({ id: b, role: 'more' })),
      ],
      counts: {
        learnings: len(d.learnings), activity: len(d.activity), vocabulary: len(d.vocabulary), project: len(d.projectIdea),
        misconception: len(d.commonMisconceptions), discussion: len(d.questionAnswers), hots: len(d.hots), everyday: len(d.everydayExample),
      },
      words: [...new Set((d.vocabulary ?? []).map((v) => wordOnly(v?.word)).filter(Boolean))],
    })
    process.stdout.write('.')
  }
  plans.sort((a, b) => a.id - b.id)
  const index = {
    source: 'https://storyweaver.org.in/en/stem-literacy-programme',
    rights: 'reference_only',
    note: '수업안 문장 없음 — 주제·과목·학년·번호·연결 책·칸별 개수·낱말만(STEM 지시문 §2).',
    synced_at: new Date().toISOString().slice(0, 10),
    plans,
  }
  const books = new Set(plans.flatMap((p) => p.books.map((b) => b.id)))
  console.log(`\n수업안 ${plans.length} · 수학 ${plans.filter((p) => p.subject === 'math').length} · 과학 ${plans.filter((p) => p.subject === 'science').length} · 연결 책 ${books.size} · 낱말 ${plans.reduce((s, p) => s + p.words.length, 0)}`)
  if (write) { writeFileSync(OUT, JSON.stringify(index, null, 1) + '\n'); console.log(`썼음: ${OUT}`) }
  else console.log('드라이런 — --write 로 정적 색인을 쓴다')
}

main().catch((e) => { console.error(e); process.exit(1) })

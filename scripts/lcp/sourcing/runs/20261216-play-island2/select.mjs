// scripts/lcp/sourcing/runs/20261216-play-island2/select.mjs
// 섬 2(모으기·잇기) 카탈로그 전용 비-StoryWeaver 후보 → selection.json(request.mjs commit 입력).
//   node scripts/lcp/sourcing/runs/20261216-play-island2/select.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const ROOT = 'scripts/lcp/sourcing/runs/20261216-play-island2/'
const PICKS = {
  african_storybook: [
    ['24702', 'Buttons', '단추의 여러 색·모양·크기 — 색/크기로 모으기(drag_group) 고리의 교과서적 재료.'],
    ['34359', 'Types of shoes', '여러 종류의 신발과 짝 — 종류별 모으기·짝 맞추기.'],
    ['1927', 'Colours', '색깔별로 물건을 묶는 책 — 색 모으기.'],
    ['10446', 'My first pair of shoes', '신발 한 켤레(짝) 이야기 — 짝 잇기.'],
  ],
  lets_read: [
    ['0219f8bc-05de-4065-a207-3373211d1efe', 'Same Same or Different', '제목 자체가 같다/다르다 — 그림 속 두 친구 비교(쪽 확인 필요).'],
  ],
  // Let's Read 판(7de6c39a)은 같은 작품의 대체 판본 — 카탈로그 대표 판본은 GDL
  gdl: [['how-the-insects-got-their-colors', 'How the Insects Got Their Colors', '곤충들이 고른 색으로 모으기.']],
}
const RUNNERS = {
  african_storybook: [{ key: 'african_storybook:32142', title: 'A very tall man (Colour-in)', reason: '색칠본 — 같은 작품(ASB 918)이 이미 적재됨(86ce7c31, 섬 3 초안)' }],
  lets_read: [{ key: 'lets_read:7de6c39a-59a9-4cd2-8ef6-464ae487561d', title: 'How the Insects Got Their Colors', reason: '같은 작품의 대체 판본 — 대표 판본 GDL 로 적재' }],
  gdl: [{ key: 'storyweaver:623719-same-or-different', title: 'Same or Different?', reason: 'StoryWeaver 본문 접근 401 — 보류' }],
}
let bad = 0
for (const [src, list] of Object.entries(PICKS)) {
  const dir = ROOT + src + '/'
  const cand = JSON.parse(readFileSync(dir + 'candidates.json', 'utf8'))
  const pool = [...cand.ranked, ...cand.held]
  const picks = []
  for (const [id, title, why] of list) {
    const w = pool.find((w) => w.text_edition.source === src && String(w.text_edition.source_id) === id)
    if (!w) { console.error(`${src}/${id} ${title}: 후보에 없음`); bad++; continue }
    if (w.rights.verdict !== 'pass') { console.error(`${title}: 권리 ${w.rights.verdict}`); bad++; continue }
    picks.push({
      key: w.key,
      why: `[섬 2 모으기·잇기] ${why}`,
      rights_basis: { author: w.author ?? '(원천 표기)', author_death_year: null, death_year_source_url: '', license: w.license || 'CC BY 4.0', source_url: w.text_edition.source_url },
      cautions: ['AI 선정(ai_review) — 사람 검수 아님', '그림이 모을 수 있는 묶음을 보여 주는지 쪽 단위 확인 전'],
    })
  }
  writeFileSync(dir + 'selection.json', JSON.stringify({
    picks, runners_up: RUNNERS[src], overrode_rank: true,
    override_reason: '섬 2 공급 — 적합도 점수가 아니라 island2-candidates-20261216.json 의 모으기·잇기 주제 신호로 골랐다.',
  }, null, 2) + '\n')
  console.log(src, picks.map((p) => p.key))
}
process.exit(bad ? 1 : 0)

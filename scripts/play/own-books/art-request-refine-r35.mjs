// scripts/play/own-books/art-request-refine-r35.mjs
// 35차 ③ (12-28 07:55 조율 3) — 34차 쪽 그림 요청(24권)을 D1·D3 이 바로 그릴 수 있게 다듬는다. 로컬 파일만 · DB 쓰기 0.
//   캐릭터 책 12권: 쪽마다 refs = 주인공 시트(+ 그 쪽 글에 나오는 다른 캐릭터 시트)의 저장소 경로.
//   단계 4 12권: 사람 인물을 책마다 정한 동물로 바꾼다(사람·아이 얼굴을 만들지 않는다). 글은 바꾸지 않는다 —
//     girl·boy·man·woman 은 그림책의 의인화 동물을 가리키는 말로 읽힌다(검사기 OK 그대로 · 소리 JSONL 그대로).
// 실행: node art-request-refine-r35.mjs <r34-art.json> <books.json> <out.json>
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const [artFile, booksFile, outFile] = process.argv.slice(2)
if (!outFile) throw new Error('사용: art-request-refine-r35.mjs <r34-art.json> <books.json> <out.json>')
const art = JSON.parse(fs.readFileSync(artFile, 'utf8'))
const books = JSON.parse(fs.readFileSync(booksFile, 'utf8')).books
const CAST = JSON.parse(fs.readFileSync(path.join(here, '..', 'own-stories', 'heroes.json'), 'utf8')).cast
const SHEET = (who) => `feat/play-world docs/vocaflow-2.0/${CAST[who].sheet}`

// 단계 4 — 책마다 역할 → 동물(주인공 열둘의 동물 · 같은 책 안의 겹침을 피함). 옷·지닌 것은 34차 요청의 것을 그대로 입힌다.
const ANIMALS = {
  'own4-a-1': [['운전사 남(Nam)', '곰'], ['사과 바구니 할아버지(old man)', '거북'], ['여자아이와 엄마(girl · mother)', '여우 아이와 여우 엄마'], ['남자아이와 아빠(boy · dad)', '너구리 아이와 너구리 아빠'], ['간호사(nurse)', '고양이']],
  'own4-a-2': [['선장 하나(Hana)', '수달'], ['자전거와 샌드위치의 남자아이(boy)', '여우 아이'], ['수프 냄비 여자와 종을 든 동생(woman · sister)', '오리 자매'], ['양(sheep)', '양 — 그대로(말하지 않는 진짜 양)']],
  'own4-a-3': [['아리(Ari)', '판다 아이'], ['할머니(Granny)', '판다 할머니'], ['이모 미아(Aunt Mia)', '판다 이모'], ['파란 제복 차장(man in a blue uniform)', '개'], ['간식 수레 여자(woman with snacks)', '염소']],
  'own4-b-1': [['미나(Mina · 젊은 어른)', '고슴도치'], ['옆집 진 아저씨', '멧돼지'], ['보라 아주머니', '거위'], ['모퉁이 집 이 할머니(아주 작은 키)', '생쥐'], ['댄·도트(Dan · Dot)', '너구리 둘']],
  'own4-b-2': [['하나(Hana)와 아빠', '곰 아이와 곰 아빠'], ['과일 아주머니', '염소'], ['생선 아저씨', '수달'], ['닭고기 파는 아주머니(woman sells chicken)', '돼지(새 종류로 그리지 않음)'], ['빵집 아저씨(bread man)', '하마'], ['할머니', '곰 할머니']],
  'own4-b-3': [['소미(Somi)', '고양이 아이'], ['할머니', '고양이 할머니'], ['우편 배달원(mail woman)', '펠리컨'], ['자전거 남자아이(boy · 바구니의 개는 그대로 작은 개)', '여우 아이'], ['둥근 안경 남자(man with round glasses)', '부엉이']],
  'own4-c-1': [['미나(Mina)', '여우 아이'], ['엄마', '여우 엄마'], ['흰 모자 빵 가게 아저씨(man in a white hat)', '곰'], ['하나(Hana · 계단의 여자아이)', '너구리 아이']],
  'own4-c-2': [['주노(Juno)', '수달 아이'], ['할머니', '수달 할머니']],
  'own4-c-3': [['소라(Sora)', '코알라 아이'], ['한 선생님(Miss Han)', '부엉이'], ['엄마', '코알라 엄마'], ['반 아이들(each child)', '여러 동물 아이(소라와 같은 종은 소라 하나만)']],
  'own4-d-1': [['구두장이 오토(Otto)', '고슴도치'], ['아내 미나(Mina)', '고슴도치'], ['꼬마 요정 둘(two tiny elves)', '아주 작은 생쥐 둘(처음엔 누더기 조끼 · 끝 쪽에서 새 옷)'], ['빨간 우산 부인(lady)', '거위'], ['모퉁이의 가난한 할아버지(old man)', '늙은 개'], ['강가의 아이들(kids)', '오리 아이들']],
  'own4-d-2': [],
  'own4-d-3': [['흥부(Heungbu)와 아내 · 아이들', '너구리 가족'], ['놀부(Nolbu)', '곰'], ['제비(swallow)', '제비 — 그대로(진짜 새)']],
}
const RULE4 = '사람·아이 얼굴을 만들지 않는다 — 이 책의 사람은 모두 아래 표의 동물(두 발로 서는 의인화 · 34차 요청의 옷·색·지닌 것 그대로). 표에 없는 사람(손님·지나가는 이)은 한 사람 = 한 동물로 정해 끝까지 같게, 이 책에 이미 쓴 동물과 주인공 열둘의 동물(아홀로틀·숫양·사슴·아르마딜로·맥·오소리·카멜레온·하늘다람쥐·눈표범·나방·용·산토끼)은 쓰지 않는다.'

const names = Object.fromEntries(Object.entries(CAST).map(([k, h]) => [k, h.name]))
const out = {
  made: '2026-12-28 35차(07:55 조율 3) · 콘텐츠 세션',
  for: 'D1·D3(그래픽) — 바로 그린다',
  base: 'PLAY_PAGE_ART_REQUEST_OWN-R34.json(34차) — 글·쪽·차례 그대로, 그림 요청만 다듬음',
  order: art.order,
  rules: [
    ...art.rules.filter((r) => !/단계 4 책의 사람/.test(r)),
    '캐릭터 책: 쪽마다 refs 의 시트를 참조 그림으로 연다(첫 경로 = 주인공). 시트의 닻 넷·색을 그대로, 시트에 없는 옷·물건을 더하지 않음.',
    `단계 4 책: ${RULE4}`,
    '글은 바꾸지 않았다 — girl·boy·man·woman·kids 는 그 동물 인물을 가리킨다. 그림 속 영어 글자 넣지 않음.',
  ],
  heroes: art.heroes,
  summary: { books: art.books.length, pages: art.books.reduce((a, b) => a + b.page_list.length, 0) },
  books: art.books.map((b) => {
    const src = books.find((x) => x.id === b.id)
    if (b.kind === 'cast') {
      return { ...b, ref_main: SHEET(b.who), page_list: b.page_list.map((p) => {
        const others = Object.keys(CAST).filter((k) => k !== b.who && new RegExp(`\\b${names[k]}\\b`).test(p.text))
        return { ...p, draw: p.draw.replace(/ — 주인공 \w+ 모습: heroes\.\w+\.look$/, ''), refs: [SHEET(b.who), ...others.map(SHEET)] }
      }) }
    }
    const map = ANIMALS[b.id]
    if (!map) throw new Error(`동물 표 없음 ${b.id}`)
    const castLine = map.length ? map.map(([r, a]) => `${r} = ${a}`).join(' · ') : '이미 모두 동물(원숭이 카피 · 악어 가하와 아내) — 바꿀 것 없음'
    return { ...b, animal_cast: map.map(([role, animal]) => ({ role, animal })), cast_line: castLine,
      page_list: b.page_list.map((p, i) => ({ ...p, draw: !map.length ? p.draw : i === 0 ? `[인물 = 동물: ${castLine}] ${p.draw}` : `[사람은 이 책 animal_cast 의 동물로] ${p.draw}`, people_as: map.length ? 'animal_cast' : null })),
      text_unchanged: src ? true : null }
  }),
}
// 지킴: 캐릭터 책 쪽마다 refs ≥1 · 단계 4 는 사람 책마다 표가 있음 · 쪽 수와 글이 34차와 같음
for (const b of out.books) {
  const o = art.books.find((x) => x.id === b.id)
  if (o.page_list.length !== b.page_list.length || o.page_list.some((p, i) => p.text !== b.page_list[i].text)) throw new Error(`글 바뀜 ${b.id}`)
  if (b.kind === 'cast' && b.page_list.some((p) => !p.refs?.length)) throw new Error(`refs 없음 ${b.id}`)
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify({ books: out.books.length, pages: out.summary.pages, cast_pages_with_friend_refs: out.books.filter((b) => b.kind === 'cast').flatMap((b) => b.page_list).filter((p) => p.refs.length > 1).length, stage4_with_animals: out.books.filter((b) => b.animal_cast?.length).length }))

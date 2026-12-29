// scripts/play/own-stories/word-friends-art-match-r39.mjs
// 39차(01:15) ① 짝 맞추기 · ② 닮음 검사 — Codex 그림(play-codex-out/cast-anime)과 친구 서른 · 주인공 넷을 잇고
// PLAY_WORD_FRIENDS_ROSTER.json 의 칸(art · looks · resemblance)으로 남긴다. 재실행 안전(같은 값을 다시 쓴다).
// 자리 = 그림 한 장의 왼쪽부터 1~5 · 윗줄 첫 모습 / 아랫줄 자란 모습. 판정은 Claude 가 그림을 직접 보고 한 번.
import fs from 'node:fs'
const F = 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json'
const BASE = 'D:/workspace/projects/vocaflow/play-codex-out/cast-anime/'
const r = JSON.parse(fs.readFileSync(F, 'utf8'))

// name: [그림, 자리, Codex 별칭, 고른 까닭, 바뀐 생김새(null = 종 그대로), 섬 맞춤 다시 그림 까닭(null = 그대로)]
const M = {
  Pip: ['friends-isl1.jpg', 1, 'Pip', '앞 작업 A안의 Pip 그대로 · 섬 1 첫 친구', '새싹 귀(끝에 물방울 점)를 단 크림빛 작은 몸, 주황 멜빵옷에 조개 단추. 자라면 물빛 날개깃과 물결 무늬 옷을 입는다(아홀로틀 → Codex Pip)', null],
  Tug: ['friends-isl1.jpg', 2, '물감 야크', '뿔 · 크게 뛰는 몸 · 빨강(자란 뒤 빨간 깃털 → 물감 뿔)', '물감이 흘러내리는 뿔의 털북숭이 야크. 자라면 물감 병 띠를 두른다(숫양 → 야크)', null],
  Mip: ['friends-isl1-extra.jpg', 3, '구름 물범', '구름 몸 · 날씨와 마음(무지개)', '구름 털 물범. 마음에 따라 배 아래로 무지개가 흐른다(구름 털뭉치 → 구름 물범)', null],
  Tav: ['friends-isl1.jpg', 5, '먹물 문어', '팔이 많아 여럿을 거드는 몸(arm · hand · foot)', '보라 먹물 문어에 큰 귀 같은 지느러미. 자라면 먹물 병 목걸이(불가사리 → 문어)', null],
  Dov: ['friends-isl3.jpg', 4, '소라 나팔 집게', '소라에 소리를 담는 몸 · 섬 동물 소리 흉내', '분홍 소라 나팔을 집으로 진 집게. 자라면 소라에 조개 목걸이(메아리 소라 → 소라 집게)', '섬 3 그림이라 섬 1(2.5등신 귀여움) 결로 한 번 줄여 그린다'],
  Fen: ['friends-isl5.jpg', 2, '다리 사슴', '기존 사슴 그대로 · 뿔이 표지판을 받친다', '남색 어린 사슴, 뿔 사이에 작은 다리와 등불(뿔 가지 → 다리 뿔)', '섬 5 그림이라 섬 2 결로 단순하게(뿔의 다리를 s 모양 가지와 표지판으로)'],
  Gub: ['friends-isl2.jpg', 1, '블록 비버', '느리지만 끝까지 쌓는 우직함 · 글자 블록', '글자 블록을 쌓는 붉은 비버. 자라면 블록 아치를 짓는다(이끼 요정 → 비버)', null],
  Mub: ['friends-isl5-extra.jpg', 3, '벌집 배달벌', '동그란 꿀벌 몸 · 부지런히 모으기', '동그란 꿀벌, 등에 벌집. 자라면 등불과 꽃(벌집 요정 → 꿀벌)', '섬 5 그림이라 섬 2 결로 단순하게(편지 가방 · 모자 빼기)'],
  Rup: ['friends-isl2.jpg', 2, '연필부리 새', '바람 · 행진하며 노래하기', '연필 끝 부리의 연두 새. 자라면 날개에 바람 줄무늬(깃발 여우 → 연필부리 새)', null],
  Nok: ['friends-isl5-extra.jpg', 1, '지퍼 지네', '마디가 이어져야 움직이는 몸(CVC 잇기)', '마디마디 이어진 붉은 지네, 고글 모자(블록 애벌레 → 지네)', '섬 5 그림이라 섬 2 결로 마디 셋만 크게, 망토 · 편지 빼기'],
  Zig: ['friends-isl4-extra.jpg', 5, '구두장이 아르마딜로', '기존 아르마딜로 그대로 · 말려 구르는 몸', '구두를 든 아르마딜로, 노란 목도리. 자라면 연장 앞치마(바람개비 → 구두)', '섬 4 그림이라 섬 3 결로 배낭 · 앞치마를 줄인다'],
  Fub: ['friends-isl3.jpg', 1, '방울 겨울잠쥐', '방울 · 소리를 함께 내는 다정함', '귀에 금방울을 단 겨울잠쥐. 자라면 방울 띠(방울 덩굴 → 겨울잠쥐)', null],
  Bim: ['friends-isl1-extra.jpg', 1, '프리즘 딱정벌레', '빛을 띠는 작은 벌레(반딧불 자리)', '무지개 프리즘 등껍질 딱정벌레. 자라면 빛 날개(반딧불 → 딱정벌레)', null],
  Teb: ['friends-isl3-extra.jpg', 2, '심벌즈 조개', '두 쪽이 짝을 이뤄 한 소리', '두 쪽 조개 안의 하얀 얼굴, 양손에 심벌즈(쌍둥이 조개 그대로)', null],
  Vun: ['friends-isl3.jpg', 2, '북 오소리', '북을 치며 사람을 모으는 흥', '배에 북을 단 너구리 오소리. 자라면 북채를 높이 든다(북 거북 → 북 오소리)', null],
  Bix: ['friends-isl4.jpg', 1, 'Bix', '앞 작업 A안의 Bix 그대로', '망토를 두른 레서판다 탐험가, 지도와 나침반(맥 → 레서판다)', null],
  Rok: ['friends-isl4.jpg', 3, '닻 퍼핀', '높은 곳에서 망원경으로 내려다보는 길잡이', '닻 띠를 맨 퍼핀. 자라면 망원경(오소리 → 퍼핀) — 닮음 고침 뒤 쓴다', null],
  Hev: ['friends-isl4-extra.jpg', 1, '우산 카피바라', 'scarf · shower · light — 두 가지를 붙이는 살림 차림', '파란 우산과 목도리의 카피바라. 자라면 등불 · 물결 망토(조약돌 블록 → 카피바라)', null],
  Lod: ['friends-isl4-extra.jpg', 2, '주전자 부엉이', 'pot · dish · oven — 살림 낱말을 담는 차분한 살림꾼', '구리 주전자를 든 부엉이. 자라면 김이 오르고 날개를 편다(서랍 항아리 → 부엉이)', null],
  Mox: ['friends-isl1-extra.jpg', 2, '비눗방울 복어', 'bubble · 방울마다 낱말', '방울을 부는 주황 복어. 자라면 방울마다 섬이 비친다(방울 해파리 → 복어)', null],
  Kol: ['friends-isl4.jpg', 4, '돋보기 도마뱀', '기존 카멜레온 그대로(말린 꼬리) · 지켜보고 적는 기록꾼', '모자와 가방의 카멜레온, 돋보기. 자라면 공책과 꽃', null],
  Jot: ['friends-isl4-extra.jpg', 4, '연 미어캣', '연을 타고 날며 물음을 전하는 심부름꾼', '연을 든 미어캣, 붉은 목도리. 자라면 해 무늬 연과 망토(하늘다람쥐 → 미어캣)', null],
  Zun: ['friends-isl5.jpg', 1, '밧줄 수달', '수달 모양 그대로 · 친구와 이어져 함께 돈다', '밧줄을 감은 산호빛 수달. 자라면 밧줄 다리(해시계 → 밧줄)', null],
  Tob: ['friends-isl5.jpg', 4, '톱니 천산갑', '굴러가는 바퀴 · 약속을 지키는 듬직함', '톱니바퀴를 진 천산갑. 자라면 큰 톱니 셋(도토리 수레 → 천산갑)', null],
  Wem: ['friends-isl4.jpg', 2, '열쇠 흰족제비', 'lock · knock · journey — 문을 여는 문지기', '열쇠 꾸러미의 흰족제비, 고글(고슴도치 → 흰족제비)', null],
  Ren: ['friends-isl6.jpg', 1, 'Ren', '앞 작업 A안의 Ren 그대로 — 닮음 고침 뒤 쓴다', '남색 큰 귀 이야기꾼, 망토와 책(눈표범 → 남색 여우꼴)', null],
  Lum: ['friends-isl6.jpg', 4, '인형극 나방', '기존 나방 그대로 · 안을 비춰 보는 불빛', '깃털 더듬이의 자줏빛 나방, 망토. 자라면 인형극 무대', null],
  Vox: ['friends-isl6-extra.jpg', 5, '기차 마을 용', '기존 용 그대로 · 순서를 크게 알리는 길잡이', '등에 기차와 마을을 진 붉은 용(불 없음)', null],
  Wim: ['friends-isl6-extra.jpg', 2, '그림자극 스라소니', '혼자 여러 역을 하는 무대', '등에 그림자극 무대를 진 보라 스라소니(산토끼 → 스라소니)', null],
  Gav: ['friends-isl6.jpg', 5, '등대 고래', '작은 고래 그대로 · 고요에게 말을 거는 바다', '등에 등대 섬을 진 물빛 고래. 자라면 오로라', null],
}
// 닮음 검사(그림을 직접 봄 + 웹 확인). level: 없음 · 약함 · 중간 · 강함
const R = {
  Pip: ['약함', '새싹 귀 크림빛 꼬마는 흔한 꼴이라 한 캐릭터로 모이지 않는다', null],
  Mip: ['약함', '배 아래로 흐르는 무지개 — 케어베어의 배 무늬 무지개 빛과 발상이 조금 겹친다', '무지개를 배가 아니라 구름 꼬리 끝에서 흐르게'],
  Vun: ['약함', '배북 치는 너구리는 일본 옛이야기(공유) · 폼포코와 소재가 같을 뿐 꼴은 다르다', null],
  Teb: ['약함', '조개 속 얼굴 — 포켓몬 셀러(Shellder)와 발상(조개 안 얼굴)이 겹친다. 혀 · 색은 다르다', '얼굴을 조개 밖 위로 올리거나 두 쪽에 눈을 하나씩'],
  Bix: ['약함', '망토 두른 레서판다 — 「메이의 새빨간 비밀」 · 아그레시브 레츠코와 동물만 같다. 실루엣 · 옷은 다르다', null],
  Rok: ['중간', '흰 배 · 검은 날개 새 + 세일러 모자 + 파란 리본 — 도널드 덕의 차림(발상 · 색)과 겹친다', '세일러 모자 · 파란 리본을 빼고 털모자와 밧줄 · 닻 띠만'],
  Hev: ['약함', '비 오는 날 우산 든 큰 동물 — 토토로의 정류장 장면이 살짝 떠오른다. 꼴은 다르다', null],
  Fen: ['약함', '남색 몸에 장식 뿔 사슴 — 포켓몬 제르네아스(Xerneas)의 색 · 뿔 발상과 조금 겹친다', '섬 2 판에서는 몸을 밤색으로, 뿔은 나뭇가지로'],
  Ren: ['중간', '남색과 흰 털의 두 발 개과 · 큰 뾰족 귀 — 포켓몬 루카리오 · 조로아크 계열이 떠오른다(실루엣 · 색)', '앞 생김새(눈표범)의 점무늬 · 둥근 귀로 돌리거나, 색을 남색 → 잿빛 은색, 머리 깃을 빼기'],
  Vox: ['약함', '몸에 마을을 진 동양 용 — 특정 캐릭터로 모이지 않는다', null],
  Gav: ['약함', '등에 섬을 진 고래는 옛 전설(아스피도켈론 · 공유)', null],
}
for (const f of r.friends) {
  const m = M[f.name]
  if (!m) throw new Error('no art ' + f.name)
  if (!f.looks_before_art) f.looks_before_art = f.looks
  f.art = { file: BASE + m[0], position: m[1], first: `${m[0]} 윗줄 왼쪽에서 ${m[1]}째`, grown: `${m[0]} 아랫줄 왼쪽에서 ${m[1]}째`, codex_alias: m[2], why: m[3], redraw_for_island: m[5] }
  f.looks = m[4] ?? f.looks
  const x = R[f.name] ?? ['없음', '그림을 보고 떠오르는 특정 게임 · 애니 캐릭터가 없었다', null]
  f.resemblance = { level: x[0], note: x[1], fix: x[2] }
}
const used = new Set(Object.values(M).map((m) => `${m[0]}#${m[1]}`))
if (used.size !== 30) throw new Error('dup art ' + used.size)
r.art = {
  source: BASE, decided: '2026-12-29 39차 · 사용자 결정(Codex 디자인 그대로)', reading: '각 장 왼쪽부터 1~5 · 윗줄 첫 모습 · 아랫줄 자란 모습',
  heroes: [
    { name: 'Kit', hero: 1, art: BASE + 'hero-1.jpg', codex: '호기심(고글 · 주근깨 · 소라)', why: '탐험가 — 고개 들어 보는 자세가 그대로 맞다' },
    { name: 'Jun', hero: 2, art: BASE + 'hero-2.jpg', codex: '씩씩함(곱슬 · 산 브로치)', why: '돌봄이 — 그림은 씩씩하다. 한 줄 성격을 「힘이 세서 먼저 달려가 붙잡아 주는 돌봄이」로 고쳐 맞춘다(대사는 그대로 맞는다)' },
    { name: 'Ari', hero: 4, art: BASE + 'hero-4.jpg', codex: '장난(자두색 모자 · 윙크)', why: '웃음꾼 — 윙크 · 손 내밀기' },
    { name: 'Mo', hero: 3, art: BASE + 'hero-3.jpg', codex: '차분함(초록 단발 · 둥근 안경 · 나침반)', why: '생각쟁이 — 오래 지켜보는 차분함' },
  ],
  heroes_resemblance: '넷 다 특정 캐릭터가 떠오르지 않았다(고글 · 안경 · 비니는 흔한 차림). 없음',
  new_drawing_needed: Object.entries(M).filter(([, m]) => m[5]).map(([n, m]) => ({ name: n, why: m[5] })),
  not_matched: [],
  unused_art_resemblance: [
    { art: 'friends-isl1.jpg 4째(붓꼬리 영원)', level: '강함', note: '꼬리 끝이 붓이고 물감으로 그린다 — 포켓몬 루브도(Smeargle)의 중심 발상과 같다. 몸(영원)과 색은 다르다', fix: '쓰려면 꼬리를 붓 대신 물방울 · 물감 방울 꼬리로. 이번 서른에는 넣지 않았다' },
    { art: 'friends-isl2.jpg 3째(붓 다람쥐)', level: '중간', note: '같은 붓 꼬리 발상(루브도)', fix: '쓰지 않음 · 쓰려면 붓을 손에만' },
    { art: 'friends-isl6-extra.jpg 1째(팝업북 거북)', level: '중간', note: '등딱지 위 큰 나무 거북 — 포켓몬 토대부기(Torterra)의 중심 발상', fix: '쓰지 않음 · 쓰려면 나무를 빼고 책 속 풍경만' },
    { art: 'friends-isl2-extra.jpg 2째(고리 친칠라)', level: '약함', note: '보라 쥐에 말린 꼬리 — 꼬렛(Rattata) 색 · 꼬리와 조금 겹친다', fix: '쓰지 않음' },
  ],
  web_checked: ['https://en.wikipedia.org/wiki/Smeargle', 'https://bulbapedia.bulbagarden.net/wiki/Torterra_(Pok%C3%A9mon)'],
  limit: '눈으로 본 판단이다. 출시 전 사람 검토 한 번을 더 둔다.',
}
fs.writeFileSync(F, JSON.stringify(r, null, 1) + '\n')
console.log(JSON.stringify({ friends: r.friends.length, redraw: r.art.new_drawing_needed.length, flagged: r.friends.filter((f) => ['중간', '강함'].includes(f.resemblance.level)).map((f) => f.name) }))

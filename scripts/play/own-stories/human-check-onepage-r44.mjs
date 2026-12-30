// scripts/play/own-stories/human-check-onepage-r44.mjs
// 44차 ⑥ 운영 전 사람 확인 한 장 — 닮음 · 목소리 배역 · 친구 책 서른 권 줄거리 · 소리 탈락 · 열린 바다 권리. 항목마다 「그대로 · 고침 · 뺌」 칸.
//   원본: PLAY_WORD_FRIENDS_RESEMBLANCE_SHEET.md · PLAY_VOICE_CAST.md §7 · PLAY_HUMAN_CHECK_R37.json(friend_books) · fails-r43-after.json · 열린 바다 권리(아래 LICENSE · 44차 DB 읽기).
// 실행(작업 폴더 뿌리): node scripts/play/own-stories/human-check-onepage-r44.mjs
import fs from 'node:fs'
const D = 'docs/vocaflow-2.0/'
const hc = JSON.parse(fs.readFileSync(D + 'PLAY_HUMAN_CHECK_R37.json', 'utf8'))
const fails = JSON.parse(fs.readFileSync('scripts/play/sound/cast/fails-r43-after.json', 'utf8'))
const maps = fs.readdirSync('scripts/play/sound/cast/map').filter((f) => /^map-(narr-r41|friends|fbook-isl\d|fbook2-isl\d|goods-r43|habits-r44|retry-r43|names-r44)\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync('scripts/play/sound/cast/map/' + f, 'utf8')))
const ready = maps.reduce((a, m) => a + (m.ready ?? 0), 0)
const LICENSE = { checked: '2026-12-30 44차 · library_books.license · source', n: 272, by: { 'CC BY 4.0 · lets_read': 95, 'CC BY 4.0 · african_storybook': 65, 'CC-BY-4.0 · gdl': 46, 'CC BY 4.0 · book_dash': 41, 'CC BY 4.0 · storyweaver': 25 } }
const box = '☐ 그대로 ☐ 고침 ☐ 뺌'
const L = ['# 운영 전 사람 확인 — 한 장 (44차 · 2026-12-30)', '', '한 번에 훑고 항목마다 하나에 표시한다. AI 판정은 「AI」로 적었다 — 사람이 본 것으로 세지 않는다.', '']
L.push('## 1. 닮음 (친구 서른 · AI 판정)', '', '|항목|지금 안|정함|', '|---|---|---|',
  '|Rok(섬 4) — 중간: 세일러 모자 · 파란 리본이 도널드 덕 차림과 겹침|털모자 · 밧줄 · 닻 띠로 고친 그림|' + box + '|',
  '|Ren(섬 6) — 중간: 남색 · 흰 털 두 발 개과가 루카리오 계열과 겹침|점무늬 · 둥근 귀 또는 잿빛 은색 · 머리 깃 빼기|' + box + '|',
  '|약함 10칸(Pip · Mip · Fen · Teb · Vun · Bix · Hev · Vox · Gav 등)|그대로(흔한 동물 · 색 겹침 수준)|' + box + '|',
  '|쓰지 않은 셋(붓꼬리 영원 · 붓 다람쥐 · 팝업북 거북)|계속 쓰지 않음|' + box + '|', '', '자세히: PLAY_WORD_FRIENDS_RESEMBLANCE_SHEET.md', '')
L.push('## 2. 목소리 배역 (AI 판정 · Codex 가 견본 311개를 듣고 낸 권고)', '', '|배역|목소리|정함|', '|---|---|---|',
  ...[['선생님', 'marin'], ['섬 1~3 이야기꾼', 'coral'], ['섬 4~5 이야기꾼', 'ash'], ['섬 6 이야기꾼', 'ballad'], ['열린 바다 조용한 이야기', 'sage'], ['열린 바다 놀이', 'verse'], ['열린 바다 모험', 'echo'], ['열린 바다 앎', 'shimmer'], ['열린 바다 하루', 'alloy'], ['열린 바다 옛이야기', 'cedar']].map(([a, b]) => `|${a}|${b}|${box}|`), '', '자세히: PLAY_VOICE_CAST.md §7', '')
L.push('## 3. 친구 책 서른 권 (줄거리 한 줄 · 걸린 것)', '', '|섬|친구|제목|줄거리|걸린 것|정함|', '|---|---|---|---|---|---|', ...hc.friend_books.books.map((b) => `|${b.island}|${b.friend}|${b.title}|${(b.plot ?? '').replace(/\|/g, '/')}|${b.flags}|${box}|`), '', '둘째 책 「자란 뒤 이야기」 서른 권 · 항해 일기 여섯 쪽은 PLAY_FRIEND_BOOKS2_ISL1~6.json · PLAY_HERO_VOYAGE_DIARY.json. 그림 고칠 곳: PLAY_FRIEND_BOOKS_PICTURE_FIXES_R43.md · 게시판 §117·§119.', '')
L.push('## 4. 소리 탈락', '', `준비된 줄(맵 합) ${ready} · 아직 탈락 ${fails.missing}(받아 적기 어긋남 ${fails.by.mishear ?? 0} · 이름 ${fails.by.name ?? 0} · 잘림 ${fails.by.cut ?? 0} · 잡음 ${fails.by.noise ?? 0}). 대부분 의성어(Brrrr · Mmmm) · 숫자(4,000 kg) · 줄임(Mr. · Dr.) · 낯선 이름(Nhây)으로 검사기가 엄한 것일 수 있다 — 표본 120 을 Codex 가 듣는 중(play-sound-fails/ · REPORT-sound-3.md). 그때까지 다시 만들지 않는다. 탈락한 줄은 화면에서 소리 없음.`, '', '|항목|정함|', '|---|---|',
  `|탈락 줄은 소리 없이 내보낸다(글은 보임)|${box}|`, `|Codex 보고 뒤 검사 기준을 고쳐 다시 잰다|${box}|`, `|친구 이름 읽는 법(Nok · Rok · Kol · Zun) — name-readings-r44.json|${box}|`, '')
L.push('## 5. 열린 바다 권리 (272권)', '', `${Object.entries(LICENSE.by).map(([k, v]) => `${k} ${v}`).join(' · ')} — 모두 CC BY(저작자 표시). 화면에 원작 · 지은이 · 그린이 · 라이선스 · 바꾼 점(낭독 음성 · 쪽 나눔)을 보여야 한다.`, '', '|항목|정함|', '|---|---|', `|CC BY 272권을 저작자 표시와 함께 운영에 싣는다|${box}|`, `|AI 낭독 음성을 「바꾼 점」으로 표시한다|${box}|`, '')
L.push('---', '', 'made: 2026-12-30 44차 ⑥ · 콘텐츠 세션 · 다시 만들기: node scripts/play/own-stories/human-check-onepage-r44.mjs')
fs.writeFileSync(D + 'PLAY_HUMAN_CHECK_ONEPAGE.md', L.join('\n') + '\n')
console.log(JSON.stringify({ ready, missing: fails.missing, books: hc.friend_books.books.length }))

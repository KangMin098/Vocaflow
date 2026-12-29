// scripts/play/own-stories/word-friends-resemblance-sheet-r40.mjs
// 40차 06:50 ④ 운영 전 사람 확인 묶음에 「친구 서른과 주인공 넷의 닮음 검사 결과」 한 장 —
//   그림 모음(r40-resemblance/sheet.jpg · 칸마다 번호 · 이름 · 정도)과 표(PLAY_WORD_FRIENDS_RESEMBLANCE_SHEET.md · 그림 · 떠오른 것 · 고친 내용 · 정할 것)를 ROSTER 에서 만든다.
//   PLAY_HUMAN_CHECK_R37.json 의 other 에 한 항목을 더한다(이미 있으면 그대로).
// 로컬 파일만 읽고 쓴다(네트워크 없음 · 재실행 안전). ffmpeg 필요. 실행(작업 폴더 뿌리): node scripts/play/own-stories/word-friends-resemblance-sheet-r40.mjs
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
const ART = 'D:/workspace/projects/vocaflow/play-codex-out/cast-anime/'
const OUT = 'scripts/play/own-stories/r40-resemblance'
const MD = 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_RESEMBLANCE_SHEET.md'
const HC = 'docs/vocaflow-2.0/PLAY_HUMAN_CHECK_R37.json'
fs.mkdirSync(OUT, { recursive: true })
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-rs-'))
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const FONT = 'C\\:/Windows/Fonts/malgun.ttf'
const items = []
for (const f of roster.friends) items.push({ who: f.name, kind: '친구', where: `섬 ${f.island} 레벨 ${f.level}`, file: path.basename(f.art.file), pos: f.art.position, level: f.resemblance.level, note: f.resemblance.note, fix: f.resemblance.fix, redraw: f.art.redraw_for_island })
for (const h of roster.art.heroes) items.push({ who: h.name, kind: '주인공', where: `hero-${h.hero}`, file: path.basename(h.art), pos: 0, level: '없음', note: roster.art.heroes_resemblance, fix: null })
for (const u of roster.art.unused_art_resemblance) { const m = u.art.match(/^(\S+) (\d)째\(([^)]+)\)/); items.push({ who: m[3], kind: '쓰지 않음', where: '—', file: m[1], pos: Number(m[2]), level: u.level, note: u.note, fix: u.fix }) }
const RANK = { 강함: 0, 중간: 1, 약함: 2, 없음: 3 }
items.forEach((x, i) => (x.no = i + 1))
// 그림 칸: 친구 = 시트 윗줄 n째(첫 모습) · 주인공 = 그림 전체
const COLOR = { 강함: '0x9C3A30', 중간: '0xB5803A', 약함: '0x6B6B6B', 없음: '0x2E7D5A' }
const tiles = items.map((x) => {
  const t = path.join(TMP, `t${String(x.no).padStart(2, '0')}.png`)
  const crop = x.pos ? `crop=iw/5:ih/2:(iw/5)*${x.pos - 1}:0,` : ''
  const label = `${x.no} ${x.who} · ${x.level}`.replace(/:/g, '\\:')
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', ART + x.file, '-vf', `${crop}scale=240:240:force_original_aspect_ratio=decrease,pad=240:240:(ow-iw)/2:(oh-ih)/2:white,pad=240:276:0:0:${COLOR[x.level]},drawtext=fontfile='${FONT}':text='${label}':x=8:y=246:fontsize=20:fontcolor=white`, t])
  return t
})
const cols = 8, rows = Math.ceil(tiles.length / cols)
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(TMP, 't%02d.png'), '-vf', `tile=${cols}x${rows}:padding=4:color=white`, '-frames:v', '1', '-q:v', '3', `${OUT}/sheet.jpg`])
fs.rmSync(TMP, { recursive: true, force: true })

const flagged = items.filter((x) => RANK[x.level] <= 1)
const row = (x) => `| ${x.no} | ${x.who} (${x.kind} · ${x.where}) | ${x.file}${x.pos ? ` 윗줄 ${x.pos}째` : ''} | **${x.level}** — ${x.note} | ${x.fix ?? '—'}${x.redraw ? ` · 섬 결 다시 그림: ${x.redraw}` : ''} |`
const md = `# 친구 서른 · 주인공 넷 닮음 검사 — 사람 확인 한 장 (운영 전)

> 2026-12-29 · 40차 · 콘텐츠 세션 · 만든 것: \`scripts/play/own-stories/word-friends-resemblance-sheet-r40.mjs\` (ROSTER 의 \`resemblance\` · \`art\` 에서 · 손으로 고치지 말 것)
> 그림 모음: [r40-resemblance/sheet.jpg](../../scripts/play/own-stories/r40-resemblance/sheet.jpg) — 칸 번호가 아래 표의 번호. 띠 색 = 정도(빨강 강함 · 갈색 중간 · 회색 약함 · 초록 없음).
> 방법: Claude 가 그림을 직접 보고 떠오르는 기존 캐릭터를 적은 뒤, 중간 이상은 웹(위키 · 불바피디아)으로 그 캐릭터의 모습을 확인했다. **눈으로 본 판단이지 법률 검토가 아니다.**

## 정할 것 (사용자 · 한 번 훑고)

| # | 정할 것 | 지금 안 |
|---|---|---|
${flagged.map((x) => `| ${x.no} | ${x.who} — ${x.kind === '쓰지 않음' ? '계속 쓰지 않을지' : '고친 그림으로 갈지'} | ${x.fix} |`).join('\n')}
| — | 약함으로 본 ${items.filter((x) => x.level === '약함').length}칸을 그대로 둘지 | 그대로(흔한 동물 · 색 겹침 수준) |

## 전체 표

| # | 누구 | 그림 | 떠오른 것 | 고친 내용 · 안 |
|---|---|---|---|---|
${items.map(row).join('\n')}

웹 확인: 루브도(Smeargle) https://en.wikipedia.org/wiki/Smeargle · 토대부기(Torterra) https://bulbapedia.bulbagarden.net/wiki/Torterra_(Pok%C3%A9mon)
`
fs.writeFileSync(MD, md)
const hc = JSON.parse(fs.readFileSync(HC, 'utf8'))
if (!hc.other.some((o) => o.where === MD)) { hc.other.push({ what: `친구 서른 · 주인공 넷 닮음 검사 한 장 — 중간 이상 ${flagged.length}칸(쓰는 친구 ${flagged.filter((x) => x.kind === '친구').length} · 쓰지 않은 그림 ${flagged.filter((x) => x.kind === '쓰지 않음').length}) 정하기`, where: MD, added: '2026-12-29 40차' }); fs.writeFileSync(HC, JSON.stringify(hc, null, 1) + '\n') }
console.log(JSON.stringify({ items: items.length, flagged: flagged.map((x) => `${x.who}:${x.level}`), by: Object.fromEntries(Object.keys(RANK).map((k) => [k, items.filter((x) => x.level === k).length])) }))

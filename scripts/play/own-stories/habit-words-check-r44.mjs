// scripts/play/own-stories/habit-words-check-r44.mjs
// 44차 ④ 친구 서른의 버릇 낱말(main habits.json word)이 그 친구 레벨 낱말 묶음(ROSTER words) 안에 있는지 대조한 표.
//   밖에 있으면 버릇(첫 책의 우스운 일)에 어울리는 묶음 안 낱말 하나를 후보로 둔다. Codex 움직임 세션이 이 표를 쓴다.
// 읽기만 · 두 파일 쓰기(재실행 안전). 실행(작업 폴더 뿌리): node scripts/play/own-stories/habit-words-check-r44.mjs
import fs from 'node:fs'
const h = JSON.parse(fs.readFileSync('../../main/apps/web/src/components/kids/papercut/motion/world/habits.json', 'utf8'))
const ro = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8')).friends
const PICK = { Tug: 'small', Mip: 'hair', Dov: 'bear', Fen: 'nose', Mub: 'ball', Zig: 'kick', Fub: 'swim', Bim: 'skate', Teb: 'wait', Vun: 'shirt', Bix: 'listen', Mox: 'tennis', Kol: 'mushroom', Jot: 'ride', Zun: 'year', Tob: 'count', Wem: 'square', Ren: 'float', Lum: 'beyond', Vox: 'engine', Wim: 'twin', Gav: 'whistle' }
const rows = ro.map((f) => { const x = h[f.name.toLowerCase()]; const inB = f.words.includes(x.word); const alt = inB ? null : PICK[f.name]; if (alt && !f.words.includes(alt)) throw new Error(`후보가 묶음 밖: ${f.name} ${alt}`); return { friend: f.name, island: f.island, level: f.level, habit_word: x.word, in_bundle: inB, suggest: alt, habit: x.source } })
fs.writeFileSync('docs/vocaflow-2.0/PLAY_HABIT_WORDS_CHECK_R44.json', JSON.stringify({ made: '2026-12-30 44차 ④', for: 'Codex 움직임 세션(버릇 뒤 1.6초 낱말) · 구현', rule: '친구를 누르면 뜨는 낱말은 그 친구 레벨의 낱말 묶음 안에서 — 진도보다 먼저 뜨지 않게', sound: 'map-habits-r43(지금 낱말) · map-habits-r44(후보 낱말 · 키 habit/<친구>)', out_of_bundle: rows.filter((r) => !r.in_bundle).length, rows }, null, 1) + '\n')
const md = ['# 버릇 낱말 대조 (44차)', '', '친구를 누르면 버릇 뒤 1.6초 뜨는 낱말이 그 친구 레벨 낱말 묶음 안에 있는지. 밖이면 후보(묶음 안)를 둔다. 소리: 후보는 `map-habits-r44.json`.', '', '|친구|섬·레벨|지금 낱말|묶음 안|후보|버릇|', '|---|---|---|---|---|---|', ...rows.map((r) => `|${r.friend}|${r.island}·${r.level}|${r.habit_word}|${r.in_bundle ? '예' : '아니오'}|${r.suggest ?? '—'}|${r.habit}|`)]
fs.writeFileSync('docs/vocaflow-2.0/PLAY_HABIT_WORDS_CHECK_R44.md', md.join('\n') + '\n')
const C = 'scripts/play/sound/cast/', ROLE = (i) => (i <= 3 ? 'tier1' : i <= 5 ? 'tier2' : 'tier3')
fs.writeFileSync(C + 'scope-habits-r44.json', JSON.stringify({ made: '2026-12-30 44차 ④', rows: rows.map((r) => ({ key: `habit/${r.friend.toLowerCase()}`, text: r.suggest ?? r.habit_word, kind: 'word', role: ROLE(r.island), island: r.island, group: 'habit' })) }, null, 1) + '\n')
console.log(JSON.stringify({ rows: rows.length, out: rows.filter((r) => !r.in_bundle).length }))

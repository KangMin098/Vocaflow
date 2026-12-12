// scripts/csat/bundle-drain/2024/fix-review.cjs — review.json 지적 반영(1회 · 재실행 안전)
const fs = require('fs')
const P = require('path').join(__dirname, '../../../../apps/web/src/lib/csat/items/2024.json')
const j = JSON.parse(fs.readFileSync(P, 'utf8'))
const OLD = '출제자가 여기 판 자리야. // 봐 봐.'
const NEW = { '2024#25': '출제자가 이건 도표와 맞게 썼어. // 봐 봐.', '2024#26': '출제자가 이건 글 그대로 옮겼어. // 봐 봐.', '2024#27': '출제자가 이건 안내문대로 적었어. // 봐 봐.', '2024#29': '출제자가 이 밑줄은 바르게 뒀어. // 봐 봐.', '2024#30': '출제자가 이 낱말은 흐름대로 뒀어. // 봐 봐.', '2024#42': '출제자는 이 낱말을 문맥대로 뒀어. // 봐 봐.', '2024#45': '출제자는 이 선지를 글대로 썼어. // 봐 봐.' }
const swap = (o, f) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'string' ? f(v) : v)))
for (const [id, rep] of Object.entries(NEW)) j.items[id] = swap(j.items[id], (s) => (s === OLD ? rep : s))
const R = (id, a, b) => { let n = 0; j.items[id] = swap(j.items[id], (s) => (s === a ? (n++, b) : s)); if (!n && !JSON.stringify(j.items[id]).includes(JSON.stringify(b))) throw new Error(id + ' 없음: ' + a) }
R('2024#29', '주어 infants 가 하는 일이라 수동 seemed 가 올 자리가 아니에요.', '과거형 seemed 를 쓰면 동사가 둘이 돼 자리가 깨져요.')
R('2024#29', '관계사가 나오면 그 뒤 절에 빈 칸이 있는지 세어요.', '밑줄 뒤 절이 이미 완전한지도 함께 세어요.')
const p29 = j.items['2024#29'].lecture.open.pauses[0]; p29.prompt = '밑줄 자리를 판단할 때 먼저 볼 것은?'; p29.options = ['그 자리가 문장에서 맡은 역할', '밑줄 낱말의 우리말 뜻']
R('2024#30', '밑줄 낱말이 있는 문장에 이유 절이 붙어 있으면, 그 이유와 행동이 같은 쪽을 향하는지 봐요.', '밑줄 낱말이 앞뒤 문장이 말하는 방향과 같은 쪽을 향하는지 봐요.')
const p30 = j.items['2024#30'].lecture.open.pauses[0]; p30.prompt = '밑줄 낱말을 판단할 때 무엇을 볼까요?'; p30.options = ['앞뒤 흐름과 같은 방향인지', '밑줄 낱말이 얼마나 어려운지']
R('2024#43', '출발, 달리는 중, 도착처럼 때와 장소 표지를 찾아 이어요.', '단락마다 때와 장소를 알리는 표지를 찾아 앞뒤를 이어요.')
R('2024#45', '재능 있는 선수였대요. 과거 습관을 말하는 used to 예요.', '재능 있는 선수였대요. used to be 는 예전 상태를 말해요.')
for (const [id, it] of Object.entries(j.items)) if (it.noStamp && JSON.stringify(it).includes(OLD)) throw new Error('남음 ' + id)
fs.writeFileSync(P, JSON.stringify(j, null, 2) + '\n')
console.log('ok')

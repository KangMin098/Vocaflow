// 금표본 최종 심사(review-s5c-A · B) 보정 — 문자열을 정확히 찾아 바꾼다. 못 찾으면 멈춘다(재실행 안전: 이미 바뀐 곳은 건너뜀).
const fs = require('fs')
const P = 'apps/web/src/lib/csat/items/'
const cache = {}
const load = (f) => (cache[f] ??= JSON.parse(fs.readFileSync(P + f + '.json', 'utf8')))
const get = (o, path) => path.split('.').reduce((a, k) => a[k], o)

/** 문자열 s 배열 안의 한 원소를 통째로 바꾼다 */
function rep(file, id, path, from, to) {
  const arr = get(load(file).items[id], path)
  const i = arr.findIndex((x) => x === from)
  if (i < 0) {
    if (Array.isArray(to) && !to.length) return // 지우기는 이미 지워졌으면 끝
    if (arr.some((x) => JSON.stringify(x) === JSON.stringify(to))) return
    throw new Error(`${id} ${path}: 못 찾음 — ${from}`)
  }
  arr.splice(i, 1, ...(Array.isArray(to) ? to : [to]))
}

// ── 탈락 4문항
rep('2026', '2026#20', 'lecture.transform.cues.1.s', '여기 이 문장, 셰익스피어는 연구되고 기려졌죠. 근데 작사가는 무시당했대요.', '여기 이 문장, 셰익스피어는 연구되고 기려졌죠. 근데 작사가는 대체로 무시당했대요. 대체로.')

{
  const cues = load('2026').items['2026#35'].lecture.lures['5'].long.cues
  const c0 = cues[0]
  const last = '근데 여러분, 뭘 뒤집어? // 사 번을 건너뛰면 닿는, 이 문장의 단기 양보.'
  if (c0.s.includes(last)) {
    c0.s = c0.s.filter((x) => x !== last)
    c0.s.push('근데 여러분, 뭘 뒤집어? //')
    cues.splice(1, 0, { r: 'trap', t: 'sentence:4', p: 600, s: ['사 번을 건너뛰면 닿는 앞 문장,', { en: 'In the short term' }, '으로 연 단기 양보.'] })
  }
}

rep('2026', '2026#43', 'lecture.lures.2.long.cues.1.s', '마지못해 동의하는 건 어느 단락이야? // 아빠가 설득하는 단락이요. 그게 먼저 있어야 해요.', '아빠가 독서 모임을 꺼내는 건 어느 단락이야? // 설득 단락이요. 그게 먼저 있어야 해요.')
{
  const s = load('2026').items['2026#43'].lecture.lures['4'].long.cues[0].s
  const i = s.findIndex((x) => x && x.en === 'Mia reluctantly agreed')
  if (i >= 0) s[i] = { en: 'After some persuasion' }
  rep('2026', '2026#43', 'lecture.lures.4.long.cues.0.s', '동의까진 좋아요. 그런데 첫 모임에 나오는 책, 어디서 왔어? // 도서관에서 받은 책이에요.', '설득 끝까진 좋아요. 그런데 첫 모임에 나오는 책, 어디서 왔어? // 도서관에서 받은 책이에요.')
  const pr = load('2026').items['2026#43'].note.pairs.lures['4'][0]
  if (pr.from === 'Mia reluctantly agreed') pr.from = 'After some persuasion'
}

{
  const s = load('2026').items['2026#44'].lecture.lures['4'].long.cues[0].s
  const i = s.findIndex((x) => x && x.en === 'Mia immediately shook her head')
  if (i >= 0) s[i] = { en: 'No, Dad' }
  rep('2026', '2026#44', 'lecture.lures.4.long.cues.0.s', '고개를 저으며 말한 사람, 누구야? // Mia 예요. 말 안에서 누구를 아빠라고 불러? // Sam 이요.', '아빠라고 부른 사람, 누구야? // Mia 예요. 그럼 아빠는 누구? // Sam 이요.')
  rep('2026', '2026#44', 'lecture.lures.4.short.cues.0.s', '고개를 저으며 말한 사람이 누구야? // Mia 예요.', '아빠라고 부른 사람이 누구야? // Mia 예요.')
}

// ── 2026#42 되묻기 · 41 근거 누설 줄임
rep('2026', '2026#42', 'lecture.transform.cues.0.s', '옷을 어떻게 입었는지 증거를 줘요. 자료가 있으면 전시가 살아나는 쪽이에요.', '옷을 어떻게 입었는지 증거를 줘요. 그 증거가 있을 때와 없을 때를 갈라 봐요.')
rep('2026', '2026#42', 'lecture.lures.1.long.cues.0.s', '근데 첫 문장이 이유를 이미 댔어요. 실물 옷은 긴 시간 동안 끊겨 있다고요.', '근데 첫 문장, 뭐라고 했어? // 실물 옷은 긴 시간 동안 끊겨 있대요. 이유를 이미 댄 거예요.')
rep('2026', '2026#42', 'lecture.lures.1.long.cues.1.s', '실물이 끊겼으면 다른 분야 자료에 기댈 수밖에 없죠. 그게 반드시라는 말이에요.', '실물이 끊겼으면 어디에 기대? // 다른 분야 자료요. 그게 반드시라는 말이에요.')
rep('2026', '2026#42', 'lecture.lures.2.long.cues.0.s', '여기 Garments should be seen 문장 안을 봐요. 몸 위에서 움직이는 옷, 마네킹에 멈춘 옷이 맞서 있죠.', '여기 Garments should be seen 문장 안을 봐요. 뭐랑 뭐가 맞서? // 몸 위에서 움직이는 옷, 마네킹에 멈춘 옷.')
rep('2026', '2026#42', 'lecture.lures.2.long.cues.1.s', '멈춘 것의 반대 자리니까 움직임이 맞아요.', '멈춘 것의 반대 자리엔 뭐가 와? // 움직임. 맞아요.')
rep('2026', '2026#42', 'lecture.lures.3.long.cues.1.s', '멈춰 있는 전시를 두고 그들이 생기 없다고 느낀다, 앞의 흐름과 맞아요.', '멈춰 있는 전시를 두고 그들이 어떻게 느껴? // 생기 없다고. 앞의 흐름과 맞아요.')
rep('2026', '2026#42', 'lecture.lures.4.long.cues.0.s', '여기 Fortunately 문장을 봐요. 그림, 판화, 사진, 영상 자료가 줄줄이 나와요.', '여기 Fortunately 문장을 봐요. 뭐가 줄줄이 나와? // 그림, 판화, 사진, 영상 자료예요.')
rep('2026', '2026#42', 'lecture.lures.4.long.cues.1.s', '다음 문장의 주어가 바로 그 자료들이에요. 자료가 하는 일은 증거를 주는 거죠.', '다음 문장의 주어가 바로 그 자료들이에요. 자료가 하는 일은? // 증거를 주는 거죠.')

// ── 2026#45 되묻기
rep('2026', '2026#45', 'lecture.lures.1.long.cues.1.s', '걱정한 사람을 Sam 으로 옮겨 읽으면 맞는 선지가 틀려 보여요.', '걱정한 사람을 Sam 으로 옮겨 읽으면? // 맞는 선지가 틀려 보여요.')
rep('2026', '2026#45', 'lecture.lures.2.long.cues.1.s', '첫 책을 골라도 되느냐고 물은 것도 Mia 예요. 고른 사람은 Mia 죠.', '첫 책을 골라도 되느냐고 물은 건 누구? // Mia 예요. 고른 사람은 Mia 죠.')
rep('2026', '2026#45', 'lecture.lures.3.long.cues.1.s', '앞 단락에 없다고 틀린 건 아니에요. 단락 위치가 아니라 장소로 찾으면 바로 나와요.', '앞 단락에 없으면 틀린 거야? // 아니에요. 단락 위치가 아니라 장소로 찾으면 바로 나와요.')
rep('2026', '2026#45', 'lecture.lures.4.long.cues.1.s', '도서관에서 Mia 가 미스터리를 좋아한다고 직접 말해요. 화자까지 적혀 있죠.', '도서관에서 미스터리를 좋아한다고 말한 사람, 누구야? // Mia 예요. 화자까지 적혀 있죠.')

// ── 2018#42 지문 밖 추론
rep('2018', '2018#42', 'lecture.lures.2.long.cues.0.s', '너무 가깝다. 가까우면 뭐가 생겨? // 곧바로 아는 직관이죠. 직관은 문제 쪽이야.', '너무 가깝다. 지문이 문제 삼는 건? // 바로 그 가까움이야.')

// ── 여는 말
rep('2026', '2026#34', 'lecture.open.cues.1.s', '예를 들면, 안 좋았다곤 못 하겠다, 이건 좋았다는 뜻이죠.', '예를 들면, 「제약이 없다」와 「제약이 없지 않다」는 낱말은 거의 같아도 뜻은 거꾸로죠.')
rep('2026', '2026#23', 'lecture.open.cues.0.s', '시간표에 맞춰 움직이는 경우라면, 속도를 앞세워도 된다는 거예요.', '그 조건이 어떤 경우에만 걸리는지, 직접 짚어 봐요.')
rep('2026', '2026#24', 'lecture.open.cues.1.s', '상업화하면 무엇을 잃을 수 있다고 할까요?', 'However 뒤에서 무엇이 달라지는지 봐요.')
rep('2026', '2026#24', 'lecture.open.cues.1.s', '그리고 그 위험을 두고, 필자는 계획하는 사람들에게 무엇을 하라고 할까요?', '그리고 필자가 그 뒤에 어떤 판단을 내리는지 따라가 봐요.')
rep('2017', '2017#42', 'lecture.open.cues.1.s', '(A)는 마음속 시계가 어떤 시계인지를 묻고,', '(A)와 (B)는 서로 다른 대목에서 값이 정해져요.')
rep('2017', '2017#42', 'lecture.open.cues.1.s', '(B)는 야구공 예에서 첫 타자의 빠르기를 물어요.', [])
rep('M2609', 'M2609#36', 'lecture.open.cues.0.s', '여러분, 글의 순서, 어떻게 풀어요? // 내용 흐름 보고 감으로 잇죠.', '여러분, 글의 순서. 「내용 흐름 보고 감으로 이으면 되지.」 정말? // 감은 둘로 갈려요.')
rep('M2609', 'M2609#36', 'lecture.open.cues.0.s', '눈은 잘 갔어요. 근데 감이 둘로 갈리면 뭘로 정할까?', '그럼 뭘로 정할까?')
rep('M2609', 'M2609#30', 'lecture.open.cues.0.s', '이 글은 하천 공학을 숲길에 빗대요. 낱말의 방향은 뭐가 정할까? // 골라 봐요.', '이 글은 하천 공학을 숲길에 빗대요.')

// ── M2609#29 끊긴 조각 · in which
{
  const s = load('M2609').items['M2609#29'].lecture.transform.cues[2].s
  const i = s.indexOf('섞이는 틀을 받는')
  if (i >= 0 && s[i + 1] === '전치사를 앞세운 관계사' && s[i + 2] === '가 맞죠. 정답은 이 번입니다.') {
    s.splice(i, 3, '섞이는 틀을 받는 전치사를 앞세운 관계사, 그러니까 in which 꼴이 맞죠. 정답은 이 번입니다.')
  }
}

for (const [f, j] of Object.entries(cache)) fs.writeFileSync(P + f + '.json', JSON.stringify(j, null, 2) + '\n')
console.log('ok', Object.keys(cache))

// ── 길이 상한(60초) 맞춤 — 위 보정 뒤 두 조각이 넘쳤다
{
  const c = (f) => (cache[f] = JSON.parse(fs.readFileSync(P + f + '.json', 'utf8')))
  c('2026')
  rep('2026', '2026#42', 'lecture.lures.1.long.cues.0.s', '근데 첫 문장, 뭐라고 했어? // 실물 옷은 긴 시간 동안 끊겨 있대요. 이유를 이미 댄 거예요.', '근데 첫 문장, 뭐라고 했어? // 실물 옷은 긴 시간 동안 끊겨 있대요.')
  rep('2026', '2026#45', 'lecture.lures.3.long.cues.1.s', '앞 단락에 없으면 틀린 거야? // 아니에요. 단락 위치가 아니라 장소로 찾으면 바로 나와요.', '앞 단락에 없으면 틀린 거야? // 아니에요. 장소로 찾으면 바로 나와요.')
  fs.writeFileSync(P + '2026.json', JSON.stringify(cache['2026'], null, 2) + '\n')
  console.log('length ok')
}

const fs = require('fs')
const D = 'D:/workspace/Vocaflow-csat-bundle-samples/apps/web/src/lib/csat/items/'
const cache = {}
const load = (f) => (cache[f] ??= JSON.parse(fs.readFileSync(D + f + '.json', 'utf8')))
const item = (id) => load(id.split('#')[0]).items[id]
const lure = (id, n, k) => item(id).lecture.lures[n][k]
function setS(frag, ci, si, old, nu) {
  const c = frag.cues[ci]
  if (c.s[si] !== old) throw new Error(`mismatch ${JSON.stringify(c.s[si])} != ${old}`)
  if (nu === null) c.s.splice(si, 1)
  else c.s[si] = nu
}
function setT(frag, ci, old, nu) {
  if (frag.cues[ci].t !== old) throw new Error(`t mismatch ${frag.cues[ci].t} != ${old}`)
  frag.cues[ci].t = nu
}
// ── 탈락 ──
setS(item('2026#24').lecture.transform, 1, 0, '바로 다음 문장이 저울을 꺼내요.', '작은 행사가 관객을 더 가른다는 말 뒤에, 필자가 저울을 꺼내요.')
{
  const tr = item('2026#19').lecture.transform
  const c0 = tr.cues[0]
  if (c0.t !== 'sentence:4') throw new Error('19 t')
  const a = { ...c0, s: ['앞쪽 감정 표현부터 모아요.', { en: 'Uncertain' }, '확신이 없어 어색하게 둘러보는 마음이에요.'] }
  const b = { ...c0, t: 'sentence:5', s: ['이어서', { en: 'unsure about which way to go' }, '어디로 갈지 몰라 헤매는 마음이에요.'] }
  tr.cues.splice(0, 1, a, b)
  setS(lure('2026#19', '5', 'long'), 1, 0, '소리치며 들뜬 흥분까지는 가지 않아요.', '들뜬 흥분이라고 할 만한 말은 지문에 없어요.')
  setS(lure('2026#19', '5', 'short'), 0, 0, '조용히 웃는 기쁨이에요.', '고개를 끄덕이고 밝게 웃는 기쁨이에요.')
  const lh = item('2026#19').note.lureHow
  if (!lh['5'].includes('조용히 웃는 반응을')) throw new Error('19 lh')
  lh['5'] = lh['5'].replace('조용히 웃는 반응을', '끄덕이며 밝게 웃는 반응을')
  setS(lure('2026#19', '2', 'short'), 0, 1, '끝에서는 웃어요. 어휘 함정이에요.', '끝에서는 웃어요. 앞 낱말을 뒤로 옮긴 어휘 함정이에요.')
}
{
  setT(lure('2015#34', '3', 'long'), 0, 'sentence:4', 'sentence:2')
  const l5 = lure('2015#34', '5', 'long')
  l5.cues[0].s = ['Nevertheless 는 앞말과 맞설 때 쓰는 말이에요.', '그런데 (A) 앞뒤는 맞서지 않아요.', '정의를 말한 뒤 텔레비전 하나에 대 보는 사례로 이어지죠.']
  l5.cues[1].s = ['(B) 뒤도 앞의 결과가 아니라 새 전화의 정보를 더하는 말이에요.', 'Consequently 도 맞지 않죠.', '두 칸 다 앞뒤 관계와 무관한 선지예요.']
  setS(lure('2015#34', '4', 'long'), 1, 2, '한 칸만 맞는 부분 사실이에요.', '(A)만 맞고 (B)를 놓친 부분 사실이에요.')
  setS(lure('2015#34', '4', 'short'), 0, 1, '부분 사실이에요.', '(B)가 어긋난 부분 사실이에요.')
}
{
  const p = item('M2609#30').lecture.open.pauses[0]
  if (p.prompt !== '앞 문항에서 낱말의 방향을 정한 것은 무엇이었나요?') throw new Error('30')
  p.prompt = '이 글에서 밑줄 낱말의 방향을 정하는 것은 무엇일까요?'
}
// ── 검사기 새 항목(lureSpots) ──
setT(lure('2017#42', '1', 'long'), 0, 'sentence:12', 'sentence:3')
setT(lure('2026#44', '1', 'long'), 0, 'sentence:4', 'sentence:7')
setT(lure('2026#45', '1', 'long'), 0, 'sentence:7', 'sentence:3')
setT(lure('2026#45', '2', 'long'), 0, 'sentence:23', 'sentence:11')
setT(lure('2026#45', '4', 'long'), 0, 'sentence:13', 'sentence:22')
{
  const l = lure('M2609#36', '5', 'long')
  if (l.cues[1].t !== 'sentence:1') throw new Error('36')
  const moved = l.cues[1].s
  l.cues.splice(1, 1)
  l.cues[1].s = [...moved, ...l.cues[1].s]
}
// ── 감점 ──
{
  const c = item('M1809#30').lecture.transform.cues.find((x) => x.t === 'sentence:7')
  const i = c.s.indexOf('세미나 기술을 안 배웠다면, 이라는 가정이에요. // 이 가정의 주어가 누구예요? Louise.')
  if (i < 0) throw new Error('1809')
  c.s[i] = '세미나 기술을 안 배웠다면, 이라는 가정이에요. 이 가정의 주어가 귀결까지 그대로 이어지죠.'
  c.s[i + 1] = '그럼 지금도 그 위협을 쓰고 있을 사람은? // Louise 예요.'
}
setS(lure('2026#45', '4', 'long'), 2, 2, '미스터리를 좋아한다고 한 사람은 Mia 예요.', null)
setS(lure('2026#40', '5', 'long'), 0, 0, '오 번의 떠받친다는 이 문장에도 나오는 말이에요.', '오 번의 support 는 이 문장의 sustain 과 같은 떠받친다는 뜻이에요.')
item('2026#40').note.lureHow['5'] += '(지문 낱말은 sustain)'
setS(lure('2026#40', '2', 'short'), 0, 1, '무관 함정이에요.', '분열을 지어낸 무관 함정이에요.')
lure('2026#34', '1', 'long').cues[1].s = ['그러면 법이 자유를 묶기는 하는데 합리적이지 않게 묶는다는 뜻이 남아요.', '필자는 이성적 존재가 어차피 하지 않을 일만 막으니, 법은 아예 자유의 제약이 아니라고 하죠.', '제한을 인정하는 쪽으로 돌린 반대 진술 함정이에요.']
{
  const l = lure('2026#38', '3', 'long')
  setS(l, 2, 1, '예시가 받는 말을 떼어 놓게 만든 지시어 선행사 절단 함정이에요.', '예시가 기대는 앞 진술을 떼어 놓게 만든 지시어 선행사 절단 함정이에요.')
  l.cues[2].s.push('여기서 끊기는 것은 지시어가 아니라 For example 이 받는 앞 진술이에요.')
  item('2026#43').note.lureHow['3'] = '모임 · 책 낱말이 (A)와 겹치는 도서관 장면을 (A) 바로 뒤에 두고 설득을 가운데로 보내, 고를 권한을 묻기 전에 이미 고른 꼴이 되게 했다'
  lure('2026#35', '1', 'long').cues[2].s = ['이메일과 회의에 붙잡힌 원인 다음에, 자기 관리가 밀리는 결과가 오는 차례 그대로예요.', '시작이 길어 차례가 뒤집힌 듯 의심하게 만드는 시간·인과 순서 역전 함정이에요.', '실제 차례는 원인에서 결과로 바르게 이어져요.']
}
setS(lure('2017#42', '1', 'long'), 1, 2, '한 칸만 맞는 부분 사실이에요.', '(B)만 맞고 (A)가 어긋난 부분 사실이에요.')
setS(lure('2017#42', '1', 'short'), 0, 1, '부분 사실이에요.', '서툰 것을 늦은 것으로 바꾼 부분 사실이에요.')
setS(lure('2017#42', '5', 'short'), 0, 1, '지문 밖 상식이에요.', '신비를 덧붙인 지문 밖 상식이에요.')
setS(lure('2018#42', '5', 'short'), 0, 1, '지문 밖 상식이에요.', '좋게 본다고 덧붙인 지문 밖 상식이에요.')
setS(lure('2026#41', '3', 'short'), 0, 1, '지문 밖 상식이에요.', '수집가 이야기를 덧붙인 지문 밖 상식이에요.')
setS(lure('2026#41', '5', 'short'), 0, 1, '어휘 함정이에요.', '삽화로 바꾼 어휘 함정이에요.')
setS(lure('2026#22', '3', 'short'), 0, 1, '부분 사실 함정이에요.', '진단을 결론으로 올린 부분 사실 함정이에요.')
setS(lure('2026#21', '4', 'short'), 0, 1, '부분 사실 함정이에요.', '결과 하나만 뜻으로 세운 부분 사실 함정이에요.')
setS(lure('2026#21', '1', 'short'), 0, 1, '무관 함정이에요.', '갈등을 지어낸 무관 함정이에요.')
setS(lure('2026#28', '1', 'long'), 2, 2, '쓰는 곳이 좁아지면 그것만으로 어긋난 선지예요.', null)
setS(lure('2026#28', '2', 'long'), 1, 1, '표에 있는 말이라 맞아 보이게 하는 부분 사실 함정이에요. 패스 이름과 혜택을 같은 줄에서 봐요.', '표에 있는 말이라 맞아 보이게 하는 부분 사실 함정이에요.')
setS(lure('2026#28', '3', 'long'), 1, 1, '혜택을 키워 말한 범위 과대 함정이에요. 숫자는 반드시 표의 그 칸에서 확인해요.', '혜택을 키워 말한 범위 과대 함정이에요.')
setS(lure('2026#28', '5', 'long'), 1, 1, '조건의 방향을 바꾼 반대 진술 함정이에요. 할 수 있다, 없다는 끝까지 읽어요.', '조건의 방향을 바꾼 반대 진술 함정이에요.')
setS(lure('2026#28', '5', 'long'), 2, 2, '못 넘긴다는 말은 구매 항목 마지막 줄에 있어요.', null)
{
  const old = '다음 문장은 이번 주까지 교무실로 내라는 마감까지 붙여 그 요청을 굳혀요.'
  const c = item('2026#18').lecture.transform.cues.find((x) => x.s.includes(old))
  c.s[c.s.indexOf(old)] = '다음 문장은 이번 주까지 필자의 사무실로 내라는 마감까지 붙여 그 요청을 굳혀요.'
}
for (const [f, j] of Object.entries(cache)) fs.writeFileSync(D + f + '.json', JSON.stringify(j, null, 2) + '\n')
console.log('ok', Object.keys(cache))

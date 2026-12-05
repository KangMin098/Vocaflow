// scripts/csat/bundle-drain/gold-c/ordinal.cjs — 강의의 서수 위치(「여섯 번째 문장」)를 걷어 낸다(item-check 서수 금지 · 2026-12-05)
// sentence:k 조각은 화면이 그 문장을 강조하므로 「이 문장」으로, 나머지(reject 조각)는 내용으로 가리키는 문장으로 바꾼다(MAP). convert.cjs 뒤에 돈다.
const fs = require('fs')
const path = require('path')
const F = path.join(__dirname, 'items.out.json')
const o = JSON.parse(fs.readFileSync(F, 'utf8'))
const ORD = '(?:첫|둘|두|셋|세|넷|네|다섯|여섯|일곱|여덟|아홉|열)\\s*(?:번)?\\s*째'
const PAIR = new RegExp(`${ORD}(?:와|과)\\s*${ORD}\\s*문장`, 'g')
const ONE = new RegExp(`${ORD}\\s*문장`, 'g')
const MAP = {
  '일곱 번째 문장, 안 고를 일만 막는다면, 조건이죠. 그럼 제한이 있어? // 없어요.': '빈칸 문장, 안 고를 일만 막는다면, 조건이죠. 그럼 제한이 있어? // 없어요.',
  '여섯 번째 문장의 이성적이라는 말을 합리적으로 바꿔, 제한 자체는 인정하게 만들었어요.': '법을 정의한 문장의 이성적이라는 말을 합리적으로 바꿔, 제한 자체는 인정하게 만들었어요.',
  '그리고 일곱 번째 문장의 조건과 방어자 사이에 이어지는 논리 있어? // 없어요.': '그리고 빈칸 문장의 조건과 방어자 사이에 이어지는 논리 있어? // 없어요.',
  '다섯 번째 문장은 뭐래? // 모든 시민을 평등하게 묶는 법 체계라면 악마들도 어울려 살 수 있대요.': '악마들의 나라 문장은 뭐래? // 모든 시민을 평등하게 묶는 법 체계라면 악마들도 어울려 살 수 있대요.',
  '네 번째와 다섯 번째 문장, 본성을 다스린다는 말에 부정이 걸려 법의 효력을 부정하게 됐어요.': '홉스 쪽 두 문장, 본성을 다스린다는 말에 부정이 걸려 법의 효력을 부정하게 됐어요.',
  '그 체계에 부정을 걸어 놨는데, 이상적이란 말에서 멈추면 걸려요. 여섯 번째 문장은 그 법을 어떻게 봐? // 받아들여요.': '그 체계에 부정을 걸어 놨는데, 이상적이란 말에서 멈추면 걸려요. 법을 정의한 문장은 그 법을 어떻게 봐? // 받아들여요.',
  '두 번째와 여섯 번째 문장의 말을 묶었어요. 부정을 거치면 지문이 받아들인 법을 부정해요.': '이성적 사회와 법의 정의, 두 곳의 말을 묶었어요. 부정을 거치면 지문이 받아들인 법을 부정해요.',
  '이 번은 네 번째 문장의 신뢰 문제를 스포츠 정신 교육으로 바꿨어요.': '이 번은 특별한 관계의 신뢰 문제를 스포츠 정신 교육으로 바꿨어요.',
  '삼 번은 일곱 번째 문장의 경향 진단을 결론처럼 세웠어요.': '삼 번은 관리자들이 경쟁 쪽으로 기운다는 경향 진단을 결론처럼 세웠어요.',
  '사 번은 세 번째 문장의 협력 쪽만 담고 경쟁을 뺐어요.': '사 번은 자원 효율을 위한 협력 쪽만 담고 경쟁을 뺐어요.',
  '오 번의 필연은 여덟 번째 문장에서 정보 공유에 붙은 말이에요.': '오 번의 필연은 지문에서 정보 공유 쪽에 붙은 말이에요.',
  '세 번째 문장은 멀리 있는 일의 규모가 바뀌었다는 쪽이에요.': '1990년대 아웃소싱 대목은 멀리 있는 일의 규모가 바뀌었다는 쪽이에요.',
  '밑줄을 푼 문장은 따로 있죠? // 두 번째 문장. 부분 사실.': '밑줄을 푼 문장은 따로 있죠? // 장소와의 끈이 끊긴다는 문장. 부분 사실.',
  '여섯 번째 문장은 이메일 몇 통, 클릭 몇 번의 간편함이에요. 결과 한 조각이죠.': '클릭 몇 번 이야기는 이메일 몇 통의 간편함이에요. 결과 한 조각이죠.',
  '세 번째와 네 번째 문장을 봐요.': '이야기끼리 맞붙는다는 문장과 이야기하는 존재 문장을 봐요.',
  '네 번째와 다섯 번째 문장을 봐요. 낱말은 겹치지만, 주장과 작동 방식으로 이미 이어진 사이예요.': '이야기하는 존재 문장과 작동 방식 문장을 봐요. 낱말은 겹치지만, 주장과 작동 방식으로 이미 이어진 사이예요.',
  '다섯 번째와 여섯 번째 문장을 봐요. 대학 사례는 바로 앞 문장을 받는 예시라 이미 이어져 있어요.': '작동 방식 문장과 대학 사례를 봐요. 대학 사례는 바로 앞 문장을 받는 예시라 이미 이어져 있어요.',
  '여섯 번째와 일곱 번째 문장을 봐요.': '대학 사례의 두 문장을 봐요.',
  '실은 뭘 뒤집는 결론이야? // 다섯 번째 문장의 양보.': '실은 뭘 뒤집는 결론이야? // 단기에는 마감이 클 수 있다는 양보.',
}
let a = 0
let b = 0
const miss = []
for (const [id, it] of Object.entries(o.items)) {
  const L = it.lecture
  for (const f of [L.open, L.transform, ...Object.values(L.lures).flatMap((l) => [l.long, l.short])])
    for (const c of f.cues)
      c.s = c.s.map((s) => {
        if (typeof s !== 'string') return s
        if (MAP[s]) return b++, MAP[s]
        if (!ONE.test(s)) return s
        ONE.lastIndex = 0
        if (!/^sentence:/.test(c.t)) return miss.push(`${id} ${c.t} ${s}`), s
        a++
        return s.replace(PAIR, '이 두 문장').replace(ONE, '이 문장')
      })
}
fs.writeFileSync(F, JSON.stringify(o, null, 2) + '\n')
console.log(`sentence 조각 ${a} · 내용 지시 ${b} · 남음 ${miss.length}`)
for (const m of miss) console.log(' · ' + m)

// M2609#29: 「in which」 는 지문에 없는 고친 꼴이라 영어 인용으로 쓰지 않는다
{
  const o2 = JSON.parse(fs.readFileSync(F, 'utf8'))
  const L = o2.items['M2609#29'].lecture
  for (const f of [L.open, L.transform, ...Object.values(L.lures).flatMap((l) => [l.long, l.short])])
    for (const c of f.cues) c.s = c.s.map((s) => (typeof s !== 'string' && s.en === 'in which' ? '전치사를 앞세운 관계사' : s))
  fs.writeFileSync(F, JSON.stringify(o2, null, 2) + '\n')
}

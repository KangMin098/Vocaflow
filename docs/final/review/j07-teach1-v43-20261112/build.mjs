import fs from 'node:fs'
const SRC='D:/workspace/Vocaflow-main-serving/apps/web/src/lib/knowledge/authored/r5-central-meaning.v1.json'
const raw=fs.readFileSync(SRC,'utf8'); const p=JSON.parse(raw)
const it=p.items.find(i=>i.id==='r5-cm-teach-1')
const T=it.body.teach
T[1].text="'Yet'(3번)에서 글의 방향이 바뀐다. 이 문장은 앞의 태도(쉬운 과제만 실수 없이 반복하기)를 반박하는 판단이다: 그런 연습으로는 배우는 것이 적다. 다만 무엇이 배움에 쓸모 있는지는 아직 말하지 않는다 — 그 답은 4번에서 나온다. 신호어를 찾은 뒤에는 그 문장이 실제로 무엇을 말하는지 읽자."
T[2].text="'In fact'(4번)는 3번의 반박을 이어받아 필자가 가장 말하고 싶은 판단을 내놓는다: 연습 중 실수는 학습자가 얻을 수 있는 가장 쓸모 있는 정보 가운데 하나다. 뒤의 5번과 6번은 이 판단을 뒷받침하는 이유와 예시다."
T[5].text="정답 ①은 4번(주장)과 7번(다시 말하기)의 공통 의미를 우리말로 바꿔 쓴 것이다. 정답은 본문 표현을 그대로 옮기기보다 '다음에 배울 지점'처럼 바꿔 쓰는 경우가 많으니, 같은 말이 아니라 같은 뜻을 찾자."
p.set='r5-central-meaning.v4.3'
p.provenance.revisionNote+=" · v4.3 proposal(2026-11-12): teach-1 만 수정 — teach[1] Yet(3번)을 '이유 없는 예고'가 아니라 앞 태도를 반박하는 실질 판단으로 설명(codex D6 P1), teach[2] 주장-근거 관계 문구·'some of the most useful' 정확화(D5 P2), teach[5] 정답 바꿔쓰기 단정 완화(D4 P2). answer·claim·sentences·gold 불변. 다른 문항 바이트 불변."
const eol=raw.includes('\r\n')?'\r\n':'\n'
let out=JSON.stringify(p,null,2).replace(/\n/g,eol); if(raw.endsWith(eol)) out+=eol
fs.writeFileSync('r5-central-meaning.v4.3.proposed.json',out)
// review items file
const items=JSON.parse(fs.readFileSync('items.json','utf8'))
console.log(Object.keys(items), items.items?.map(i=>i.id))

// scripts/csat/bundle-drain/M2309/fix26.cjs — 빠른 노선 M2309#26 화법 하한 ⑥(짧은 문장) 보정 · 낱말만 · 사실 그대로
const fs = require('fs')
const path = require('path')
const F = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items/M2309.json')
const d = JSON.parse(fs.readFileSync(F, 'utf8'))
const c = d.items['M2309#26'].lecture.transform.cues
if (c[0].s[2] === '사회 심리학 연구를 이어 갔어요.') c[0].s[2] = '사회 심리학 연구요. 이어 갔대요. 멈추지 않았죠.'
if (c[1].s[0].startsWith('선지는 Stanford 에서 연구를 중단했대요. 학교도 분야도')) c[1].s[0] = '선지는 Stanford 에서 연구를 중단했대요. 학교도 같아요. 분야도 같아요. 동사만 거꾸로예요.'
fs.writeFileSync(F, JSON.stringify(d, null, 2) + '\n')

import { readFileSync,existsSync } from 'node:fs'
import { join } from 'node:path'
import { fingerprint } from '../studio-receipt'
import { catalog } from './catalog'
import type { Task,Unit } from './types'
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const style=`@page{size:A4;margin:15mm}body{max-width:720px;margin:auto;padding:5%;font:17px/1.7 system-ui;color:#18323c;word-break:keep-all;overflow-wrap:anywhere}header{border-top:6px solid #08736d;padding:16px 0;color:#07675d}article{border-top:1px solid #9ab7b3;padding:16px 0;break-inside:avoid}p,div{white-space:pre-line}h1{font-size:1.65em;line-height:1.35}h2{font-size:1.1em;color:#08665f}aside{padding:14px;background:#eff7f5;border-left:4px solid #28847b}audio{width:100%}small,footer{color:#506271;font-size:.81em}footer{margin-top:30px}.art{font-size:1.65em;white-space:pre-wrap}textarea{font:inherit;box-sizing:border-box;width:100%;min-height:90px;border:1px solid #719491;border-radius:8px}button{min-height:44px;font:inherit;background:white;border:1px solid #719491} @media print{button,audio{display:none}body{font-size:12pt;padding:0}textarea{resize:none}}`
export function pages(u:Unit,hash:string,root:string){
 const p=catalog[u.id-1]!
 function sheet(mode:'student'|'teacher'|'a'|'b'){
  const teacher=mode==='teacher',practice=mode==='student',exam=!teacher&&!practice
  const name=exam?'독립 연습 '+mode.toUpperCase()+'형':teacher?'교사용 지도안':'학생용 활동지'
  function card(t:Task,label:string){
   const path=join(root,'audio',fingerprint(t.audio||'')+'.mp3')
   const sound=!t.audio?'':existsSync(path)?'<audio aria-label="영어 듣기" controls preload="none" src="data:audio/mpeg;base64,'+readFileSync(path).toString('base64')+'"></audio>':'<p>교사가 지도안의 대본을 읽어 주세요.</p>'
   return '<article><h2>'+label+'</h2><div>'+esc(t.text)+'</div>'+(t.art?'<p class="art">'+esc(t.art)+'</p>':'')+sound+
    '<p><b>'+esc(t.prompt)+'</b></p>'+(teacher?'<aside>'+(t.audio?'<p>낭독 대본　'+esc(t.audio)+'</p>':'')+'<p>답안·관찰 예　'+esc(t.answer)+'</p><p>'+esc(t.why)+'</p></aside>':
    '<textarea aria-label="'+label+' 응답" placeholder="답 또는 관찰 기록 · 저장되지 않습니다"></textarea>')+'</article>'
  }
  const body=exam?card(u[mode],'새 과제'):'<aside><b>'+esc(u.goal)+'</b><p>'+esc(u.teach)+'</p></aside>'+
   u.steps.map((t,i)=>card(t,'연습 '+(i+1))).join('')+(teacher?card(u.a,'독립 A')+card(u.b,'독립 B')+'<h2>다음 지도</h2><p>'+esc(u.follow)+'</p><p>도움 여부와 근거를 기록하세요. 정답을 알려 준 시도는 독립 성공에서 제외합니다. 같은 문항을 지연 검사에 재사용하지 마세요.</p>':'')
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(name+' · '+p.name)+'</title><style>'+style+'</style><body><header>everyEN　/　'+u.id+'　'+p.age+' · '+p.level+'　/　'+name+'</header><h1>'+esc(exam?p.name:u.title)+'</h1><p>자체 제작 비공개 발췌 · 공식 시험 및 출판 교재와 무관</p>'+body+
   '<footer>시범 단원 · '+hash.slice(0,12)+' · 미노출 여부 별도 확인 · 동등 난도 미검증 · 음성은 교사 대본 또는 합성음</footer></body></html>'
 }
 return {student:sheet('student'),teacher:sheet('teacher'),a:sheet('a'),b:sheet('b')}
}

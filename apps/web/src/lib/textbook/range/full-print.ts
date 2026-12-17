import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { catalog } from './catalog'
import type { Unit, Task } from './types'

const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const hash=(s:Buffer|string)=>createHash('sha256').update(s).digest('hex')
function clip(root:string,line:string){
 const key=hash(line), dir=join(root,'audio')
 const original=join(dir,'full-'+key+'.mp3')
 if(!existsSync(original))return null
 const bytes=readFileSync(original)
 const words=line.match(/[A-Za-z]+(?:['’][A-Za-z]+)*|[0-9]+/g)?.length
 const stem=join(dir,(words===1?'paced-word-v2-':'paced-v1-')+key+'-'+hash(bytes))
 if(!existsSync(stem+'.sha256'))return bytes
 const adjusted=readFileSync(stem+'.mp3')
 if(!adjusted.length||hash(adjusted)!==readFileSync(stem+'.sha256','utf8'))throw Error('studio_audio_integrity')
 return adjusted
}
export function mediaInventory(units:Unit[],root:string){
 const lines=[...new Set(units.flatMap(u=>[...u.steps,u.a,u.b].flatMap(t=>t.audio?[t.audio]:[])))]
 const clips=lines.map(line=>{const file=clip(root,line);return file?hash(file):null})
 return {hash:hash(JSON.stringify(clips)),scripts:lines.length,local:clips.filter(Boolean).length,missing:clips.filter(v=>!v).length}
}
const css=`@page{size:A4;margin:16mm 16mm 17mm;
 @bottom-left{content:"everyEN  /  내부 검수본";font:9pt system-ui;color:#365262}
 @bottom-right{content:counter(page) "  /  " counter(pages);font:9pt system-ui;color:#365262}
}*{box-sizing:border-box}body{margin:0 auto;max-width:820px;padding:4%;font:17px/1.65 system-ui;color:#173044;word-break:keep-all;overflow-wrap:anywhere}h1{font-size:2.2em;line-height:1.25}h2,h3{line-height:1.35;break-after:avoid}header{border-top:9px solid #066d67;padding:22px 0}small,footer{color:#53626d}h2,summary,a{color:#076962}nav{display:grid;gap:10px}article{break-inside:avoid;border-top:1px solid #8eb1ae;padding:14px 0;margin:1em 0}aside{padding:14px 18px;border-left:4px solid #00857f;background:#eff7f6}p,aside,div{white-space:pre-wrap}.art{font-size:1.55em;line-height:1.4}.task{font-family:Georgia,system-ui,serif;font-size:1.1em}label{display:inline-block;margin-right:12px}input[type=checkbox]{width:1em;height:1em;vertical-align:middle}textarea{font:inherit;field-sizing:content;width:100%;min-height:96px;border:1px solid #abc5c2;border-radius:6px;padding:8px}audio{width:100%;display:block;margin:8px 0}section{margin-top:32px;break-before:page}footer{border-top:1px solid #88aba9;padding:8px}table{width:100%;border-collapse:collapse}td,th{text-align:left;border-bottom:1px solid #a3bdbb;padding:6px}tr{break-inside:avoid}@media print{body{font-size:11pt;padding:0}audio{display:none}a{text-decoration:none}textarea{min-height:21mm;resize:none}article{padding:7px 0;margin:8px 0}footer{font-size:9pt}h2{margin-top:0}

 h1{font-size:23pt}header{padding:15px 0}nav{grid-template-columns:1fr 1fr;gap:6px 14px}
 nav a{padding:5px 0;border-bottom:1px solid #cadcdb}
 section{margin-top:0}aside{padding:8px 12px}
 article{break-inside:avoid-page}article h3{font-size:11pt;margin:4px 0 6px;color:#075e5b}
 article p{margin:6px 0}.art{font-size:24pt;line-height:1.35}
 @supports (field-sizing:content){textarea{height:auto;overflow:visible}}
 textarea::placeholder{color:transparent}textarea{display:block}
 .mock article{font-size:10.5pt;line-height:1.38}
 .mock .task{font-size:11pt;line-height:1.42}
 .mock textarea{height:11mm;min-height:11mm}
 .mock article b{font-weight:500}
 .assessment section{break-inside:avoid-page}
 .assessment section:nth-of-type(even){break-before:auto;border-top:2px solid #076962;padding-top:7mm;margin-top:8mm}
 .assessment textarea{min-height:34mm}
 .follow{break-inside:avoid-page}
 footer{display:none}
} `
export function fullPages(units:Unit[],id:number,digest:string,root:string){
 const profile=catalog[id-1]!
 const title=esc(profile.name)
 const footer='<footer>everyEN　·　자체 개발 비공개 교재　/　원고 '+digest.slice(0,12)+'　·　저장·발행 없음</footer>'
 function card(t:Task,n:string,teacher:boolean){
  let sound=''
  if(t.audio){
   const file=clip(root,t.audio)
   if(file)sound='<audio controls preload="none" aria-label="'+n+' 듣기" src="data:audio/mpeg;base64,'+file.toString('base64')+'"></audio>'
   else sound='<small>지도안에 있는 지문을 읽어 주세요.</small>'
  }
  if(id===22&&sound)sound='<details><summary>답을 기록한 뒤 낭독으로 확인</summary>'+sound+'</details>'
  const labels=id===15?['① 인과 요약','② 내용 이해']:id===13?['① 정보 정리','② 교과 어휘']:id===16?['① 내용과 근거','② 문맥 어휘','③ 문법 적용']:undefined
  const fields=labels?labels.map(name=>
   '<label style="display:block">'+name+'<textarea aria-label="'+n+' '+name+'" rows="2"></textarea></label>').join(''):'<textarea aria-label="'+n+' 응답" placeholder="응답 또는 관찰 기록"></textarea>'
  return '<article><h3>'+n+'</h3><div class="task">'+esc(id===15?t.text.replace(/\n\n/g,'\n'):t.text)+'</div>'+(t.art?'<p class="art">'+esc(t.art)+'</p>':'')+sound+'<p><b>'+esc(t.prompt)+'</b></p>'+
    (teacher?'<aside>'+(t.audio&&id!==22?'<p>낭독 대본　'+esc(t.audio)+'</p>':'')+'<p>답안·관찰 예　'+esc(t.answer)+'</p>'+esc(t.why)+'</aside>':fields)+'</article>'
 }
 function sheet(mode:'student'|'teacher'|'a'|'b'){
  const teacher=mode==='teacher',exam=mode==='a'||mode==='b'
  const role=teacher?'교사 지도와 채점':exam?(id===37?'회차별 추가 확인 ':'독립 확인 ')+mode.toUpperCase():'학생용'
  const pages=units.map((u,i)=>{
   const label=id===37?(i+1)+'회':(i+1)+'단원'
   const topic=exam?label:label+'　'+esc(u.title)
   const lesson=exam?'':'<aside><b>'+esc(u.goal)+'</b><p>'+esc(u.teach)+'</p></aside>'
   const items=[...u.steps,u.a,u.b]
   const body=exam?card(u[mode],label+' '+role,false):(
    (id===37?items:u.steps).map((t,j)=>card(t,label+' · '+(j+1)+(id===15&&i>=12?'장':'')+(id===37?(t.audio?' 듣기':' 독해'):''),teacher)).join('')+
    (teacher?((id===37?'':card(u.a,label+' · 확인 A',true)+card(u.b,label+' · 확인 B',true))+'<div class="follow"><h3>'+label+' · 다음 지도</h3><p>'+esc(u.follow)+'</p></div>'):''))
   const reminders=exam||id===37||(id===23&&i>=8)?'':'<p>다시 확인　<label><input type="checkbox"> 도움 없이 설명</label><label><input type="checkbox"> 근거 재확인</label><label><input type="checkbox"> 더 연습</label></p>'
   return '<section id="u'+i+'"><h2>'+topic+'</h2>'+lesson+body+reminders+footer+'</section>'
  })
  const navigation=units.map((u,i)=>'<a href="#u'+i+'">'+(i+1)+'　'+(exam?'확인 과제':esc(u.title))+'</a>').join('')
  const intro=id===37?(teacher?'회차별로 듣기와 독해를 분리해 채점하고 근거를 확인하세요.':'회차별 지시에 따라 혼자 풀고 답을 기록하세요.'):exam?'다른 형식의 정답이나 교재를 보지 않고 답하세요. 동일 난도와 첫 노출은 별도 확인이 필요합니다.':
    teacher?'먼저 혼자 답하게 한 뒤 도움과 근거를 구분해 기록하세요. 확인 A와 B는 다른 날에 배정합니다. 같은 문항의 재시도를 첫 성취로 기록하지 마세요.':
    '먼저 예시를 보고 스스로 풀어 보세요. 어려웠던 단원에 표시하고 새로운 자료로 다시 확인하세요.'
  const local='<p>입력은 자동 저장되지 않습니다. 개인 정보를 쓰지 마세요. 보관하려면 새로고침 전에 인쇄에서 PDF 저장을 선택하고 마지막 줄까지 확인하세요.</p>'
  const schedule=id===7?'<p>두 낱말을 읽고 써 보세요. 연습 1에서는 카드를 보고, 연습 2부터는 카드를 가리고 들어요. 평가 때는 문장을 한 번만 듣고 빈칸마다 한 낱말씩 적으세요.</p>'+(teacher?'<p>평가 A와 B는 다른 날 진행합니다. 문장 안의 두 목표어에 각 1점을 주고 같은 낱말이 반복되면 모두 맞아야 1점입니다. 대소문자와 문장 부호는 따로 기록하세요. 시험 전에는 해당 단원의 카드나 지도안을 보여 주지 마세요. 인쇄물은 지도안의 대본을 자연스러운 속도로 읽으세요.</p>':''):id===15?'<p>1~4단원은 75~95단어, 5~8단원은 100~120단어, 9~12단원은 125~150단어짜리 이야기입니다. 13단원부터는 두 장을 이어 한 편을 완독하세요. 이때 평가 A·B는 150~185단어의 별도 이야기입니다.</p>'+(teacher?'<p>인물의 문제와 행동을 인과관계에 맞게 요약하면 1점, 세부 질문의 조건을 충족하면 1점입니다. 의미가 통하는 다른 표현도 인정합니다. 이틀 뒤 같은 이야기를 책 없이 다시 말하게 하세요. 완독 여부와 사건·이유 회상을 따로 적고, 새 글에 적용하는 평가는 따로 진행하세요.</p>':'<p>글을 다 읽은 날을 적으세요. 이틀 뒤 책을 덮고 인물에게 생긴 일과 그 인물이 그렇게 행동한 이유를 떠올려 보세요.</p>'):id===13?'<p>먼저 글을 읽고 표나 그림에 들어갈 정보를 순서대로 채우세요. 새로 배운 낱말은 글 속에서 다시 찾아보세요.</p>'+(teacher?'<p>① 정보 정리와 ② 교과 어휘를 나눠 각각 1점으로 기록합니다. 여러 칸을 채우는 문제는 모든 칸이 맞으면 1점입니다. 틀린 칸의 근거 문장만 다시 찾게 하고, 다른 날 새 글로 확인하세요.</p>':''):id===16?'<p>한 글에 세 가지 과제가 있습니다. ① 내용의 근거를 본문에서 찾고, ② 문맥에 맞는 뜻을 판단한 다음 ③ 문법을 적용하세요.</p>'+(teacher?'<p>영역별 1점으로 기록합니다. 여러 조건이 있는 문항은 모두 충족하면 1점입니다. 표현이 달라도 의미와 문법 조건이 맞으면 인정합니다. 평가 A에서 놓친 영역을 복습한 뒤 다른 날 B를 풀게 하세요. 각 평가에서 영역별 만점은 12점입니다.</p>':''):id===22?'<p>1~4단원은 75~95단어, 5~8단원은 90~110단어, 9~12단원은 105~125단어, 13~20단원은 110~130단어입니다. 먼저 소리 없이 읽고 답한 뒤 낭독으로 다시 확인하세요. 독립 평가에서는 낭독을 사용하지 않습니다.</p>'+(teacher?'<p>글마다 제목 1점과 근거 1점을 따로 기록하세요. 근거는 핵심을 뒷받침하는 본문 한 문장으로, 예시 외의 타당한 인용도 인정합니다. 두 기준을 모두 충족해야 성공입니다. A와 B는 서로 다른 날 보세요.</p>':''):id===23&&units.length===35?'<p>1~8단원은 기본 훈련입니다. 9~28단원은 모의 20회로, 회차당 20점입니다. 29~35단원 누적 단어 시험은 모의 3·6·9·12·15·18·20회 직후에 풉니다. 각 시험은 8점입니다. 평가 A·B는 모두 별도 과제입니다.</p>':''
  const warning=schedule+local+(id===37?'<p>자체 실전 연습용입니다. 마지막 두 문항은 회차 내 문제이며 별도 성취 검사에 재사용하지 않습니다. 공식 시험의 난도·시간과 일치한다는 근거는 없습니다.</p>':'')
  const review=teacher?'<section><h2>누적 확인 기록표</h2><p>일주일 뒤와 한 달 뒤에 새 문맥에서 확인합니다. 이미 푼 경우 새 문제를 준비하세요.</p><table><tr><th>단원</th><th>근거와 도움</th><th>7일</th><th>30일</th></tr>'+units.map((u,i)=>'<tr><td>'+(i+1)+' '+esc(u.title)+'</td>'+['근거와 도움','7일','30일'].map(t=>'<td><input type="checkbox" aria-label="'+(i+1)+'단원 '+t+' 확인"></td>').join('')+'</tr>').join('')+'</table></section>':''
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' · '+role+'</title><style>'+css+(id===15?'@media print{article{line-height:1.4}article .task{font-size:11pt;line-height:1.34}article p{margin:6px 0}}':'')+(id===37?'@media print{@supports (field-sizing:content){.mock textarea{height:auto;min-height:11mm;overflow:visible}}}':'')+'@page{@top-right{content:"everyEN  /  '+id+'  /  '+role+'  /  원고 '+digest.slice(0,12)+'";font:9pt system-ui;color:#365262}}</style><body class="'+(id===37?'mock':exam?'assessment':'lesson')+'"><header><small>everyEN　/　'+profile.age+'　·　'+profile.level+'　·　'+role+'</small><h1>'+title+'</h1><p>'+intro+'</p>'+warning+'<p>자체 제작 원고 · 외부 출판물·학교·공인시험과 무관 · 인쇄 시 듣기는 별도 대본 활용</p></header><nav>'+navigation+'</nav>'+pages.join('')+review+'</body></html>'
 }
 return {student:sheet('student'),teacher:sheet('teacher'),...(id===37?{}:{a:sheet('a'),b:sheet('b')})}
}

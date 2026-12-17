import type { Lesson,LessonItem } from './studio-lessons'

const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
function art(name:string,scene:number){
  const tone=scene===1?'#e7a532':'#49a69a'
  const shapes:Record<string,string>={
    cat:'<path d="M17 51V13L36 29Q50 24 64 29L83 13V51Q87 83 50 85Q13 83 17 51Z" fill="'+tone+'"/><path d="M30 51h7m26 0h7M40 64q10 9 20 0M20 60L5 54m75 6 15-6M20 66L5 70m75-4 15 4"/>',
    ball:'<circle cx="50" cy="50" r="38" fill="'+tone+'"/><path d="M12 50H88M50 12V88M25 22Q58 50 25 78M75 22Q42 50 75 78"/>',
    sun:'<circle cx="50" cy="50" r="24" fill="'+(scene===1?'#ffcf54':'#ff9863')+'"/><path d="M50 5v12m0 66v12M5 50h12m66 0h12M18 18l9 9m46 46 9 9M18 82l9-9m46-46 9-9"/>'
  }
  return '<svg aria-hidden="true" viewBox="0 0 100 100"><g transform="rotate('+(scene===1?0:12)+' 50 50)" fill="none" stroke="#183652" stroke-width="3.5" stroke-linecap="round">'+shapes[name]+'</g></svg>'
}
function voice(line:string,voice:string,label:string) {
  return '<button type="button" data-say="'+esc(line)+'" data-voice="'+voice+'">'+label+'</button>'
}
function source(a:LessonItem,kind:number,teacher:boolean,scale:number){
  if(kind===7)return voice(a.passage,a.voice!,'▶ 듣기 '+a.voice)+(teacher?'<p>보호자 대본 · '+esc(a.passage)+'</p>':'')+'<small>영어 음성이 없으면 보호자가 교사용 대본을 읽어 주세요. 화자 B가 없으면 화자 비교를 생략하세요.</small>'
  if(kind===8)return '<div class="story">'+(a.scene===1?'<svg aria-hidden="true" viewBox="0 0 120 100"><path fill="#337a74" d="M6 70h108v18H6z"/><circle cx="50" cy="24" r="14" fill="#e8ad68"/><path stroke="#19334b" fill="none" stroke-width="10" stroke-linecap="round" d="M50 42V63L83 65V80M50 47L73 49"/><circle cx="55" cy="24" r="2"/></svg>':art('cat',2))+'<div>어른 차례 · '+esc(a.adult!)+' '+voice(a.adult!,'A','어른 문장 듣기')+'<p>아이 차례</p><strong>'+esc(a.passage)+'</strong> '+voice(a.passage,'A','도움 듣기')+'</div></div>'
  if(kind===10)return '<table><caption>Library visits · v'+esc(a.revision!)+'</caption><thead><tr><th>요일</th><th>방문 횟수</th><th>비교</th></tr></thead><tbody>'+a.values!.map((n,i)=>'<tr><th>'+(i?'Tuesday':'Monday')+'</th><td>'+n+'</td><td><span class="bar" style="width:'+100*n/scale+'%"></span></td></tr>').join('')+'</tbody></table>'
  return '<div class="reading" lang="en">'+esc(a.passage)+'</div>'
}
const css='*{box-sizing:border-box}body{margin:auto;max-width:780px;background:#f8f7f2;color:#19334b;font:17px/1.65 system-ui,sans-serif;padding:24px;word-break:keep-all;overflow-wrap:anywhere}header{border-bottom:5px solid #19756c}h1{font-size:clamp(1.7rem,4vw,2.4rem);line-height:1.25}section{padding:26px 0;border-bottom:1px solid #97aaa7}small,output{display:block}small{color:#47596a;margin:10px 0}h2{font:700 16px system-ui;color:#11645b}.reading,table,.story{background:white;border-left:4px solid #d2992f;padding:18px;font:21px/1.6 Georgia,serif;white-space:pre-line;margin:14px 0}fieldset{border:0;padding:0;margin:1rem 0;min-width:0}legend{font-weight:bold;margin-bottom:8px}label,button,input,textarea{font:inherit}label,button{cursor:pointer;min-height:46px;border-radius:8px;border:1px solid #849b99;padding:10px;display:flex;align-items:center;gap:8px;margin:6px 0}button{display:inline-block;background:#135d56;color:white}label:has(:checked){background:#ddf5ec;outline:2px solid #146358}input[type=text],textarea{width:100%;padding:10px;border:1px solid #8299a5;background:white}textarea{min-height:130px}aside{padding:14px;background:#e9f3ee}svg{width:100%;max-width:140px}.pictures,.story{display:flex;gap:8px}.pictures label{flex:1;flex-wrap:wrap}.story{flex-wrap:wrap}.story strong{font:700 2rem Georgia}table{width:100%}th,td{text-align:left}td:last-child{width:40%}.bar{display:block;height:16px;background:#196860;border:1px solid #183652}:focus-visible{outline:3px solid #b74b00}button:disabled{background:#6e7777}.hidden{display:none}@media print{body{background:white;font-size:11pt;padding:0}section,aside,table{break-inside:avoid}button,output,.web{display:none!important}.hidden{display:block}.later,[data-revision]{break-before:page}.reading,.story,table{font-size:13pt}.bar{border-top:10px solid #19334b}textarea{height:150px}label{min-height:28px;padding:4px}svg{max-width:85px}@page{size:A4;margin:16mm}}'
const script=`
for(const s of document.querySelectorAll('section')){
 const msg=s.querySelector('output')
 const show=text=>{msg.textContent=text}
 for(const b of s.querySelectorAll('[data-say]'))b.onclick=()=>{
  if(b.dataset.mp3){
   const audio=new Audio(b.dataset.mp3)
   try {window.studioVoice?.pause();window.studioVoice=audio;audio.play().then(()=>show('로컬 녹음 재생')).catch(()=>show('보호자 대본으로 진행하세요.'))}catch{show('보호자 대본으로 진행하세요.')}
   return
  }
  if(!window.speechSynthesis)return show('음성 기능이 없습니다. 어른에게 읽어 달라고 하세요.')
  const synth=window.speechSynthesis
  const v=synth.getVoices().filter(v=>/^en[-_]/i.test(v.lang)&&v.localService)
  const selected=v[b.dataset.voice==='B'?1:0]
  if(!selected)return show('이 기기에 해당 영어 음성이 없습니다. 어른에게 읽어 달라고 하세요.')
  synth.cancel()
  const u=new SpeechSynthesisUtterance(b.dataset.say)
  u.voice=selected;u.lang=selected.lang;u.rate=.82;u.onerror=()=>show('재생할 수 없습니다.')
  synth.speak(u);show('음성 재생 요청 · '+selected.name)
 }
 const later=s.querySelector('[data-later]')
 if(later)later.onclick=()=>{s.querySelector('.hidden').classList.remove('hidden');later.disabled=true}
 const start=s.querySelector('[data-time]')
 let timer,begin
 if(start)start.onclick=()=>{
   begin=Date.now();start.disabled=true;s.querySelector('.hidden').classList.remove('hidden')
   const limit=Number(start.dataset.time)
   const tick=()=>{let t=Math.floor((Date.now()-begin)/1000);show(limit?'남은 시간 '+(limit-t)+'초':'사용 시간 '+t+'초');if(limit&&t>=limit){clearInterval(timer);s.querySelector('fieldset').disabled=true;s.querySelector('[data-done]').disabled=true;show('시간 종료 · 당시 선택을 확인하세요.')}}
   timer=setInterval(tick,250);tick()
 }
 const finish=s.querySelector('[data-done]')
 if(start){
   const skip=document.createElement('button')
   skip.type='button';skip.textContent='건너뛰기'
   skip.onclick=()=>{
    if(!begin)return show('먼저 시작하세요.')
    clearInterval(timer);s.querySelector('fieldset').disabled=true;finish.disabled=true;skip.disabled=true
    show('건너뜀 · '+Math.floor((Date.now()-begin)/1000)+'초')
   }
   finish.after(skip)
   skip.disabled=true
   start.addEventListener('click',()=>{skip.disabled=false})
   finish.addEventListener('click',()=>{if(s.querySelector('input:checked'))skip.disabled=true})
   new MutationObserver(()=>{if(finish.disabled)skip.disabled=true}).observe(finish,{attributes:true,attributeFilter:['disabled']})
 }
 if(finish)finish.onclick=()=>{
   if(start&&!begin)return show('먼저 시작하세요.')
   const value=s.querySelector('input:checked,textarea,input[type=text]')?.value.trim()
   if(!value)return show('응답을 먼저 남겨 주세요.')
   clearInterval(timer)
   show('응답 확인 · '+(begin?Math.floor((Date.now()-begin)/1000)+'초 · ':'')+'교사용 근거와 대조하세요. 저장되지 않습니다.')
   if(start)s.querySelector('fieldset').disabled=true
   finish.disabled=!!start
   const next=s.nextElementSibling
   if(next&&next.hasAttribute('data-revision'))next.classList.remove('hidden')
 }
}`
export function page(v:Lesson,role:'student'|'teacher'){
 const teacher=role==='teacher'
 const scale=Math.max(1,...v.items.flatMap(a=>a.values??[]))
 const body=v.items.map((a,i)=>{
   const timing=v.kind===12&&!teacher
   const later=v.kind===6&&i===1&&!teacher
   const choices=a.choices.map((c,n)=>'<label><input type="radio" name="q'+i+'" value="'+(n+1)+'">'+(n+1)+' '+(v.kind===7?art(c,a.scene!):esc(c))+'</label>').join('')
   const controls=choices||(a.rubric?'<textarea aria-label="응답 또는 보호자 관찰 기록"></textarea>':'<input type="text" autocomplete="off" aria-label="영어 낱말">')
   return '<section'+(later?' class="later"':'')+(v.kind===11&&i===1&&!teacher?' class="hidden" data-revision':'')+'><h2>STEP '+(i+1)+(v.kind===6?' · '+(a.day?'7일 뒤에 열기':'오늘'):'')+'</h2>'+
     (later?'<small>교사용 진행 안내 · 첫 시도 후 7일이 지난 경우만 다음 문제를 엽니다. 날짜와 노출 여부는 자동 확인되지 않습니다.</small><button type="button" data-later>다시 보는 날에 열기</button>':'')+
     (timing?'<button type="button" data-time="'+a.seconds+'">'+(a.seconds?a.seconds+'초':'시간 제한 없이')+' 시작</button>':'')+
     '<div'+(timing||later?' class="hidden"':'')+'>'+source(a,v.kind,teacher,scale)+'<fieldset'+(v.kind===7?' class="pictures"':'')+'><legend>'+esc(a.stem)+'</legend>'+controls+'</fieldset>'+
     (teacher?'<aside><b>'+(a.rubric?'응답 예시':'정답')+' · '+esc(a.answer)+'</b><p>'+esc(a.explanation)+'</p>'+(a.rubric?'<strong>관찰 기준</strong><p>'+esc(a.rubric)+'</p>':'')+'</aside>':'<button type="button" data-done>응답 확인</button>')+'</div><output aria-live="polite"></output></section>'
 }).join('')
 return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';media-src data:;style-src \'unsafe-inline\';script-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'"><title>'+esc(v.title)+'</title><style>'+css+'</style><body><header><b>everyEN　/　'+(teacher?'교사용':'학생용')+'　/　비공개 연습 '+v.kind+'</b><h1>'+esc(v.title)+'</h1><p>'+esc(v.goal)+'</p><small>이 화면의 응답은 자동 채점·저장되지 않습니다. 인쇄본은 교사용 자료와 함께 사용하세요.</small></header>'+body+'<script>'+script+'</script></body></html>'
}

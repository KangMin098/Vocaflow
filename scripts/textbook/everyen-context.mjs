// Build a private, offline student workbook and separate correction companion.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const read = name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8').replace(/^\uFEFF/,''))
const words=read('everyen-pilot-lexemes.json'), extra=read('everyen-transfer.json')
const goals=['물건이 누구에게서 누구에게로 가는지 찾기','원래 주인과 원래 상태 구별하기','여럿 중 하나를 고르는 일과 결론 내리는 일 구별하기','행사 전의 행동과 공동 사용 구별하기','남겨 둘 돈과 쓸 돈 구별하기','출발지와 도착지 구별하기','규칙을 따르는 일과 변화를 알아차리는 일 구별하기','두 대상을 견주는 일과 이해를 돕는 일 구별하기','초대하는 사람과 응하는 사람 구별하기','제안을 거절하는 일과 상태를 더 좋게 만드는 일 구별하기']
const titles=['우산이 가는 방향','제자리로, 다시 움직이게','선택의 순간','함께 쓰는 하루','용돈의 행방','역으로 가는 길','눈에 들어온 신호','어떻게 알려 줄까','초대장이 오면','더 나은 선택']
const options=[
['빌려주다','돌려주다','소유자가 내 쪽이면 빌려주는 쪽이고, 사용을 마치고 보내는 행동은 나중에 옵니다.'],
['빌리다','기증하다','이미 두 개를 가지고 있고 반환을 요구하니, 받아 쓰거나 아예 주는 상황이 아닙니다.'],
['대출하다','연장하다','반납 기한이 오늘입니다. 처음 빌리거나 기간을 늘리는 일과 구별하세요.'],
['분해하다','교체하다','다시 굴러가게 하는 것이 목적입니다. 부품을 나누거나 다른 차로 바꾼다는 말은 없습니다.'],
['추천하다','비교하다','점심에 먹을 한 가지를 정해야 합니다. 남에게 권하거나 차이를 찾는 데서 끝나지 않습니다.'],
['의논하다','미루다','논의는 이미 끝났습니다. 지금 결론이 필요하니 다시 토의하거나 연기할 단계가 아닙니다.'],
['주문하다','대접하다','손님이 오기 전에 하는 일입니다. 음식을 시킨다는 단서도, 이미 차려 드리는 상황도 없습니다.'],
['교환하다','소유하다','사전이 한 권뿐이니 두 물건을 맞바꿀 수 없습니다. 소유권보다 번갈아 쓰는 행동에 주목하세요.'],
['돈을 빌리다','돈을 쓰다','자기 용돈의 일부를 남깁니다. 남의 돈을 받거나 지금 소비하는 상황과 반대입니다.'],
['돈을 모으다','돈을 벌다','간식값으로 나가는 3달러가 대상입니다. 남겨 둔 돈이나 새로 생긴 수입이 아닙니다.'],
['출발하다','지나치다','아직 도로 위에 있고 학교가 목적지입니다. 학교에서 출발하거나 학교를 그냥 통과하지 않습니다.'],
['돌아오다','도착하다','집은 출발점입니다. 집으로 돌아오거나 집에 도착하는 시각을 말하지 않습니다.'],
['점검하다','정하다','수영장 규칙은 이미 있습니다. 규칙을 세우거나 검사하기보다 행동으로 지켜야 합니다.'],
['지우다','감추다','거울을 보고 처음 알게 됩니다. 얼룩을 없애거나 숨기는 행동은 나오지 않습니다.'],
['측정하다','연결하다','두 줄의 상대적인 길이가 필요합니다. 수치로 재거나 이어 붙이라는 지시가 아닙니다.'],
['암기하다','지키다','상대가 규칙을 이해하도록 돕는 일입니다. 스스로 외우거나 준수하는 일과 다릅니다.'],
['방문하다','참석하다','친구들이 내 집에 오기를 바랍니다. 내가 찾아가거나 손님으로 가는 입장이 아닙니다.'],
['초대하다','거절하다','먼저 제안한 쪽은 미나입니다. 함께하고 싶으니 거절하지도 않습니다.'],
['동의하다','망설이다','부정행위라 하지 않겠다고 정했습니다. 찬성하거나 아직 결정을 못 한 상태가 아닙니다.'],
['검사하다','유지하다','오류를 확인하는 일은 수단입니다. 목표는 지금 상태에 머무르지 않고 더 잘하는 것입니다.']]
const probes=[
['텐트는 원래 우리 것이다.','이웃 소유의 텐트를 잠시 쓴다.'],
['선생님이 학생에게 카메라를 내준다.','학생이 선생님에게 카메라를 내준다.'],
['유나는 공연 뒤에 목도리를 빌린다.','목도리가 원래 주인에게 돌아간다.'],
['시계를 다시 작동시키는 일이다.','시계가 멈추기 전의 정기 점검이다.'],
['그림 다섯 장을 모두 붙인다.','다섯 장 중 한 장만 뽑는다.'],
['일정을 확인한 다음 결론을 낸다.','모임 날짜는 이미 확정됐다.'],
['발표에 앞서 자료를 갖춘다.','발표를 끝내고 자료를 정리한다.'],
['둘이 꼭 동시에 앉아야 한다.','시간이 달라도 같은 책상을 쓴다.'],
['나무를 살 때까지 수익을 모은다.','수익을 받자마자 전부 쓴다.'],
['상금을 물감값으로 지출한다.','물감을 팔아 상금을 모은다.'],
['박물관을 떠나는 때다.','박물관에 닿는 때다.'],
['카페를 나와 역으로 향한다.','역에서 카페로 들어간다.'],
['새 설명서를 직접 만든다.','설명서에 나온 순서를 따른다.'],
['어제 없던 표지판을 알아보는 일이다.','어제 있던 표지판을 떼는 일이다.'],
['두 가방의 가격 차이를 살핀다.','두 가방의 크기만 잰다.'],
['정수기를 직접 고친다.','정수 원리를 이해하도록 돕는다.'],
['부모님이 밴드를 공연에 부른다.','밴드가 부모님을 공연에 부른다.'],
['팀 합류 제안을 받아들인다.','팀 합류 제안을 보류한다.'],
['할인 제안을 받아들인다.','싸더라도 사지 않기로 한다.'],
['더 잘 읽히도록 포스터를 바꾼다.','글자와 그림을 그대로 둔다.']]
const correct=[1,0,1,0,1,0,0,1,0,0,1,0,1,0,0,1,1,0,1,0]
const pos=[1,2,0,2,1,0,0,2,1,1,0,2,1,0,2,2,0,1,2,0]
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const recallHints=["give it back이 단서입니다. 지나에게서 자를 받아 수학 시간 뒤에 돌려줄 사람이 나입니다.", "your scissors의 소유자는 상대입니다. me는 그 가위를 잠시 쓸 사람입니다.", "my notebook은 말하는 사람의 공책입니다. 숙제를 옮겨 적은 뒤 주인에게 다시 줍니다.", "broken chair를 다시 안전하게 쓸 수 있게 만드는 행동입니다.", "one sticker와 from this box가 여러 후보 중 하나만 받는다는 단서입니다.", "whether와 or가 두 경로를 잇습니다. 출발 전에 어느 쪽으로 갈지 결론 내립니다.", "tonight와 in the morning을 비교하세요. 내일 빨리 나가려면 오늘 가방을 챙깁니다. pack도 자연스럽지만 이 책의 목표어는 prepare입니다.", "same practice room은 한 곳입니다. 두 팀이 different times에 번갈아 이용합니다.", "every month마다 조금씩 남겨 next year에 자전거를 사려는 계획입니다.", "on games는 돈이 나가는 곳입니다. 점심값을 남겨야 하니 전부 쓰지 말라고 합니다.", "at the station은 만날 장소입니다. 역에 닿는 순간에 전화해 달라는 말입니다.", "school에서 나와 버스를 타야 합니다. 스포츠 센터는 목적지입니다.", "fire drill 동안 instructions대로 행동해야 합니다. 단순히 듣는 것과 다릅니다.", "until a coin fell out 전에는 몰랐습니다. 동전이 떨어지며 작은 구멍을 발견합니다.", "two maps를 나란히 보고 어느 쪽에 길이 더 많은지 따집니다.", "why에 답해 동생이 understand할 수 있게 이유를 전하는 상황입니다.", "neighbors는 행사에 와 주기를 바라는 사람입니다. to 뒤에는 행사가 나옵니다.", "come to your house라는 약속을 보면 초대에 응했다는 걸 알 수 있습니다.", "이미 잡힌 appointment와 시간이 겹쳐 초대에 응하지 못합니다. decline도 자연스럽지만 이 책에서 배운 목표어는 refuse입니다.", "by practicing은 방법이고 balance는 지금보다 좋아지기를 바라는 능력입니다."]
const groups=[]
assert.equal(new Set(extra.map(t=>t.word)).size,20)
assert.equal(words.length,20)
for(let u=0;u<10;u++){
 const tasks=[]
 for(let k=0;k<2;k++){
 const i=u*2+k,w=words[i],o=options[i],choices=o.slice(0,2)
 choices.splice(pos[i],0,({follow:'따르다',accept:'수락하다'})[w.word]||w.ko)
 tasks.push({q:w.context1,label:w.word+'의 뜻은?',choices,key:pos[i],why:w.why1,fix:o[2]})
 }
 for(let i=u*2;i<u*2+2;i++){
 const w=words[i],t=extra.find(x=>x.word===w.word)
 tasks.push({q:w.context2,label:'상황을 고르고 근거가 되는 표현을 단서 칸에 적으세요.',choices:probes[i],key:correct[i],why:w.why2,fix:t.contrast})
 }
 groups.push({title:titles[u],goal:goals[u],tasks})
}
for(let b=0;b<2;b++){
 const indices=[0,7,4,1,8,3,6,9,2,5].map(i=>i+b*10)
 for(let k=0;k<2;k++){
 const tasks=indices.slice(5*k,5*k+5).map(i=>{
 const w=words[i]
 assert.equal(w.recall.split(w.word).length,2)
 return {q:w.recall.replace(w.word,'________'),label:w.clue.split('.')[0]+' · 이 책에서 배운 동사 원형',choices:[],key:w.word,why:recallHints[i],fix:w.recall}
 })
 groups.push({title:'가리고 쓰기 '+(2*b+k+1),goal:'앞 장을 덮고 뜻과 문장에 맞는 동사를 써 보세요.',tasks})
 }
}
for(let k=0;k<4;k++){
 const tasks=[0,1,2,3,4].map(j=>{
 const t=extra.find(x=>x.word===words[((k*5+j)*7+3)%20].word)
 assert.equal(t.reasons.length,3);assert.equal(t.choices.length,3);assert.ok(t.answer>=0&&t.answer<3)
 return {q:t.prompt,label:'빈칸에 가장 알맞은 표현은?',choices:t.choices,key:t.answer,why:t.reasons[t.answer],fix:t.reasons.map((r,i)=>i===t.answer?'':'①②③'[i]+' '+r).join(' ')}
 })
 groups.push({title:'처음 보는 장면 '+(k+1),goal:'다른 단원의 동사를 섞었습니다. 뜻풀이 없이 문맥으로 판단하세요.',tasks})
}

const sequence=[0,1,2,3,4,10,11,5,6,7,8,9,12,13,14,15,16,17]
const num=i=>String(i+1).padStart(2,'0')
const style=`
*{box-sizing:border-box}body{margin:0;background:#e7ecea;color:#162d37;font:16px/1.55 "Malgun Gothic",sans-serif;word-break:keep-all}main{max-width:830px;margin:auto}section{background:#fff;padding:5%;margin:18px 0;position:relative}
header,footer,nav{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}header,footer{font:bold 13px Arial,sans-serif;letter-spacing:1px;color:#156455}header{border-bottom:2px solid;padding-bottom:12px}footer{padding-top:18px}h1{font-size:clamp(29px,5vw,47px);letter-spacing:-2px;line-height:1.22;margin:24px 0 12px}h2{font-size:24px;margin:18px 0 8px}h3{margin:14px 0 6px}a{color:inherit;text-underline-offset:4px}p{margin:6px 0}article{border-top:1px solid #b2c3c0;padding:14px 0;margin-top:10px;break-inside:avoid}strong{color:#056458}b{color:#9f4019}em{font:600 19px/1.42 Georgia,serif;display:block;margin:6px 0;word-break:normal}aside{background:#e5f3eb;padding:17px;margin:18px 0;border-left:5px solid #167365}label{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:4px 10px;margin:2px 4px 2px 0;border:1px solid #a6bab7;border-radius:6px}label:has(:checked){background:#d9f0dc;border-color:#15594c}input[type=text]{font:inherit;padding:6px;border:0;border-bottom:1px solid;width:min(100%,260px)}input{accent-color:#156455}small{font-size:14px;color:#435860}nav{position:sticky;top:0;z-index:2;background:#143c40;color:white;padding:12px}button{background:#ffdc92;border:0;border-radius:4px;font:inherit;padding:9px;cursor:pointer}section{scroll-margin-top:110px}.toc a{display:flex;gap:12px;padding:6px 0;border-bottom:1px solid #c4d3cf;text-decoration:none}.toc a:hover{text-decoration:underline}.hero{background:#143c40;color:white;padding:7%;margin:24px 0}.hero span{color:#ffda91;letter-spacing:2px;font:bold 14px Arial}.hero h1{font-size:clamp(38px,8vw,72px)}.muted{color:#526765;font-size:14px}.retry{font-size:14px;border:none}article:has(.retry input:checked){border-left:4px solid #aa4411;padding-left:12px}
@page{size:A4;margin:13mm 15mm}
@media print{body{background:white;font-size:10.5pt;print-color-adjust:exact}nav,button{display:none}main{max-width:none}section{margin:0;padding:0;break-after:page;min-height:268mm}section:last-child{break-after:auto}footer{position:absolute;bottom:0;width:100%}article{padding:2mm 0;margin:2mm 0 0}label{min-height:0;padding:1mm 2mm;border:0}input[type=radio]{display:none}em{font-size:13pt}h1{font-size:25pt;margin:5mm 0 2mm}.hero h1{font-size:42pt}small,.muted,.retry{font-size:9pt}.toc a{padding:1.25mm 0}input[type=text]{padding:0}aside{margin:3mm 0;padding:3mm}}
`
const script=`
const fields=[...document.querySelectorAll('input')],store='everyen.context.v2.'+document.body.dataset.version
let saved={}
try{saved=JSON.parse(localStorage.getItem(store)||'{}')}catch{}
function update(){
 const list=fields.filter(f=>f.type==='checkbox'&&f.checked)
 document.querySelector('output').textContent='다시 풀기 '+list.length+'개'
 document.querySelector('button').disabled=!list.length
}
for(const f of fields){
 if(f.type==='text')f.value=saved[f.name]||''
 else f.checked=saved[f.name]===f.value
 f.oninput=()=>{saved[f.name]=f.type==='text'?f.value:f.checked?f.value:'';try{localStorage.setItem(store,JSON.stringify(saved))}catch{document.querySelector('#warn').textContent='저장 불가 · 종이에 기록하세요'}update()}
}
document.querySelector('button').onclick=()=>{
 const list=fields.filter(f=>f.type==='checkbox'&&f.checked)
 const next=list.find(f=>f.closest('article').getBoundingClientRect().top>140)||list[0]
 if(next){const a=next.closest('article');a.scrollIntoView({block:'center'});a.querySelector('input').focus({preventScroll:true})}
}
update()
`
function build(teacher){
 const role=teacher?'교사용 해설 · 자가 교정':'학생용 워크북'
 let page=0
 const sheet=(id,body)=>`<section id="${id}"><header><a href="#contents">everyEN　 /　 VERBS　 01</a><span>${role}</span></header>${body}<footer><a href="#contents">목차로</a><span>CONTEXT LAB　 /　 ${num(page++)}</span></footer></section>`
 const cover=sheet('start',`<div class="hero"><span>EVERYDAY ENGLISH 　 01 / 20 VERBS</span><h1>동사가 바뀌면<br>장면이 바뀐다</h1>중등 기초 영어　·　${role}</div>
 <h2>같은 우산, 다른 동사</h2><em>Jin brings two umbrellas. I have none.</em>
 <aside><strong>Jin　 ── 우산 ──▶　 Me</strong><p>Jin can <b>lend</b> me one.　진이 내게 빌려준다.</p><p>I can <b>borrow</b> one from Jin.　내가 진에게 빌린다.</p></aside>
 주어를 동그라미로 표시하고 물건이 가는 쪽에 화살표를 그려 보세요. 같은 사건도 누구를 주어로 세우느냐에 따라 동사가 달라집니다.
 <h3>이 책을 고르는 기준</h3><p>짧은 영어 문장은 읽지만 비슷한 동사를 자주 헷갈리는 학생을 위한 보충편입니다. 10단원에서 20개 동사를 읽고, 앞장을 덮고 써 본 뒤 낯선 장면에서 다시 고릅니다.</p>
 <p class="muted">비공개 시범판 05 · 독창 예문 · 음원 및 성적 기록 없음. 폭넓은 내신 단어 목록이나 발음 훈련이 목적이면 별도의 종합 어휘서가 필요합니다.</p>`)
 const toc=sheet('contents',`<h2>한 번에 한 장면씩</h2><p>1~5단원 뒤 첫 인출, 6~10단원 뒤 두 번째 인출을 합니다. 앞에서 본 순서가 힌트가 되지 않게 단어를 섞었습니다.</p><div class="toc">${sequence.map((g,i)=>`<a href="#p${i}"><strong>${num(i+2)}</strong> ${g<10?num(g)+'단원　':''}${groups[g].title}</a>`).join('')}</div>
 <aside><strong>혼자 공부할 때</strong>　한 장을 푼 뒤 같은 쪽 해설과 대조하세요. 마지막 네 장은 전부 푼 뒤 해설을 엽니다. 틀렸거나 찍은 문제에 ‘다시’를 표시하고 다음 날 답을 가린 채 이유까지 말해 보세요. 정답과 이유가 모두 맞으면 표시를 해제합니다.</aside>
 <small>비교 자료는 동봉한 market-evidence.md에서 확인하세요. 수업에서는 짝이 근거를 먼저 말한 뒤 서로의 해석을 확인하세요. 계획 시간은 한 장 4~5문제 × 약 2분입니다. 실제 소요 시간은 측정하지 않았습니다. 브라우저 저장은 같은 기기·파일에서만 지원되며 공유 기기에서는 인쇄본을 권합니다.</small>`)
 const pages=sequence.map((g,i)=>{const group=groups[g]
 return sheet('p'+i,`<h1>${g<10?num(g)+'　':''}${group.title}</h1><strong>${group.goal}</strong>
 <p class="muted">${teacher?'정답과 함께 근거를 설명할 수 있는지 확인하세요.':g<10?'영어에서 단서를 찾으세요. ① 첫 두 문항은 뜻을 고릅니다. ② 다음 두 문항은 단서로 상황을 판단합니다.':g<14?'목록에서 배운 원형을 기준으로 해설과 대조하세요. 다른 자연스러운 표현도 있을 수 있습니다.':'전 단원을 마친 다음 날 풀어 보세요. 단서와 맞지 않는 보기도 하나씩 지워 보세요.'}</p>
 ${group.tasks.map((t,j)=>{
 const id=num(i+2)+'-'+(j+1),ans=t.choices.length?'①②③'[t.key]+' '+t.choices[t.key]:t.key
 assert.ok(ans)
 return teacher?`<article><strong>${id}　${esc(ans)}</strong><p>${esc(t.why)}</p><small>${esc(t.fix)}</small></article>`:
 `<article><strong>${id}　${esc(t.label)}</strong><em lang="en">${esc(t.q)}</em>${t.choices.map((c,n)=>`<label><input type="radio" name="a${id}" value="${n}">${'①②③'[n]} ${esc(c)}</label>`).join('')}<div><label class="retry"><input type="checkbox" name="r${id}">다시</label><small>${t.choices.length?'단서':'나의 답'}　<input type="text" name="t${id}" aria-label="${id} ${t.choices.length?'단서':'나의 답'}" maxlength="60"></small></div></article>`
 }).join('')}`)}).join('')
 return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>동사가 바뀌면 장면이 바뀐다 · ${role}</title><style>${style}</style><body data-version="rev5"><main>${teacher?'':'<nav><a href="#contents">목차</a><output></output><span id="warn"></span><button>다음 표시로 ↓</button></nav>'}${cover+toc+pages}</main>${teacher?'':'<script>'+script+'</script>'}</body></html>`
}
const out=process.argv[2]
assert.ok(out,'provide a new output directory')
mkdirSync(out)
for(const role of ['student','teacher']) writeFileSync(join(out,role+'.html'),build(role==='teacher'),{flag:'wx'})

// docs/csat-learner/method/m2/roots-b.mjs — M2 뿌리조 B: 손 동작(must_do+evidence) 우선 묶음
import fs from 'fs';
const d=JSON.parse(fs.readFileSync('apps/web/src/lib/csat/method/item-design.json','utf8'));
const EX=new Set(['2023','M2409','2018']);
const items=Object.entries(d.items).filter(([k])=>!EX.has(k.split('#')[0]));
const has=(v,arr)=>v.must_do.some(m=>arr.includes(m));
const ROOTS=[
 {id:'B1',statement:'정답은 지문의 한 중심 문장(주장·용건·반복어·인과 결과·감정 단서)을 다른 말로 옮긴 것이므로, 그 문장을 먼저 짚고 선지를 그 문장과 맞댄다(오답은 지문 낱말을 빌린 지문 밖 진술).',
  rule:'answer_make.how ∈ {바꿔 말하기, 비유 풀기, 비유로 압축, 감정어로 옮김} 이고 must_do 에 {주장 문장을 찾는다, 되풀이되는 말로 중심 화제를 세운다, 빈칸 문장을 다시 말하는 문장을 찾는다, 편지의 용건 문장을 사정과 가른다, 앞·뒤 감정 단서를 나눠 찾는다, 요약문 칸마다 지문 근거 구절을 찾는다, 밑줄 비유의 겉뜻과 속뜻을 가른다} 중 하나',
  test:v=>['바꿔 말하기','비유 풀기','비유로 압축','감정어로 옮김'].includes(v.answer_make.how)&&has(v,['주장 문장을 찾는다','되풀이되는 말로 중심 화제를 세운다','빈칸 문장을 다시 말하는 문장을 찾는다','편지의 용건 문장을 사정과 가른다','앞·뒤 감정 단서를 나눠 찾는다','요약문 칸마다 지문 근거 구절을 찾는다','밑줄 비유의 겉뜻과 속뜻을 가른다'])},
 {id:'B2',statement:'문장 사이의 고리(지시어·연결어·대조 표지·화제 이어짐)를 손으로 이어 보면 자리가 정해지므로, 표지가 받을 말을 찾아 앞뒤를 맞춘다(오답은 표지 겉모양만 맞춘 배치 어긋남).',
  rule:'answer_make.how ∈ {고리 맞추기, 화제 이탈 삽입, 지시 갈아 끼움} 이고 must_do 에 {주어진 문장의 표지가 받을 말을 찾는다, 글의 끊긴 고리를 찾는다, 단락 첫머리 표지로 앞 단락을 정한다, 앞뒤 문장과 화제가 이어지는지 확인한다, 빈칸 앞뒤 연결 관계를 정한다, 대명사마다 가리키는 인물을 정한다, 사건의 시간 차례를 맞춘다} 중 하나',
  test:v=>['고리 맞추기','화제 이탈 삽입','지시 갈아 끼움'].includes(v.answer_make.how)&&has(v,['주어진 문장의 표지가 받을 말을 찾는다','글의 끊긴 고리를 찾는다','단락 첫머리 표지로 앞 단락을 정한다','앞뒤 문장과 화제가 이어지는지 확인한다','빈칸 앞뒤 연결 관계를 정한다','대명사마다 가리키는 인물을 정한다','사건의 시간 차례를 맞춘다'])},
 {id:'B3',statement:'선지 하나가 지문의 한 줄(항목·수치·사실)에 대응하므로, 선지마다 해당 줄을 찾아 한 성분씩 대조한다(오답은 참 진술 넷이거나 한 성분만 비튼 것).',
  rule:'must_do 에 {선지를 지문 해당 줄과 하나씩 맞댄다, 수치를 읽어 차이·순위를 계산한다} 가 있고 answer_make.how ∈ {한 성분 비틀기, 수치 계산, 그대로 옮김}',
  test:v=>has(v,['선지를 지문 해당 줄과 하나씩 맞댄다','수치를 읽어 차이·순위를 계산한다'])&&['한 성분 비틀기','수치 계산','그대로 옮김'].includes(v.answer_make.how)},
 {id:'B4',statement:'정답 자리의 말은 글의 흐름이 요구하는 방향(긍정/부정·증감·찬반)으로 정해지므로, 먼저 그 자리의 방향을 정하고 방향이 뒤집힌 선지를 지운다(오답의 주된 꼴은 방향 바꿈).',
  rule:'must_do 에 {빈칸의 긍정·부정 방향을 정한다, 밑줄 낱말을 문맥 방향과 맞댄다} 가 있거나, answer_make.how = 반대말 넣기',
  test:v=>has(v,['빈칸의 긍정·부정 방향을 정한다','밑줄 낱말을 문맥 방향과 맞댄다'])||v.answer_make.how==='반대말 넣기'},
 {id:'B5',statement:'정답 선지가 글의 범위보다 넓거나 좁으면 틀리므로, 중심 문장과 선지의 범위·정도를 잰다(오답은 부분을 전체로·범위 바꿈·지문 밖 일반론).',
  rule:'must_do 에 「선지의 범위·정도가 글과 같은지 잰다」가 있다',
  test:v=>has(v,['선지의 범위·정도가 글과 같은지 잰다'])},
];
const typeAll={};for(const[,v]of items)typeAll[v.type_id]=(typeAll[v.type_id]||0)+1;
const item_roots={};const out=[];
for(const r of ROOTS){const types={};const lch={};let n=0;
 for(const[k,v]of items){if(r.test(v)){n++;types[v.type_id]=(types[v.type_id]||0)+1;(item_roots[k]??=[]).push(r.id);for(const l of Object.values(v.lures||{}))lch[l.change]=(lch[l.change]||0)+1}}
 // counter: 범위 유형 = 그 뿌리 문항이 해당 유형의 50% 이상인 유형
 const scope=Object.keys(types).filter(t=>types[t]/typeAll[t]>=0.5);
 const forms={};let cn=0;
 for(const[k,v]of items){if(scope.includes(v.type_id)&&!r.test(v)){cn++;const f=`${v.type_id}: how=${v.answer_make.how}, must_do=${v.must_do.join('+')}`;forms[f]=(forms[f]||0)+1}}
 r._lch=lch;r._scope=scope;
 out.push({id:r.id,statement:r.statement,rule:r.rule,types,n,scope_types:scope,lure_change:lch,counter:{n:cn,forms:Object.entries(forms).sort((a,b)=>b[1]-a[1]).map(([f,c])=>`${f} (${c})`)},type_condition:{}});}
const uncovered=items.map(([k])=>k).filter(k=>!item_roots[k]);
const res={roots:out,item_roots,uncovered,coverage_pct:+(100*(items.length-uncovered.length)/items.length).toFixed(1)};
// 2차 반례(오답·근거 정합): 뿌리 동작은 맞지만 오답/근거 꼴이 진술과 어긋나는 문항
const LURE={B1:v=>Object.values(v.lures||{}).some(l=>l.change==='지문 밖 진술'),
 B2:v=>['지시어','연결어','대조·전환','되풀이'].includes(v.evidence.signal),
 B3:v=>Object.values(v.lures||{}).filter(l=>l.change==='바뀜 없음(참)').length>=3,
 B4:v=>Object.values(v.lures||{}).some(l=>l.change==='방향'),
 B5:v=>Object.values(v.lures||{}).some(l=>['부분을 전체로','범위·정도','지문 밖 진술'].includes(l.change))};
const LDESC={B1:'오답 중 「지문 밖 진술」이 하나도 없음',B2:'근거 표지(signal)가 지시어·연결어·대조·전환·되풀이가 아님',B3:'참 진술 오답이 3개 미만',B4:'방향 바꾼 오답이 하나도 없음',B5:'범위형 오답(부분을 전체로·범위·정도·지문 밖 진술)이 없음'};
for(const r of out){const t=ROOTS.find(x=>x.id===r.id);const ex={};let n=0;for(const[k,v]of items){if(t.test(v)&&!LURE[r.id](v)){n++;const sig=r.id==='B2'?v.evidence.signal:Object.values(v.lures||{}).map(l=>l.change).join('/');const key=v.type_id+': '+sig;ex[key]=(ex[key]||0)+1}}
 r.counter.n+=n;r.counter.forms.push(...Object.entries(ex).sort((a,b)=>b[1]-a[1]).map(([k,c])=>'[2차 '+LDESC[r.id]+'] '+k+' ('+c+')'));r.counter.note='1차=범위 유형인데 규칙 불충족, 2차=규칙은 충족하나 '+LDESC[r.id];r.counter.second=n;}
const prev=fs.existsSync('docs/csat-learner/method/m2/type-cond-b.json')?JSON.parse(fs.readFileSync('docs/csat-learner/method/m2/type-cond-b.json','utf8')):{};
for(const r of out)r.type_condition=prev[r.id]||{};
fs.writeFileSync('docs/csat-learner/method/m2/roots-b.json',JSON.stringify(res,null,1));
for(const r of out)console.log(r.id,r.n,JSON.stringify(r.types),'scope',r.scope_types.join(','),'counter',r.counter.n,r.counter.forms.slice(0,6),'lure',JSON.stringify(r.lure_change));
console.log('cov',res.coverage_pct,'unc',uncovered.length);
const ut={};for(const k of uncovered){const v=d.items[k];const f=`${v.type_id}|${v.answer_make.how}|${v.must_do.join('+')}`;ut[f]=(ut[f]||0)+1}console.log(ut);

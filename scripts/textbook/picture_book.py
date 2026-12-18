"""Offline private study and A4 print view for picture-draft.py."""
from base64 import b64encode
from hashlib import sha256
from html import escape
import re
import json
from string import ascii_lowercase
from unicodedata import normalize


def coverage(snapshot):
    """Count only the cards that actually enter the private export."""
    rows = snapshot['rows']
    words = [normalize('NFKC', ' '.join(r['word'].split())).casefold()
             for r in rows if r['status'] == 'pass']
    initials = {word[0] for word in words if word}
    return dict(total=len(rows), reviewed=len(words), headwords=len(set(words) - {''}),
                topics=len({r['topic'] for r in rows if r['status'] == 'pass'}),
                alphabet=''.join(c for c in ascii_lowercase if c in initials))


def require_complete(snapshot):
    if coverage(snapshot) != dict(total=1000, reviewed=1000, headwords=1000,
                                  topics=100, alphabet=ascii_lowercase):
        raise ValueError('Incomplete dictionary, duplicate headwords or missing initial')


def pronunciation(folder, word, inventory):
    key = sha256(word.encode()).hexdigest()
    raw = (folder / ('full-' + key + '.mp3')).read_bytes()
    if (not 1024 <= len(raw) <= 150000 or not raw.startswith((b'ID3', b'\xff\xfb', b'\xff\xf3'))
            or sha256(raw).hexdigest() != inventory[key]):
        raise ValueError('Invalid or changed speech sample')
    return b64encode(raw).decode('ascii')


def render(snapshot, assets, version, speech=None):
    if (snapshot['publication'] is not False or snapshot['rights'] != 'pending'
            or not re.fullmatch('[0-9a-f]{64}', version)):
        raise ValueError("Expected private draft")
    inventory = json.loads((speech / 'digests.json').read_bytes()) if speech else {}
    note = ' · 합성 발음 청취 검수 전' if speech else ''
    groups = {}
    for index, row in enumerate(snapshot['rows']):
        if row['status'] != 'pass':
            continue
        topic, sequence = divmod(index, 10)
        digest = row['image']
        if not re.fullmatch('[0-9a-f]{64}', digest) or not row['visionReceipt'] or not row['textReceipt']:
            raise ValueError("Missing review or PNG digest")
        image = (assets / (digest + '.png')).read_bytes()
        if sha256(image).hexdigest() != digest:
            raise ValueError("Changed image")
        word, meaning = row['word'], row['meaning']
        title, cards = groups.setdefault(topic+1, (row['topic'], {}))
        if title != row['topic']:
            raise ValueError("Topic mismatch")
        encoded = b64encode(image).decode("ascii")
        audio = ''
        if speech:
            clip = pronunciation(speech, word, inventory)
            audio = f'<button class="listen" aria-label="{escape(word)} 발음 듣기" data-clip="{clip}">▷ 발음 듣기</button>'
        cards[sequence] = f"""<div class="tile"><button class="card" aria-pressed="false">
        <img src="data:image/png;base64,{encoded}" alt="">
        <span lang="en">{escape(word)}</span><b>{escape(meaning)}</b>
        <small>뜻 보기 ↻</small></button>{audio}</div>"""
    if not groups:
        raise ValueError("No reviewed pictures")
    links, pages = [], []
    for topic, (label, cards) in sorted(groups.items()):
        name = escape(label)
        links.append(f'<button class="topic">{name} <em>{len(cards)}</em></button>')
        pages.append(f"""<section><div class="title"><div><small>TOPIC {topic:02d}</small>
        <h2>{name}</h2></div><button class="action start">카드 연습 시작 →</button></div>
        <div class="grid">{''.join(cards[k] for k in sorted(cards))}</div>
        <footer>everyEN 그림사전 · 내부용 시안 · 권리 확인 전 · 외부 배포 금지</footer></section>""")
    return HEAD + f"""<header><strong>every<span>EN</span></strong><h1>그림사전</h1>
    <div>{len(groups)}개 주제 · {sum(len(cards) for _, cards in groups.values())}개 낱말</div>
    <button id="print">전체 인쇄</button></header>
    <aside data-version="{version}">내부용 시안 · 권리 확인 전 · 외부 배포 금지{note}</aside>
    <main id="book"><div class="tools">
    <input id="find" type="search" placeholder="영어 · 우리말 · 주제 검색" aria-label="낱말과 주제 검색">
    <button id="mixed" disabled>오답 모아 연습 0</button></div>
    <details id="alpha"><summary>알파벳으로 찾기</summary><div id="letters"></div></details>
    <div id="soundStatus" role="status"></div>
    <div id="matches" aria-live="polite" hidden></div><nav aria-label="주제 선택">{''.join(links)}</nav>
    <div class="hints"><span>카드를 눌러 우리말 뜻을 확인하세요.</span>
    <button id="reveal" aria-pressed="false">뜻 모두 보기</button></div>
    {''.join(pages)}</main>""" + STUDY


HEAD = """<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>everyEN 그림사전 · 내부용 시안</title>
<style>
*{box-sizing:border-box}body{--ink:#173454;--green:#006b62;background:#f4f7fb;color:var(--ink);font:16px/1.45 system-ui,sans-serif;margin:auto;padding:0 22px 40px;max-width:1180px;word-break:keep-all}
button{color:inherit;background:white;border:1px solid #ccdae6;border-radius:14px;cursor:pointer;font:inherit;font-weight:650;min-height:44px;padding:8px 15px;touch-action:manipulation}
button:hover{border-color:var(--green)}button:focus-visible{outline:3px solid #cc5900;outline-offset:2px}
header,nav,.title,.hints,.controls,.bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header{padding:20px 0 10px}strong{font:900 29px Arial;letter-spacing:-1.5px}strong span,small{color:var(--green)}
h1{font-size:20px;margin:0}header div{margin-right:auto;font-size:14px;color:#4a627e}
aside{color:#824520;background:#fff0d4;border-radius:9px;font-size:14px;padding:8px 13px}
nav{margin:22px 0 12px;gap:8px}.topic{border-radius:24px;font-size:15px}
em{font:13px system-ui;opacity:.85;margin-left:4px}.action,.topic[aria-current=true]{background:var(--green);border-color:var(--green);color:white}
.action:hover{background:#01544f}.title,.hints,.bar{justify-content:space-between}.title{margin:17px 0}
.hints,#reveal{font-size:14px;color:#465e7b}#reveal{background:transparent;border:none;text-decoration:underline;text-underline-offset:4px}
h2{margin:0;font-size:clamp(24px,3vw,32px);letter-spacing:-1px}small{font-size:14px;font-weight:700}
.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}
.card{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0;padding:12px 5px 15px;box-shadow:0 4px 9px #20446809;border-radius:20px;overflow-wrap:anywhere}
.card img{width:85%;max-width:164px;aspect-ratio:1;object-fit:contain}
.card span{font:bold clamp(18px,2vw,24px)/1.25 Arial,sans-serif}.card b,.card[aria-pressed=true] small,footer,[hidden]{display:none!important}
.card[aria-pressed=true] b{display:block!important;color:var(--green)}.card[aria-pressed=true]{border-color:#16877c}
#study{max-width:560px;margin:16px auto;text-align:center}#study h2{font-size:20px}
progress{accent-color:var(--green);height:10px;width:100%;margin:12px 0}
#flip{width:100%;padding:18px;gap:10px;min-height:290px;justify-content:center}
#flip img{max-width:min(280px,37vh)}#flip span{font-size:32px}#flip b{font-size:20px}
#flip[aria-pressed=false] span{display:none}.controls{margin-top:18px;justify-content:center}
.controls button{flex:1;min-height:54px}#again{background:#ffe4c5;color:#773708;border-color:#efb674}
#help{font-size:14px;color:#485e71}#result{padding:40px 18px;background:white;border-radius:22px}#result p{font-size:21px;font-weight:700}
@media(prefers-reduced-motion:no-preference){.turn{animation:turn .25s ease-out}@keyframes turn{from{transform:perspective(800px) rotateY(55deg)}}}
@media(max-width:850px){.grid{grid-template-columns:repeat(3,1fr)}}
@media(max-width:580px){body{padding:0 12px 24px}.grid{grid-template-columns:repeat(2,1fr);gap:9px}header div{order:4;width:100%}header button{margin-left:auto}header{padding-top:12px;gap:6px}nav{gap:6px}.topic{padding:6px 10px;font-size:14px}em{display:none}.hints{gap:3px}#reveal{padding:4px 0}.action{padding:8px 11px}.title{gap:6px}aside{font-size:13px}}
.tile{display:flex;flex-direction:column;min-width:0;gap:4px}.tile .card{flex:1;width:100%}
.listen{color:var(--green);font-size:14px}
#letters button{margin:3px;padding:6px 10px}
#letters [aria-pressed=true]{background:var(--green);color:white}
summary{cursor:pointer;min-height:44px;padding:9px 0;font-weight:bold}
.tools{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}
#find{min-width:0;flex:1 1 210px;border:1px solid #8193a8;border-radius:12px;padding:10px;font:inherit;color:inherit}
#mixed:disabled{color:#667789;background:#edf2f7;cursor:default}
nav,#matches{max-height:22vh;overflow:auto;align-content:flex-start;margin:10px 0;padding:4px}
#matches button{margin:3px;text-align:left}
@page{size:A4 portrait;margin:12mm}
@media print{
body{background:white;padding:0;max-width:none}.tile{display:contents}header,aside,nav,.tools,#matches,details,.listen,#soundStatus,.hints,.start,#study,.card small{display:none!important}
#book[hidden],section[hidden],footer,.card[aria-pressed] b{display:block!important}
section{break-after:page;break-inside:avoid}section:last-child{break-after:auto}.title{margin:0 0 4mm}
.grid{grid-template-columns:repeat(2,1fr);gap:3mm}.card{height:44mm;display:grid;grid-template-columns:40mm 1fr;grid-template-rows:1fr 1fr;gap:1mm;padding:1mm;box-shadow:none;border:1px solid #aaafbb!important}
.card img{grid-row:1/3;width:39mm;height:39mm}.card span{font-size:15pt;align-self:end}.card b{font-size:12pt;align-self:start}footer{margin-top:5mm;font-size:10pt}
}
</style></head><body>"""

STUDY = """
<main id="study" hidden>
 <div class="bar"><button id="back">← 주제 목록</button><h2 id="title"></h2></div>
 <progress id="progress" aria-label="학습 진행"></progress>
 <p id="status" aria-live="polite"></p>
 <button class="card" id="flip" aria-pressed="false">
 <img alt=""><span lang="en"></span><b></b><small>영어 낱말을 떠올리고 눌러 보세요 ↻</small></button>
 <div class="controls" id="grade" hidden>
 <button id="again">1 · 다시 연습</button><button class="action" id="know">2 · 맞혔어요</button></div>
 <div id="result" hidden><p id="summary" aria-live="polite"></p>
 <div class="controls"><button id="restart">전체 다시</button><button class="action" id="retry">틀린 낱말 다시</button></div></div>
 <p id="help">스페이스로 뒤집고 1 또는 2로 표시하세요. Esc를 누르면 목록으로 돌아갑니다.</p>
</main>
<script>
'use strict';
const $=id=>document.getElementById(id);
const book=$('book'),study=$('study'),flip=$('flip'), reveal=$('reveal');
const pages=[...document.querySelectorAll('section')], topics=[...document.querySelectorAll('.topic')];
let current=0, deck=[], wrong=[], index=0;
const misses=new Set(), find=$('find'), matches=$('matches'), nav=book.querySelector('nav');
const catalog=pages.flatMap((page,i)=>{
 const title=page.querySelector('h2').textContent;
 return [...page.querySelectorAll('.card')].map(card=>{
  const label=card.querySelector('span').textContent+' · '+card.querySelector('b').textContent+' / '+title;
  return {label,card,i,word:card.querySelector('span').textContent.toLowerCase()};
 });
});
let playback;
function stopAudio(){
 if(playback)playback.pause();
 playback=null;$('soundStatus').textContent='';
}
for(const button of document.querySelectorAll('.listen')){
 button.onclick=async()=>{
  stopAudio();
  const sound=new Audio('data:audio/mpeg;base64,'+button.dataset.clip);
  playback=sound;
  try{await sound.play()}catch{if(playback===sound)$('soundStatus').textContent='재생할 수 없습니다.'}
 };
}
for(const letter of [...new Set(catalog.map(item=>item.word[0]))].sort()){
 const key=document.createElement('button');
 key.textContent=letter.toUpperCase()+' '+letter;
 key.onclick=()=>{find.value='';search(pressed(key)?'':letter)};
 key.dataset.first=letter;set(key,false);$('letters').append(key);
}
find.oninput=()=>search('');
function search(letter){
 for(const key of $('letters').children)set(key,key.dataset.first===letter);
 const query=find.value.trim().toLowerCase();
 nav.hidden=!!(query||letter);matches.hidden=!nav.hidden;matches.replaceChildren();
 if(!query&&!letter)return;
 const hits=catalog.filter(entry=>letter?entry.word.startsWith(letter):entry.label.toLowerCase().includes(query))
  .sort((a,b)=>a.word.localeCompare(b.word,'en'));
 matches.textContent=hits.length+'개 검색됨 ';
 for(const {label,card,i} of hits){
  const link=document.createElement('button');
  link.textContent=label;
  link.onclick=()=>{
   select(i);find.value='';find.oninput();set(card,true);update();card.focus();
   topics[i].scrollIntoView({block:'nearest'});card.scrollIntoView({block:'nearest'});
  };
  matches.append(link);
 }
};
let mixed=false, initial=[];
$('mixed').onclick=()=>start([...misses],true);
function cards(){return [...pages[current].querySelectorAll('.card')]}
function pressed(el){return el.getAttribute('aria-pressed')==='true'}
function set(el,value){el.setAttribute('aria-pressed',String(value))}
function update(){
 const all=cards().every(pressed);
 set(reveal,all);reveal.textContent=all?'뜻 모두 숨기기':'뜻 모두 보기';
}
function select(i){
 stopAudio();
 current=i;
 pages.forEach((page,j)=>{page.hidden=i!==j;topics[j].setAttribute('aria-current',String(i===j))});
 update();
}
topics.forEach((button,i)=>button.onclick=()=>select(i));
function turn(el){
 set(el,!pressed(el));el.classList.remove('turn');void el.offsetWidth;el.classList.add('turn');
}
book.querySelectorAll('.card').forEach(el=>el.onclick=()=>{turn(el);update()});
reveal.onclick=()=>{cards().forEach(el=>set(el,!pressed(reveal)));update()};
$('print').onclick=()=>window.print();
function start(list,combined=false,retry=false){
 if(!list.length)return;
 stopAudio();
 mixed=combined;
 if(!retry)initial=list.slice();
 book.hidden=true;study.hidden=false;deck=list.slice();index=0;wrong=[];
 $('title').textContent=mixed?'오답 모아 연습':pages[current].querySelector('h2').textContent;
 $('progress').max=deck.length;
 show();window.scrollTo(0,0);
}
function show(){
 const item=deck[index];
 $('progress').value=index;
 $('result').hidden=!!item;flip.hidden=!item;$('grade').hidden=true;$('help').hidden=!item;
 $('status').textContent=item?(index+1)+' / '+deck.length+'  ·  다시 연습 '+wrong.length+'개':'연습 완료';
 if(!item){
  $('summary').textContent=wrong.length?deck.length+'개 중 '+wrong.length+'개를 다시 연습해요.':'모두 맞혔어요!';
  $('retry').hidden=!wrong.length;
  $(wrong.length?'retry':'restart').focus();return;
 }
 set(flip,false);
 flip.querySelector('img').src=item.querySelector('img').src;
 for(const tag of ['span','b'])flip.querySelector(tag).textContent=item.querySelector(tag).textContent;
 flip.focus();
}
flip.onclick=()=>{turn(flip);$('grade').hidden=!pressed(flip)};
function grade(missed){
 if($('grade').hidden||study.hidden)return;
 if(missed)wrong.push(deck[index]);
 if(missed)misses.add(deck[index]);else misses.delete(deck[index]);
 $('mixed').disabled=!misses.size;
 $('mixed').textContent='오답 모아 연습 '+misses.size;
 index++;show();
}
$('again').onclick=()=>grade(true);$('know').onclick=()=>grade(false);
$('back').onclick=()=>{
 study.hidden=true;book.hidden=false;
 if(mixed){($('mixed').disabled?find:$('mixed')).focus()}else pages[current].querySelector('.start').focus();
};
$('retry').onclick=()=>start(wrong,mixed,true);
$('restart').onclick=()=>start(initial,mixed);
document.querySelectorAll('.start').forEach(btn=>btn.onclick=()=>start(cards()));
document.addEventListener('keydown',e=>{
 if(study.hidden||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'){$('back').click();return}
 if(flip.hidden)return;
 if(e.key===' '&&(e.target===flip||e.target===document.body)){
   e.preventDefault();if(!e.repeat)flip.click();
 }else if(!e.repeat&&(e.key==='1'||e.key==='2'))grade(e.key==='1');
});
select(0);
</script></body></html>"""

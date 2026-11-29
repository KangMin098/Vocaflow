// apps/web/src/components/csat/flows/platform/library.ts — 도서(읽기 · 듣기) 대문
/* eslint-disable */
// @ts-nocheck
import { build } from './engine'

const spines = [
  [62, '#F2C14E'], [78, '#E07A5F'], [70, '#3D5A80'], [88, '#81B29A'], [94, '#5B4BC4'], [84, '#E9A0B4'], [74, '#2A9D8F'], [90, '#264653'], [66, '#B5838D'],
].map(([h, c], k) => `<i style="--h:${h}%;--c:${c};--k:${k}"></i>`).join('')

const words = 'The old keeper was reluctant to open the door , but the storm left him no choice .'.split(' ')
  .map((w, k) => `<span class="w${w === 'reluctant' ? ' hot' : ''}" style="--k:${k}">${w}</span>`).join(' ')

const wave = Array.from({ length: 28 }, (_, k) => `<b style="--k:${k};--a:${20 + ((k * 37) % 70)}%"></b>`).join('')

const stage = `
<div class="sc s-hero"><div class="float">${spines}</div></div>
<div class="sc s-shelf">
  <div class="shelf">${spines}</div>
  <div class="ruler"><span>쉬움</span><u class="band"><em>내 수준</em></u><span>어려움</span></div>
</div>
<div class="sc s-read">
  <div class="page"><p class="ln1">${words}</p><div class="wave">${wave}</div><p class="note">원어민 음성이 읽는 자리를 따라 밑줄이 움직여요</p></div>
</div>
<div class="sc s-word">
  <div class="page small"><p class="ln1">${words}</p></div>
  <div class="card"><b>reluctant</b><span>내키지 않는, 꺼리는</span><em>문장째 담겼어요</em></div>
  <div class="vault"><i></i><i></i><i></i><span>내 단어장</span><u>+1</u></div>
</div>
<div class="sc s-grow">
  <div class="stack"><i style="--k:0"></i><i style="--k:1"></i><i style="--k:2"></i><i style="--k:3"></i><i style="--k:4"></i></div>
  <div class="lv"><span style="--k:0">A2</span><span style="--k:1">B1</span><span style="--k:2">B2</span><u></u></div>
</div>
<div class="sc s-out"><p class="row"><span>내 수준 책 고르기</span><i>→</i><span>읽고 들으며 따라가기</span><i>→</i><span>모르는 단어 담기</span><i>→</i><span>다음 권이 쉬워짐</span></p></div>
`

const css = `
#wrap[data-s="1"] .s-hero,#wrap[data-s="2"] .s-shelf,#wrap[data-s="3"] .s-read,#wrap[data-s="4"] .s-word,#wrap[data-s="5"] .s-grow,#wrap[data-s="6"] .s-out{opacity:1}
.float{position:absolute;right:-2%;bottom:-6%;width:46%;height:80%;display:flex;align-items:flex-end;gap:2%;opacity:.16;transform:rotate(-8deg)}
.float i,.shelf i{flex:1;height:var(--h);background:var(--c);border-radius:4px 4px 2px 2px;position:relative}
.float i{animation:bob 4s ease-in-out calc(var(--k)*-.4s) infinite}
@keyframes bob{50%{transform:translateY(-6%)}}
.shelf{position:absolute;left:var(--m);right:var(--m);top:6%;height:56%;display:flex;align-items:flex-end;gap:1.4%;border-bottom:6px solid var(--ink)}
.shelf i{transform:translateY(120%);transition:transform .7s cubic-bezier(.2,.8,.2,1) calc(var(--k)*.07s),opacity .5s 1.6s,filter .5s 1.6s}
.shelf i::after{content:"";position:absolute;left:22%;right:22%;top:12%;height:3px;background:rgba(255,255,255,.6);border-radius:2px;box-shadow:0 8px 0 rgba(255,255,255,.35)}
#wrap[data-s="2"] .shelf i{transform:none}
#wrap[data-s="2"] .shelf i:not(:nth-child(4)):not(:nth-child(5)):not(:nth-child(6)){opacity:.18;filter:grayscale(1)}
#wrap[data-s="2"] .shelf i:nth-child(4),#wrap[data-s="2"] .shelf i:nth-child(5),#wrap[data-s="2"] .shelf i:nth-child(6){animation:lift .6s cubic-bezier(.3,1.6,.5,1) 1.9s both}
@keyframes lift{to{transform:translateY(-10%)}}
.ruler{position:absolute;left:var(--m);right:var(--m);top:70%;display:flex;align-items:center;gap:12px;font-size:14px;color:var(--sec)}
.band{flex:1;height:10px;border-radius:5px;background:var(--soft);position:relative;text-decoration:none}
.band::after{content:"";position:absolute;left:33%;width:0;top:0;bottom:0;border-radius:5px;background:var(--ac);transition:width .7s 1.5s cubic-bezier(.65,0,.35,1)}
#wrap[data-s="2"] .band::after{width:34%}
.band em{position:absolute;left:50%;top:18px;transform:translateX(-50%);font-style:normal;font-weight:700;color:var(--ac);opacity:0;transition:opacity .4s 2.1s;white-space:nowrap}
#wrap[data-s="2"] .band em{opacity:1}
.page{position:absolute;left:var(--m);right:var(--m);top:4%;padding:clamp(18px,3vw,40px);border-radius:16px;background:#fff;box-shadow:0 18px 50px rgba(20,22,27,.1),0 0 0 1px var(--line)}
.ln1{margin:0;font-family:"Lora",Georgia,serif;font-size:clamp(20px,2.7vw,40px);line-height:1.55}
.w{display:inline-block;border-radius:6px;padding:0 .08em;transition:background .2s,color .2s}
#wrap[data-s="3"] .w{animation:hl 1.2s ease calc(var(--k)*.32s + .9s) both}
@keyframes hl{0%{background:transparent}25%,55%{background:var(--acs);color:var(--ac)}100%{background:transparent;color:inherit;box-shadow:inset 0 -3px 0 var(--acs)}}
.wave{display:flex;align-items:center;gap:4px;height:56px;margin-top:22px}
.wave b{flex:1;height:var(--a);background:var(--ac);border-radius:3px;opacity:.85;transform-origin:center;transform:scaleY(.15)}
#wrap[data-s="3"] .wave b{animation:wv 1s ease-in-out calc(var(--k)*-.07s) infinite}
@keyframes wv{50%{transform:scaleY(1)}}
.note{margin:14px 0 0;font-size:14px;color:var(--sec)}
.page.small .ln1{font-size:clamp(18px,2.2vw,32px)}
.page.small{right:40%}
#wrap[data-s="4"] .hot{animation:tap .9s ease .7s both}
@keyframes tap{0%{background:transparent}30%{background:var(--ac);color:#fff;transform:scale(1.08)}100%{background:var(--ac);color:#fff}}
.card{position:absolute;left:calc(var(--m) + 18%);top:46%;width:min(320px,58vw);padding:18px 20px;border-radius:14px;background:var(--ink);color:#fff;display:grid;gap:4px;opacity:0;transform:translateY(20px) scale(.9)}
.card b{font-family:"Lora",Georgia,serif;font-size:26px}.card span{font-size:16px;opacity:.85}.card em{font-style:normal;font-size:13px;color:var(--mark)}
#wrap[data-s="4"] .card{animation:cardin .5s cubic-bezier(.3,1.4,.5,1) 1.4s forwards,fly 1s cubic-bezier(.6,0,.2,1) 3.4s forwards}
@keyframes cardin{to{opacity:1;transform:none}}
@keyframes fly{0%{opacity:1;transform:none}100%{opacity:0;transform:translate(min(56vw,560px),-20px) scale(.25) rotate(8deg)}}
.vault{position:absolute;right:var(--m);top:22%;width:min(220px,30vw);aspect-ratio:1/1.1;border-radius:18px;background:var(--acs);display:flex;flex-direction:column;justify-content:flex-end;gap:6px;padding:16px}
.vault i{height:14px;border-radius:4px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.05)}
.vault span{font-weight:700;color:var(--ac);margin-top:6px}
.vault u{position:absolute;right:14px;top:10px;text-decoration:none;font-weight:800;font-size:28px;color:var(--ac);opacity:0}
#wrap[data-s="4"] .vault{animation:gulp .5s ease 4.2s}
#wrap[data-s="4"] .vault u{animation:plus 1s ease 4.3s forwards}
@keyframes gulp{50%{transform:scale(1.07)}}
@keyframes plus{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:none}}
.stack{position:absolute;left:var(--m);bottom:10%;width:min(320px,40vw);display:flex;flex-direction:column-reverse;gap:6px}
.stack i{height:clamp(22px,4vh,38px);border-radius:6px;background:hsl(calc(250 + var(--k)*30) 60% 60%);opacity:0;transform:translateY(-200px) rotate(calc((var(--k) - 2)*3deg))}
#wrap[data-s="5"] .stack i{animation:drop .6s cubic-bezier(.3,1.3,.5,1) calc(var(--k)*.45s + .6s) forwards}
@keyframes drop{to{opacity:1;transform:rotate(calc((var(--k) - 2)*1deg))}}
.lv{position:absolute;right:var(--m);left:52%;bottom:14%;height:60%;display:flex;align-items:flex-end;gap:14%}
.lv span{flex:1;height:calc(30% + var(--k)*30%);border-radius:10px 10px 0 0;background:var(--soft);display:flex;align-items:flex-start;justify-content:center;padding-top:10px;font-weight:800;font-size:clamp(18px,2vw,28px);color:var(--sec);transition:background .4s,color .4s}
#wrap[data-s="5"] .lv span{animation:lvup .5s ease calc(var(--k)*.9s + 1s) forwards}
@keyframes lvup{to{background:var(--ac);color:#fff}}
.lv u{display:none}
.s-out .row{position:absolute;left:var(--m);right:var(--m);bottom:16%;margin:0;display:flex;flex-wrap:wrap;align-items:center;gap:.6em;font-size:clamp(15px,1.7vw,24px);font-weight:700}
.s-out span{padding:.38em .9em;border-radius:99px;border:2px solid currentColor;opacity:0;transform:translateY(12px)}
.s-out i{font-style:normal;opacity:0}
#wrap[data-s="6"] .s-out span,#wrap[data-s="6"] .s-out i{animation:cardin .4s ease forwards}
${[1, 2, 3, 4, 5, 6, 7].map((n) => `#wrap[data-s="6"] .s-out .row>*:nth-child(${n}){animation-delay:${0.6 + n * 0.18}s}`).join('\n')}
@media (max-width:640px){.page.small{right:var(--m)}.card{left:var(--m);top:58%}.vault{top:auto;bottom:4%;width:34vw}.lv{left:50%}}
`

export const { CSS, HTML, run } = build({
  accent: '#5B4BC4', accentSoft: '#E9E5FB', mark: '#FFE08A', stage, css,
  scenes: [
    { hero: true, h: ['읽다 보면', '영어가 <em>들리기</em> 시작해요'], sub: '원서 · 이야기 · 교과서 — 내 수준에 맞춘 책을 읽고 듣는 곳', ms: 4200, say: '도서: 읽다 보면 영어가 들리기 시작해요' },
    { h: ['수백 권 가운데', '<em>지금 내 수준</em>에 맞는 책만'], sub: '너무 쉽지도 어렵지도 않은 책이 먼저 앞으로 나와요', ms: 5200, say: '내 수준에 맞는 책만 앞으로 나옵니다' },
    { tone: 'cool', h: ['눈으로 읽고', '<em>귀로 따라가요</em>'], sub: '원어민 음성이 읽는 곳을 문장 위에서 짚어 줘요', ms: 7600, say: '음성이 읽는 자리를 밑줄이 따라갑니다' },
    { h: ['모르는 단어는', '<em>한 번 눌러</em> 담아요'], sub: '뜻과 함께 그 문장째 내 단어장으로 — 나중에 게임과 복습에서 다시 만나요', ms: 6200, say: '모르는 단어를 누르면 문장째 단어장에 담깁니다' },
    { tone: 'warm', h: ['한 권을 끝내면', '<em>다음 권이 쉬워져요</em>'], sub: '읽은 만큼 내 수준이 올라가고, 서가도 함께 한 칸 올라가요', ms: 6400, say: '읽은 만큼 수준이 오르고 서가도 따라 오릅니다' },
    { tone: 'brand', h: ['오늘은', '<em>한 장</em>부터'], sub: '책 한 권이 끝날 때, 영어 문장이 덜 낯설어져 있을 거예요', ms: 6000, say: '오늘은 한 장부터 시작해 보세요' },
  ],
})

// apps/web/src/components/csat/flows/platform/arcade.ts — 아케이드(단어 게임) 대문
/* eslint-disable */
// @ts-nocheck
import { build } from './engine'

const games = [['SpellForge', '철자를 만든다', '#FF7A45'], ['WordBlitz', '시계와 겨룬다', '#FFC53D'], ['ScriptQuiz', '문맥으로 추론', '#36CFC9'], ['WordPop', '박자에 맞춰 터뜨린다', '#B37FEB']]
const tiles = games.map(([n, d, c], k) => `<div class="tile" style="--c:${c};--k:${k}"><b>${n}</b><span>${d}</span></div>`).join('')
const drops = ['notion', 'yield', 'derive', 'bias', 'imply', 'trait', 'adapt', 'cue'].map((w, k) => `<span class="drop" style="--k:${k};--t:${k % 4}">${w}</span>`).join('')

const stage = `
<div class="sc s-hero"><div class="grid">${tiles}</div></div>
<div class="sc s-feed"><div class="pool">${drops}</div><div class="grid">${tiles}</div></div>
<div class="sc s-play">
  <div class="hud"><span class="time"><i></i></span><b class="score">0</b><span class="combo">COMBO ×<em>5</em></span></div>
  <div class="q"><span class="blank">_ _ _ _ _</span><p>The data <u>________</u> a clear pattern.</p></div>
  <div class="ans"><span>yield</span><span class="ok">reveal</span><span>bias</span></div>
</div>
<div class="sc s-miss">
  <div class="missed"><span style="--k:0">imply</span><span style="--k:1">derive</span></div>
  <div class="home"><b>내 단어장</b><span>틀린 단어는 다시 익힐 칸으로</span></div>
</div>
<div class="sc s-streak">
  <div class="days">${Array.from({ length: 7 }, (_, k) => `<i style="--k:${k}"><b>${'월화수목금토일'[k]}</b></i>`).join('')}</div>
  <p class="rank">이번 주 반 순위 <b>4</b><em>▲2</em></p>
</div>
<div class="sc s-out"><p class="row"><span>내 단어가 게임으로</span><i>→</i><span>떠올리고 · 만들고 · 추론</span><i>→</i><span>틀린 단어는 다시</span><i>→</i><span>매일 한 판</span></p></div>
`

const css = `
#wrap[data-s="1"] .s-hero,#wrap[data-s="2"] .s-feed,#wrap[data-s="3"] .s-play,#wrap[data-s="4"] .s-miss,#wrap[data-s="5"] .s-streak,#wrap[data-s="6"] .s-out{opacity:1}
.grid{position:absolute;left:var(--m);right:var(--m);bottom:8%;height:44%;display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.tile{border-radius:16px;background:color-mix(in srgb,var(--c) 18%,#1B1E26);border:2px solid var(--c);color:#fff;display:flex;flex-direction:column;justify-content:flex-end;padding:14px;gap:4px;box-shadow:0 0 40px color-mix(in srgb,var(--c) 30%,transparent)}
.tile b{font-size:clamp(15px,1.6vw,22px);letter-spacing:-.01em}.tile span{font-size:13px;opacity:.7}
.s-hero .tile{opacity:.25;animation:glow 2.4s ease-in-out calc(var(--k)*.3s) infinite}
@keyframes glow{50%{opacity:.6}}
.pool{position:absolute;left:var(--m);right:var(--m);top:0;height:40%}
.drop{position:absolute;left:calc(var(--t)*25% + 6%);top:calc(var(--k)/4*30% - 10%);padding:.3em .8em;border-radius:8px;background:#fff;color:#14161B;font-family:"Lora",Georgia,serif;font-weight:600;font-size:clamp(14px,1.4vw,20px);opacity:0}
#wrap[data-s="2"] .drop{animation:fall 1.4s cubic-bezier(.5,0,.8,.4) calc(var(--k)*.35s + .8s) forwards}
@keyframes fall{0%{opacity:0;transform:translateY(-30px)}15%{opacity:1}85%{opacity:1}100%{opacity:0;transform:translateY(34vh) scale(.6)}}
#wrap[data-s="2"] .tile{animation:hit .3s ease calc(var(--k)*.35s + 2.1s) 2}
@keyframes hit{50%{transform:scale(1.05);box-shadow:0 0 70px var(--c)}}
.hud{position:absolute;left:var(--m);right:var(--m);top:2%;display:flex;align-items:center;gap:18px}
.time{flex:1;height:10px;border-radius:5px;background:rgba(255,255,255,.15);overflow:hidden}.time i{display:block;height:100%;background:#FFC53D;width:100%;transform-origin:left}
#wrap[data-s="3"] .time i{animation:shrink 6s linear .6s forwards}
@keyframes shrink{to{transform:scaleX(.15);background:#FF4D4F}}
.score{font-size:clamp(28px,3.4vw,48px);font-variant-numeric:tabular-nums;min-width:3ch;text-align:right}
.combo{font-weight:800;color:#FFC53D;opacity:0}.combo em{font-style:normal}
#wrap[data-s="3"] .combo{animation:pop2 .5s cubic-bezier(.3,1.6,.5,1) 3s forwards}
@keyframes pop2{0%{opacity:0;transform:scale(.3)}100%{opacity:1;transform:none}}
.q{position:absolute;left:var(--m);right:var(--m);top:20%;text-align:center}
.q p{font-family:"Lora",Georgia,serif;font-size:clamp(22px,3vw,44px);margin:0}.q u{text-decoration:none;display:inline-block;min-width:4ch;border-bottom:3px solid #fff}
.q .blank{display:none}
.ans{position:absolute;left:var(--m);right:var(--m);bottom:12%;display:flex;justify-content:center;gap:14px}
.ans span{padding:.6em 1.2em;border-radius:12px;border:2px solid rgba(255,255,255,.3);font-family:"Lora",Georgia,serif;font-size:clamp(16px,1.8vw,26px);font-weight:600}
#wrap[data-s="3"] .ans .ok{animation:right .6s ease 2.4s forwards}
@keyframes right{to{background:#52C41A;border-color:#52C41A;transform:translateY(-10px)}}
.score::before{content:"1,240"}#wrap[data-s="3"] .score::before{animation:sc .01s 2.7s forwards}
@keyframes sc{to{color:#FFC53D}}
.missed{position:absolute;left:var(--m);top:10%;display:flex;flex-direction:column;gap:12px}
.missed span{padding:.4em 1em;border-radius:10px;background:#FF4D4F;color:#fff;font-family:"Lora",Georgia,serif;font-weight:600;font-size:clamp(18px,2vw,28px);width:max-content}
#wrap[data-s="4"] .missed span{animation:shake .5s ease calc(var(--k)*.2s + .8s),home 1.2s cubic-bezier(.6,0,.2,1) calc(var(--k)*.3s + 2.2s) forwards}
@keyframes shake{20%{transform:translateX(-7px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
@keyframes home{to{transform:translate(min(52vw,620px),12vh) scale(.6);opacity:0}}
.home{position:absolute;right:var(--m);top:18%;width:min(280px,36vw);padding:20px;border-radius:18px;background:#fff;color:#14161B;display:grid;gap:6px}
.home b{font-size:20px}.home span{font-size:14px;color:#666C77}
#wrap[data-s="4"] .home{animation:hit2 .4s ease 3.3s}
@keyframes hit2{50%{transform:scale(1.06)}}
.days{position:absolute;left:var(--m);right:var(--m);top:6%;display:grid;grid-template-columns:repeat(7,1fr);gap:10px}
.days i{aspect-ratio:1;border-radius:14px;background:rgba(255,255,255,.08);display:grid;place-items:center;transition:background .3s}
.days b{font-size:clamp(14px,1.4vw,20px)}
#wrap[data-s="5"] .days i{animation:on .35s ease calc(var(--k)*.28s + .8s) forwards}
@keyframes on{to{background:#FFC53D;color:#14161B;transform:translateY(-4px)}}
.rank{position:absolute;left:var(--m);bottom:12%;margin:0;font-size:clamp(18px,2vw,28px);opacity:0}
.rank b{font-size:1.8em;margin:0 .2em}.rank em{font-style:normal;color:#52C41A;font-weight:800}
#wrap[data-s="5"] .rank{animation:pop2 .5s ease 3s forwards}
.s-out .row{position:absolute;left:var(--m);right:var(--m);bottom:16%;margin:0;display:flex;flex-wrap:wrap;align-items:center;gap:.6em;font-size:clamp(15px,1.7vw,24px);font-weight:700}
.s-out span{padding:.38em .9em;border-radius:99px;border:2px solid currentColor;opacity:0;transform:translateY(12px)}
.s-out i{font-style:normal;opacity:0}
#wrap[data-s="6"] .s-out span,#wrap[data-s="6"] .s-out i{animation:pop2 .4s ease forwards}
${[1, 2, 3, 4, 5, 6, 7].map((n) => `#wrap[data-s="6"] .s-out .row>*:nth-child(${n}){animation-delay:${0.6 + n * 0.18}s}`).join('\n')}
@media (max-width:640px){.grid{grid-template-columns:repeat(2,1fr);height:52%}}
`

export const { CSS, HTML, run } = build({
  accent: '#FF7A45', accentSoft: '#FFE3D6', mark: '#FFC53D', stage, css,
  scenes: [
    { hero: true, tone: 'dark', h: ['게임 한 판이', '<em>복습 한 바퀴</em>'], sub: '내 단어장의 단어로 돌아가는 단어 게임들', ms: 4200, say: '아케이드: 게임 한 판이 복습 한 바퀴' },
    { tone: 'dark', h: ['내가 담은 단어가', '<em>게임 속 문제</em>로'], sub: '책과 단어장에서 담은 단어가 네 가지 게임으로 흘러 들어가요', ms: 6000, say: '담은 단어가 네 가지 게임의 문제가 됩니다' },
    { tone: 'dark', h: ['시계와 겨루며', '<em>떠올리고 · 고르고</em>'], sub: '보는 게 아니라 꺼내 쓰는 연습 — 기억이 가장 단단해지는 방식이에요', ms: 6600, say: '시간 안에 떠올리며 고릅니다' },
    { tone: 'dark', h: ['틀린 단어는', '<em>버리지 않아요</em>'], sub: '놓친 단어는 단어장의 다시 익힐 칸으로 돌아가요', ms: 5600, say: '틀린 단어는 단어장으로 돌아갑니다' },
    { tone: 'dark', h: ['매일 한 판이', '<em>쌓이는 게</em> 보여요'], sub: '이어 한 날과 반 순위로, 꾸준함이 눈에 보여요', ms: 5600, say: '매일 한 판의 기록이 쌓입니다' },
    { tone: 'brand', h: ['오늘의', '<em>한 판</em>부터'], sub: '5분이면 오늘 담은 단어가 한 바퀴 돌아요', ms: 6000, say: '오늘의 한 판부터 시작해 보세요' },
  ],
})

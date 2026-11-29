// apps/web/src/components/csat/flows/platform/wordvault.ts — 단어장(LexiVault) 대문
/* eslint-disable */
// @ts-nocheck
import { build } from './engine'

const top = [['maintain', 96], ['significant', 88], ['assume', 81], ['evidence', 74], ['perceive', 66], ['restrict', 58]]
const cloud = ['maintain', 'significant', 'assume', 'evidence', 'perceive', 'restrict', 'notion', 'yield', 'bias', 'cognitive', 'derive', 'imply', 'adapt', 'vary', 'trait', 'cue']
  .map((w, k) => `<span style="--x:${(k * 53) % 88 + 4}%;--y:${(k * 37) % 70 + 8}%;--k:${k}">${w}</span>`).join('')
const bars = top.map(([w, v], k) => `<div class="bar" style="--v:${v}%;--k:${k}"><span>${w}</span><i></i><b>${Math.round(+v / 4)}회</b></div>`).join('')

const stage = `
<div class="sc s-hero"><div class="cloud dim">${cloud}</div></div>
<div class="sc s-rank"><div class="cloud">${cloud}</div><div class="bars">${bars}</div></div>
<div class="sc s-card">
  <div class="flip"><div class="f front"><b>perceive</b><span>눌러서 뒤집기</span></div><div class="f back"><b>perceive</b><span class="m">인식하다, 지각하다</span><p>"People <u>perceive</u> risk differently when they feel in control."</p><em>2024 수능 · 31번 지문에서</em></div></div>
</div>
<div class="sc s-curve">
  <svg viewBox="0 0 600 260" preserveAspectRatio="none" class="cv">
    <path class="ghost" d="M20 30 C 90 140, 160 200, 580 230"/>
    <path class="real" d="M20 30 C 60 90, 90 110, 130 120 L 130 40 C 180 80, 230 95, 290 100 L 290 35 C 360 60, 430 70, 500 72 L 500 32 C 530 40, 560 44, 580 46"/>
    <circle class="dot" cx="130" cy="40" r="9" style="--k:0"/><circle class="dot" cx="290" cy="35" r="9" style="--k:1"/><circle class="dot" cx="500" cy="32" r="9" style="--k:2"/>
  </svg>
  <div class="cvlab"><span class="g">그냥 두면</span><span class="r">잊을 때쯤 다시 보면</span></div>
</div>
<div class="sc s-box">
  <div class="cols"><div><h3>처음 본</h3></div><div><h3>익히는 중</h3></div><div><h3>아는</h3></div></div>
  <span class="chip" style="--k:0">notion</span><span class="chip" style="--k:1">yield</span><span class="chip" style="--k:2">derive</span><span class="chip" style="--k:3">bias</span>
</div>
<div class="sc s-out"><p class="row"><span>기출 빈도순 단어</span><i>→</i><span>기출 문장으로 뜻 잡기</span><i>→</i><span>잊을 때쯤 다시</span><i>→</i><span>아는 단어로</span></p></div>
`

const css = `
#wrap[data-s="1"] .s-hero,#wrap[data-s="2"] .s-rank,#wrap[data-s="3"] .s-card,#wrap[data-s="4"] .s-curve,#wrap[data-s="5"] .s-box,#wrap[data-s="6"] .s-out{opacity:1}
.cloud{position:absolute;inset:0 var(--m)}
.cloud span{position:absolute;left:var(--x);top:var(--y);font-family:"Lora",Georgia,serif;font-size:clamp(16px,1.9vw,28px);color:var(--ac);opacity:.9;transition:opacity .6s calc(var(--k)*.04s + 1.6s),transform .8s calc(var(--k)*.04s + 1.6s)}
.cloud.dim span{opacity:.12;animation:drift 7s ease-in-out calc(var(--k)*-.5s) infinite}
@keyframes drift{50%{transform:translate(8px,-10px)}}
#wrap[data-s="2"] .s-rank .cloud span{opacity:0;transform:scale(.6)}
.bars{position:absolute;left:var(--m);right:var(--m);top:4%;bottom:6%;display:flex;flex-direction:column;justify-content:center;gap:clamp(6px,1.4vh,14px)}
.bar{display:grid;grid-template-columns:minmax(110px,18%) 1fr 60px;align-items:center;gap:14px;opacity:0;transform:translateX(-20px)}
.bar span{font-family:"Lora",Georgia,serif;font-size:clamp(16px,1.8vw,26px);font-weight:600}
.bar i{height:clamp(14px,2.4vh,24px);border-radius:6px;background:linear-gradient(90deg,var(--ac),#47C3A0);width:0;transition:width .9s cubic-bezier(.65,0,.35,1) calc(var(--k)*.12s + 2.3s)}
.bar b{font-size:14px;color:var(--sec);font-variant-numeric:tabular-nums}
#wrap[data-s="2"] .bar{animation:in .45s ease calc(var(--k)*.12s + 2s) forwards}
#wrap[data-s="2"] .bar i{width:var(--v)}
@keyframes in{to{opacity:1;transform:none}}
.flip{position:absolute;left:50%;top:46%;width:min(460px,80vw);height:min(280px,46vh);transform:translate(-50%,-50%) perspective(1200px) rotateY(0);transform-style:preserve-3d;transition:transform .9s cubic-bezier(.6,0,.2,1)}
#wrap[data-s="3"] .flip{transform:translate(-50%,-50%) perspective(1200px) rotateY(180deg);transition-delay:1.6s}
.f{position:absolute;inset:0;border-radius:20px;backface-visibility:hidden;display:flex;flex-direction:column;justify-content:center;padding:clamp(18px,3vw,36px);box-shadow:0 24px 60px rgba(20,22,27,.14)}
.front{background:var(--ink);color:#fff;align-items:center}.front b{font-family:"Lora",Georgia,serif;font-size:clamp(36px,5vw,64px)}.front span{margin-top:10px;font-size:14px;opacity:.6}
.back{background:#fff;box-shadow:0 24px 60px rgba(20,22,27,.14),0 0 0 1px var(--line);transform:rotateY(180deg);gap:8px}
.back b{font-family:"Lora",Georgia,serif;font-size:clamp(26px,3vw,40px);color:var(--ac)}.back .m{font-size:clamp(16px,1.6vw,22px);font-weight:700}
.back p{margin:6px 0 0;font-family:"Lora",Georgia,serif;font-size:clamp(15px,1.5vw,20px);line-height:1.5}.back u{text-decoration:none;background:var(--acs);border-radius:4px;padding:0 3px}
.back em{font-style:normal;font-size:13px;color:var(--sec)}
.cv{position:absolute;left:var(--m);right:var(--m);top:4%;width:calc(100% - 2*var(--m));height:70%;overflow:visible}
.cv path{fill:none;stroke-width:5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1400;stroke-dashoffset:1400}
.cv .ghost{stroke:#E0A3A3;stroke-dasharray:10 10;stroke-dashoffset:0;opacity:0;transition:opacity .6s .7s}
.cv .real{stroke:var(--ac)}
#wrap[data-s="4"] .cv .ghost{opacity:1}
#wrap[data-s="4"] .cv .real{animation:draw 3.6s cubic-bezier(.4,0,.2,1) 1.6s forwards}
@keyframes draw{to{stroke-dashoffset:0}}
.cv .dot{fill:#47C3A0;opacity:0;transform-box:fill-box;transform-origin:center}
#wrap[data-s="4"] .cv .dot{animation:pop .5s cubic-bezier(.3,1.6,.5,1) calc(var(--k)*1.15s + 2.3s) forwards}
@keyframes pop{0%{opacity:0;transform:scale(.2)}100%{opacity:1;transform:none}}
.cvlab{position:absolute;left:var(--m);bottom:8%;display:flex;gap:20px;font-size:14px;font-weight:700}
.cvlab .g{color:#C46A6A}.cvlab .g::before{content:"- - ";letter-spacing:-1px}.cvlab .r{color:var(--ac)}.cvlab .r::before{content:"● ";color:#47C3A0}
.cols{position:absolute;left:var(--m);right:var(--m);top:4%;bottom:8%;display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.cols>div{border-radius:16px;background:var(--soft);padding:14px}
.cols>div:last-child{background:var(--acs)}
.cols h3{margin:0;font-size:15px;color:var(--sec)}
.chip{position:absolute;left:calc(var(--m) + 3%);top:calc(22% + var(--k)*14%);padding:.4em .9em;border-radius:10px;background:#fff;box-shadow:0 6px 18px rgba(20,22,27,.1);font-family:"Lora",Georgia,serif;font-size:clamp(16px,1.7vw,24px);font-weight:600}
#wrap[data-s="5"] .chip{animation:mv1 1s cubic-bezier(.6,0,.2,1) calc(var(--k)*.35s + 1.2s) forwards,mv2 1s cubic-bezier(.6,0,.2,1) calc(var(--k)*.35s + 3s) forwards}
#wrap[data-s="5"] .chip:nth-of-type(4){animation:mv1 1s cubic-bezier(.6,0,.2,1) 2.25s forwards}
@keyframes mv1{to{transform:translateX(calc((100vw - 2*var(--m))/3))}}
@keyframes mv2{from{transform:translateX(calc((100vw - 2*var(--m))/3))}to{transform:translateX(calc((100vw - 2*var(--m))*2/3));background:var(--ac);color:#fff}}
.s-out .row{position:absolute;left:var(--m);right:var(--m);bottom:16%;margin:0;display:flex;flex-wrap:wrap;align-items:center;gap:.6em;font-size:clamp(15px,1.7vw,24px);font-weight:700}
.s-out span{padding:.38em .9em;border-radius:99px;border:2px solid currentColor;opacity:0;transform:translateY(12px)}
.s-out i{font-style:normal;opacity:0}
#wrap[data-s="6"] .s-out span,#wrap[data-s="6"] .s-out i{animation:in .4s ease forwards}
${[1, 2, 3, 4, 5, 6, 7].map((n) => `#wrap[data-s="6"] .s-out .row>*:nth-child(${n}){animation-delay:${0.6 + n * 0.18}s}`).join('\n')}
`

export const { CSS, HTML, run } = build({
  accent: '#1F6FEB', accentSoft: '#DDEAFF', mark: '#B8F0DA', stage, css,
  scenes: [
    { hero: true, h: ['외운 단어가', '<em>시험장에서</em> 떠오르게'], sub: 'LexiVault — 수능 기출 문장에서 뽑아 만든 내 단어장', ms: 4200, say: '단어장: 외운 단어가 시험장에서 떠오르게' },
    { h: ['수능 기출 8년 치에서', '<em>자주 나온 순서</em>대로'], sub: '흩어진 단어를 실제 출제 빈도로 줄 세워, 먼저 알아야 할 것부터', ms: 6200, say: '기출 빈도 순서로 단어를 줄 세웁니다' },
    { tone: 'cool', h: ['뜻 하나가 아니라', '<em>기출 문장 속</em>에서'], sub: '단어가 실제 시험 지문에서 어떻게 쓰였는지 함께 익혀요', ms: 6200, say: '단어를 기출 문장과 함께 익힙니다' },
    { h: ['잊을 때쯤', '<em>다시 만나요</em>'], sub: '그냥 두면 내려가는 기억을, 알맞은 때 다시 꺼내 끌어올려요', ms: 7200, say: '잊을 때쯤 다시 복습해 기억을 끌어올립니다' },
    { tone: 'warm', h: ['처음 본 단어가', '<em>아는 단어</em>로 옮겨 가요'], sub: '내 단어가 어디쯤 있는지 칸으로 한눈에 보여요', ms: 6400, say: '처음 본 단어가 아는 단어로 옮겨 갑니다' },
    { tone: 'brand', h: ['오늘의 단어부터', '<em>한 장씩</em>'], sub: '하루 몇 분이면, 지문에서 멈추는 단어가 줄어들어요', ms: 6000, say: '오늘의 단어부터 시작해 보세요' },
  ],
})

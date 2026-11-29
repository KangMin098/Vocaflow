// apps/web/src/components/csat/flows/platform/engine.ts
// 플랫폼 대문 공용 엔진 — 기출분석 · 학습지도 대문(ref/*.generated.ts)과 같은 껍데기(#wrap · #hd · #stage · #bar · #cap "n / N")를
// 만들어 RefFlow 가 그대로 올리게 한다. 장면마다 #wrap[data-s] 가 바뀌고, 무대의 그림은 그 값에 걸린 CSS 로 움직인다.
// 제목은 줄마다 아래에서 올라오고(<em> 은 형광 밑줄이 그어짐), 동작 줄이기면 자동 재생 없이 장면만 바뀐다.
/* eslint-disable */
// @ts-nocheck

export type Scene = { h: string[]; sub: string; tone?: '' | 'warm' | 'cool' | 'brand' | 'dark'; ms?: number; hero?: boolean; say: string }
export type Spec = { scenes: Scene[]; stage: string; css: string; accent: string; accentSoft: string; mark: string }

const BASE = `
:host{--ink:#14161B;--sec:#666C77;--line:#DCDFE4;--soft:#F3F4F6;--m:clamp(20px,5vw,72px);display:block;height:100%;margin:0;position:relative;word-break:keep-all;background:#fff;color:var(--ink);font-family:var(--vf-flow-sans),system-ui,sans-serif;font-weight:500}
*{box-sizing:border-box}
#wrap{position:absolute;inset:0;display:flex;flex-direction:column;background:#fff;transition:background-color .8s,color .5s;overflow:hidden}
#wrap[data-tone=warm]{background:#FFF8F1}
#wrap[data-tone=cool]{background:#F1F6FF}
#wrap[data-tone=dark]{background:#111318;color:#fff}
#wrap[data-tone=dark] #sub{color:rgba(255,255,255,.7)}
#wrap[data-tone=brand]{background:var(--ac);color:#fff}
#wrap[data-tone=brand] #sub{color:rgba(255,255,255,.8)}
#wrap[data-tone=brand] #hd,#wrap[data-tone=dark] #hd{--mk:rgba(255,255,255,.28)}
#wrap[data-tone=brand] #bar,#wrap[data-tone=dark] #bar{border-color:rgba(255,255,255,.2)}
#wrap[data-tone=brand] #steps button i,#wrap[data-tone=dark] #steps button i{background:rgba(255,255,255,.25)}
#wrap[data-tone=brand] #steps button.done i,#wrap[data-tone=dark] #steps button.done i{background:#fff}
#hd{--mk:var(--mark);padding:clamp(18px,3.4vh,40px) var(--m) 0;min-height:clamp(110px,22vh,200px);transition:opacity .16s;position:relative;z-index:3}
#hd.out{opacity:0}
#h1{margin:0;font-size:clamp(27px,4.6vw,64px);line-height:1.16;font-weight:700;letter-spacing:-.035em}
#h1 .ln{display:block;overflow:hidden;padding-bottom:.08em}
#h1 .in{display:block;transform:translateY(108%);transition:transform .7s cubic-bezier(.2,.8,.2,1)}
#h1 .ln:nth-child(2) .in{transition-delay:.1s}#h1 .ln:nth-child(3) .in{transition-delay:.2s}
#hd.go #h1 .in{transform:none}
#h1 em{font-style:normal;background:linear-gradient(var(--mk),var(--mk)) 0 86%/0% .36em no-repeat;transition:background-size .7s cubic-bezier(.65,0,.35,1) .55s}
#hd.go #h1 em{background-size:100% .36em}
#sub{margin:.55em 0 0;font-size:clamp(15px,1.5vw,22px);color:var(--sec);opacity:0;transition:opacity .5s .5s}
#hd.go #sub{opacity:1}
#wrap.hero #hd{position:absolute;left:0;right:0;top:0;bottom:60px;display:flex;flex-direction:column;justify-content:center;padding-bottom:6vh;pointer-events:none}
#wrap.hero #h1{font-size:clamp(34px,7.2vw,108px)}
#wrap.hero #sub{font-size:clamp(16px,1.9vw,28px);margin-top:1em}
#stage{flex:1;min-height:0;position:relative;cursor:pointer;overflow:hidden}
#bar{display:flex;align-items:center;gap:14px;height:60px;padding:0 var(--m);border-top:1px solid var(--line);position:relative;z-index:4}
#play{width:44px;height:44px;border-radius:10px;border:0;background:transparent;color:inherit;cursor:pointer;display:grid;place-items:center}
#play:hover{background:rgba(0,0,0,.06)}
#play:focus-visible,#steps button:focus-visible{outline:2px solid var(--ac);outline-offset:2px}
#steps{display:flex;gap:6px;flex:1;max-width:560px}
#steps button{flex:1;height:44px;border:0;background:transparent;padding:0;cursor:pointer;display:flex;align-items:center}
#steps button i{display:block;width:100%;height:4px;border-radius:2px;background:var(--line);position:relative;overflow:hidden}
#steps button.done i{background:var(--ink)}
#steps button.now i::after{content:"";position:absolute;inset:0;background:var(--ac);transform-origin:left;transform:scaleX(0);animation:fill var(--d,6s) linear forwards}
#wrap.paused #steps button.now i::after{animation-play-state:paused}
@keyframes fill{to{transform:scaleX(1)}}
#cap{font-size:13px;color:var(--sec);font-variant-numeric:tabular-nums;min-width:42px;text-align:right}
#wrap[data-tone=brand] #cap,#wrap[data-tone=dark] #cap{color:rgba(255,255,255,.7)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sc{position:absolute;inset:0;opacity:0;pointer-events:none;transition:opacity .5s}
@media (prefers-reduced-motion:reduce){*{transition-duration:.01s!important;animation-duration:.01s!important;animation-iteration-count:1!important}}
`

function runWith(S, document, window, addEventListener, requestAnimationFrame, setTimeout, clearTimeout) {
const W = document.querySelector('#wrap'), hd = document.querySelector('#hd'), h1 = document.querySelector('#h1'), sub = document.querySelector('#sub');
const steps = document.querySelector('#steps'), cap = document.querySelector('#cap'), live = document.querySelector('#live'), play = document.querySelector('#play'), stage = document.querySelector('#stage');
const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let i = -1, playing = !reduce, timer = 0, swap = 0;
const btns = S.map((sc, n) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', (n + 1) + '번째 장면'); b.appendChild(document.createElement('i')); b.addEventListener('click', (e) => { e.stopPropagation(); go(n) }); steps.appendChild(b); return b });
function icon() { play.setAttribute('aria-label', playing ? '멈춤' : '재생'); play.querySelector('#icoPause').style.display = playing ? '' : 'none'; play.querySelector('#icoPlay').style.display = playing ? 'none' : ''; W.classList.toggle('paused', !playing) }
function sched() { clearTimeout(timer); if (!playing || i >= S.length - 1) return; timer = setTimeout(() => go(i + 1), S[i].ms || 6000) }
function go(n) {
  if (n < 0 || n >= S.length) return;
  i = n; const sc = S[n];
  hd.classList.remove('go'); hd.classList.add('out');
  clearTimeout(swap);
  swap = setTimeout(() => {
    h1.innerHTML = sc.h.map((l) => '<span class="ln"><span class="in">' + l + '</span></span>').join('');
    sub.textContent = sc.sub;
    hd.classList.remove('out');
    requestAnimationFrame(() => requestAnimationFrame(() => hd.classList.add('go')));
  }, 170);
  W.dataset.s = String(n + 1); W.dataset.tone = sc.tone || ''; W.classList.toggle('hero', !!sc.hero);
  btns.forEach((b, k) => { b.className = k < n ? 'done' : k === n ? 'now' : ''; b.style.setProperty('--d', (sc.ms || 6000) + 'ms'); const f = b.querySelector('i'); const c = f.cloneNode(false); b.replaceChild(c, f) });
  cap.textContent = (n + 1) + ' / ' + S.length;
  live.textContent = sc.say;
  if (n === S.length - 1) { playing = false; icon() }
  sched();
}
play.addEventListener('click', (e) => { e.stopPropagation(); if (i >= S.length - 1) { playing = true; icon(); go(0); return } playing = !playing; icon(); sched() });
stage.addEventListener('click', () => { if (i < S.length - 1) go(i + 1) });
addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1) });
icon(); go(0);
}

export function build(spec: Spec) {
  const CSS = `${BASE}\n:host{--ac:${spec.accent};--acs:${spec.accentSoft};--mark:${spec.mark}}\n${spec.css}`
  const HTML = `<div id="wrap" data-s="1">
  <header id="hd"><h1 id="h1"></h1><p id="sub"></p></header>
  <div id="stage" aria-hidden="true">${spec.stage}</div>
  <div id="bar">
    <button id="play" type="button" aria-label="멈춤"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><g id="icoPause"><rect x="4" y="3" width="3.4" height="12" rx="1" fill="currentColor"/><rect x="10.6" y="3" width="3.4" height="12" rx="1" fill="currentColor"/></g><path id="icoPlay" d="M5 3l10 6-10 6z" fill="currentColor" style="display:none"/></svg></button>
    <div id="steps"></div>
    <div id="cap"></div>
  </div>
</div>
<p class="sr" id="live" aria-live="polite"></p>`
  function run(document, window, addEventListener, requestAnimationFrame, setTimeout, clearTimeout) { runWith(spec.scenes, document, window, addEventListener, requestAnimationFrame, setTimeout, clearTimeout) }
  return { CSS, HTML, run }
}

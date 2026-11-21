// Vocaflow reader sample — a book spread: line-art page on the left (line-art-animation, MIT),
// the existing study environment on the right (sentence dots, highlight, vocab, player bar).
import { el, inkDefs, run, f } from '../lib/ink.ts';
import { palette, applyPalette, rgb } from '../lib/daynight.ts';
import { pointerWind, ease } from '../lib/motion.ts';
import { W, H, GROUND, buildStreet, buildLab, buildBaker } from './sets.ts';
import { createMan } from './figures.ts';
import { SPEC, PAGES, VOCAB } from './spec.ts';

const $ = (id: string) => document.getElementById(id)!;
const VW = 640; // visible width of the illustration (4:3 page)
let artOn = false;

// ================================================================= stage (left page)
const svg = el('svg', { viewBox: `${(W - VW) / 2} 0 ${VW} ${H}`, role: 'img', 'aria-label': 'Line-art illustration' });
$('art').prepend(svg);
const ink = inkDefs(svg, 'k');
const defs = ink.defs;
const skyG = el('linearGradient', { id: 'k-sky', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
const sTop = el('stop', { offset: 0 }, skyG), sBot = el('stop', { offset: 1 }, skyG);
el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: 'url(#k-sky)' }, svg);
const cam = el('g', {}, svg);
const skyL = el('g', {}, cam);
const scene = el('g', { filter: ink.filter }, cam);
const mk = (p: Element, a: any = {}) => el('g', a, p);
let L: any, glowL: any = null;
function freshLayers() {
  skyL.innerHTML = ''; scene.innerHTML = '';
  L = { defs, sky: mk(skyL), far: mk(scene), back: mk(scene), houses: mk(scene), front: mk(scene), fog: mk(scene, { style: 'pointer-events:none' }), walkers: mk(scene) };
  if (glowL) glowL.remove();
  glowL = mk(cam, { style: 'mix-blend-mode:screen;pointer-events:none' });
  L.glow = glowL;
}
const wind = pointerWind(svg, 0.25);

const S: any = { scene: null, set: null, actors: {}, line: -1, page: -1, playing: false, lights: 0, tau: 0.31, tauTo: 0.31,
  cam: { x: W / 2, y: H / 2, z: 1 }, camFrom: null, camTo: null, camT0: 0, queue: [], lineT0: 0, charIdx: 0, boundary: false, token: 0,
  mode: 'all', engine: 'browser', saved: new Set<string>(), echo: 0 };
let T = 0;
const pageOf = (i: number) => PAGES.findIndex((p) => p.includes(i));

function enterScene(name: string) {
  const sc = SPEC.scenes[name];
  freshLayers();
  S.scene = name; S.lights = 0; S.tau = S.tauTo = sc.tau;
  S.set = sc.set === 'street' ? buildStreet(L) : sc.set === 'lab' ? buildLab(L) : buildBaker(L);
  S.actors = {};
  for (const [id, a] of Object.entries<any>(sc.actors)) {
    const m = createMan(L.walkers, id, { x: a.x, dir: a.dir, pose: a.pose ?? 'stand', y: GROUND } as any);
    if (a.holding) m.holding = true;
    S.actors[id] = m;
  }
  S.cam = { ...(sc.cam || { x: W / 2, y: H / 2, z: 1 }) }; S.camTo = null;
  $('artTitle').textContent = sc.title;
}
function act(a: any[], instant: boolean) {
  const [who, verb, val, , after] = a;
  if (who === '@') { if (verb === 'lights') S.lights = val; return; }
  const m = S.actors[who]; if (!m) return;
  if (verb === 'walk') instant ? m.snapTo(val, after) : m.walkTo(val, after);
  if (verb === 'pose') m.pose = val;
  if (verb === 'face') m.face(val);
  if (verb === 'hold') m.holding = val;
  if (verb === 'jump' && !instant) m.jump(T);
  if (verb === 'tip' && !instant) m.tipT = T;
  if (verb === 'vanish') { m.g.style.transition = instant ? '' : 'opacity .8s'; m.g.style.opacity = '0'; }
}
function faceEachOther() {
  const ids = Object.keys(S.actors);
  for (const id of ids) {
    const a = S.actors[id]; if (a.target !== null || a.g.style.opacity === '0') continue;
    let near: any = null, d = 1e9;
    for (const o of ids) if (o !== id) { const dd = Math.abs(S.actors[o].x - a.x); if (dd < d) { d = dd; near = S.actors[o]; } }
    if (near && d < 170 && d > 2 && a.x > 0 && a.x < W) a.dir = near.x > a.x ? 1 : -1;
  }
}
function gotoLine(i: number, play: boolean, force = false) {
  const ln = SPEC.lines[i];
  if (force || S.scene !== ln.s || i <= S.line) {
    enterScene(ln.s);
    for (let k = 0; k < i; k++) if (SPEC.lines[k].s === ln.s) {
      (SPEC.lines[k].do || []).forEach((a: any) => act(a, true));
      if (SPEC.lines[k].cam) S.cam = { ...SPEC.lines[k].cam };
      if (SPEC.lines[k].tau) S.tau = S.tauTo = SPEC.lines[k].tau;
    }
    faceEachOther();
  }
  S.line = i; S.lineT0 = T; S.charIdx = 0; S.boundary = false;
  S.queue = (ln.do || []).map((a: any) => ({ a, at: T + (a[3] || 0) }));
  if (ln.tau) S.tauTo = ln.tau;
  const target = ln.cam || SPEC.scenes[ln.s].cam || { x: W / 2, y: H / 2, z: 1 };
  S.camFrom = { ...S.cam }; S.camTo = target; S.camT0 = T;
  S.page = pageOf(i);
  markCurrent();
  if (play) speak(i);
}

// ================================================================= right page: text, highlight, vocab
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function wordHTML(lineIdx: number, text: string) {
  const out: string[] = []; const re = /\S+/g; let m;
  while ((m = re.exec(text))) {
    const key = m[0].toLowerCase().replace(/[^a-z']/g, '');
    const v = VOCAB[key];
    const cls = 'w' + (v ? ' voc' + (S.saved.has(key) ? ' saved' : '') : '');
    out.push(`<span class="${cls}" data-i="${m.index}"${v ? ` data-v="${key}"` : ''}>${esc(m[0])}</span>`);
  }
  return out.join(' ');
}
function renderAll() {
  $('pageText').innerHTML = PAGES.map((lines) => `<p class="para">${lines.map((i) => `<span class="sent" data-line="${i}"><i class="dot"></i><span class="en">${wordHTML(i, SPEC.lines[i].en)}</span><span class="ko">${esc(SPEC.lines[i].ko)}</span></span>`).join(' ')}</p>`).join('');
}
function markCurrent() {
  document.querySelectorAll<HTMLElement>('#pageText .sent').forEach((s) => {
    const on = +s.dataset.line! === S.line;
    s.classList.toggle('cur', on);
    if (!on) s.querySelectorAll('.w').forEach((w) => w.classList.remove('now', 'done'));
  });
  const cur = document.querySelector('#pageText .sent.cur') as HTMLElement | null;
  if (cur && S.playing) { const r = cur.getBoundingClientRect(); if (r.top < 140 || r.bottom > innerHeight - 150) cur.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  ($('progFill') as HTMLElement).style.width = `${((S.line + 1) / SPEC.lines.length) * 100}%`;
  $('progNum').textContent = `${S.line + 1} / ${SPEC.lines.length}`;
}
function paintWords(ci: number) {
  const cur = document.querySelector('#pageText .sent.cur .en'); if (!cur) return;
  const ws = cur.children; let k0 = -1;
  for (let k = 0; k < ws.length; k++) if (+(ws[k] as HTMLElement).dataset.i! <= ci) k0 = k;
  for (let k = 0; k < ws.length; k++) { ws[k].classList.toggle('done', k < k0); ws[k].classList.toggle('now', k === k0); }
}

// ================================================================= narration
const synth: SpeechSynthesis | null = (window as any).speechSynthesis || null;
let VOICES: SpeechSynthesisVoice[] = [], utterRef: any = null;
function loadVoices() {
  if (!synth) return;
  VOICES = synth.getVoices().filter((v) => /^en(-|_)/i.test(v.lang));
  const rank = (v: SpeechSynthesisVoice) => (/natural/i.test(v.name) ? 0 : /online/i.test(v.name) ? 1 : /google/i.test(v.name) ? 2 : 3)
    + (/en-gb/i.test(v.lang) ? -0.6 : 0) + (/ryan|thomas|guy|andrew|brian|christopher|daniel|george|male/i.test(v.name) ? -0.4 : 0);
  VOICES.sort((a, b) => rank(a) - rank(b));
  const sel = $('voice') as HTMLSelectElement, prev = sel.value;
  sel.innerHTML = VOICES.map((v, i) => `<option value="${i}">${v.name.replace(/Microsoft |Online |\(Natural\)/g, '').trim()}</option>`).join('') + '<option value="silent">무음(자막만)</option>';
  if (prev) sel.value = prev;
}
if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; } else $('voice').innerHTML = '<option value="silent">무음(자막만)</option>';
const RATES = [0.8, 0.9, 1, 1.15, 1.25];
let rateI = 2;
const rate = () => RATES[rateI];
function speak(i: number) {
  const tok = ++S.token, ln = SPEC.lines[i], vsel = ($('voice') as HTMLSelectElement).value;
  const done = () => { if (tok === S.token && S.playing) afterLine(tok); };
  if (!synth || vsel === 'silent' || !VOICES.length) { setTimeout(done, ((ln.en.split(/\s+/).length * 0.38 + 0.8) / rate()) * 1000); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(ln.en);
  u.voice = VOICES[+vsel] || VOICES[0]; u.lang = u.voice.lang; u.rate = rate();
  u.onboundary = (e) => { if (tok !== S.token) return; if (e.name && e.name !== 'word') return; S.boundary = true; S.charIdx = e.charIndex; };
  u.onend = () => setTimeout(done, 380);
  utterRef = u; synth.speak(u);
}
// 문장 / 단락 / 전체 / 따라하기
function afterLine(tok: number) {
  const i = S.line, last = i + 1 >= SPEC.lines.length;
  paintWords(1e9);
  if (S.mode === 'repeat') {
    const secs = (SPEC.lines[i].en.split(/\s+/).length * 0.42 + 1) / rate();
    S.echo = T + secs; $('echo').hidden = false; ($('echoBar') as HTMLElement).style.animationDuration = `${secs}s`;
    ($('echoBar') as HTMLElement).classList.remove('run'); void ($('echoBar') as HTMLElement).offsetWidth; ($('echoBar') as HTMLElement).classList.add('run');
    setTimeout(() => { $('echo').hidden = true; if (tok === S.token && S.playing) { if (last) return stop(true); advance(); } }, secs * 1000);
    return;
  }
  if (last) return stop(true);
  if (S.mode === 'sentence') { stop(); S.resume = i + 1; return; }
  if (S.mode === 'page' && pageOf(i + 1) !== pageOf(i)) { stop(); S.resume = i + 1; return; }
  advance();
}
function advance() {
  const nx = S.line + 1;
  if (SPEC.lines[nx].s !== S.scene && artOn) {
    svg.classList.add('fade');
    setTimeout(() => { if (!S.playing) { svg.classList.remove('fade'); return; } gotoLine(nx, true); svg.classList.remove('fade'); }, 600);
  } else gotoLine(nx, true);
}
function play(from: number, force = false) {
  S.playing = true; S.resume = null; $('playBtn').classList.add('on'); $('playBtn').setAttribute('aria-label', '일시정지');
  gotoLine(from, true, force);
}
function stop(ended = false) {
  S.playing = false; S.token++; if (synth) synth.cancel();
  $('echo').hidden = true;
  $('playBtn').classList.remove('on'); $('playBtn').setAttribute('aria-label', '재생');
  if (ended) S.resume = 0;
}

// ================================================================= frame
run((t, dt) => {
  T = t; dt = dt || 1 / 60;
  wind.step(t);
  S.queue = S.queue.filter((q: any) => { if (T >= q.at) { act(q.a, false); return false; } return true; });
  S.tau += (S.tauTo - S.tau) * Math.min(1, dt * 0.6);
  const P = palette(S.tau);
  applyPalette(svg as SVGSVGElement, P);
  sTop.setAttribute('stop-color', rgb(P.top)); sBot.setAttribute('stop-color', rgb(P.bottom));
  if (S.camTo) {
    const k = Math.min(1, (T - S.camT0) / 1.4), e = ease(k), A = S.camFrom, B = S.camTo;
    S.cam = { x: A.x + (B.x - A.x) * e, y: A.y + (B.y - A.y) * e, z: A.z + (B.z - A.z) * e };
    if (k >= 1) S.camTo = null;
  }
  const c = S.cam, hw = VW / 2 / c.z, hh = H / 2 / c.z;
  const cx = Math.min(W - hw, Math.max(hw, c.x)), cy = Math.min(H - hh, Math.max(hh, c.y));
  cam.setAttribute('transform', `translate(${W / 2} ${H / 2}) scale(${f(c.z)}) translate(${f(-cx)} ${f(-cy)})`);
  if (!artOn) { if (S.playing && S.line >= 0 && !(S.mode === 'repeat' && T < S.echo)) paintWords(S.boundary ? S.charIdx : (T - S.lineT0 - 0.15) * 14.5 * rate()); return; }
  if (S.set) S.set.update(t, dt, P, wind.value, S);
  let stopped = false;
  for (const m of Object.values<any>(S.actors)) { const was = m.target; m.draw(t, dt, P, wind.value); if (was !== null && m.target === null) stopped = true; }
  if (stopped) faceEachOther();
  if (S.playing && S.line >= 0 && !(S.mode === 'repeat' && T < S.echo)) paintWords(S.boundary ? S.charIdx : (T - S.lineT0 - 0.15) * 14.5 * rate());
});

// ================================================================= controls
$('pageText').addEventListener('click', (e) => {
  const tEl = e.target as HTMLElement;
  const v = tEl.closest('.voc') as HTMLElement | null;
  if (v) { showVocab(v); return; }
  const s = tEl.closest('.sent') as HTMLElement | null;
  if (s) { stop(); play(+s.dataset.line!, true); }
});
$('playBtn').onclick = () => {
  if (S.playing) { stop(); S.resume = S.line; return; }
  play(S.resume ?? Math.max(0, S.line), true);
};
$('prevLine').onclick = () => { const i = Math.max(0, S.line - 1); stop(); play(i, true); };
$('nextLine').onclick = () => { const i = Math.min(SPEC.lines.length - 1, S.line + 1); stop(); play(i, true); };
document.querySelectorAll<HTMLElement>('#modes button').forEach((b) => b.onclick = () => {
  S.mode = b.dataset.m; document.querySelectorAll('#modes button').forEach((x) => x.classList.toggle('on', x === b));
});
$('rateBtn').onclick = () => { rateI = (rateI + 1) % RATES.length; $('rateBtn').textContent = `${RATES[rateI]}x`; if (S.playing) speak(S.line); };
$('voice').onchange = () => { if (S.playing) speak(S.line); };
document.querySelectorAll<HTMLElement>('#engine button').forEach((b) => b.onclick = () => {
  if (b.dataset.e === 'native') { toast('원어민 성우 음성은 실서비스에서 사전 생성 오디오로 연결돼요 (샘플 미포함)'); return; }
});
$('koBtn').onclick = () => { const on = !document.body.classList.contains('show-ko'); document.body.classList.toggle('show-ko', on); $('koBtn').classList.toggle('on', on); };
$('closeBar').onclick = () => { stop(); };
function setArt(on: boolean) {
  artOn = on; document.body.classList.toggle('art-on', on);
  document.querySelectorAll('.artToggle').forEach((b) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  try { localStorage.setItem('vf-lineart', on ? '1' : '0'); } catch (e) { /* storage unavailable */ }
  if (on && S.line >= 0) { const keep = S.playing; if (!keep) { gotoLine(S.line, false, true); S.queue = []; } }
  setTimeout(() => (document.querySelector('#pageText .sent.cur') as HTMLElement | null)?.scrollIntoView({ block: 'center' }), 60);
}
document.querySelectorAll<HTMLElement>('.artToggle').forEach((b) => b.onclick = () => setArt(!artOn));

// vocab popover
function showVocab(v: HTMLElement) {
  const key = v.dataset.v!, d = VOCAB[key], pop = $('vpop');
  pop.innerHTML = `<div class="vw">${key}<span>${d.pos}</span></div><div class="vk">${d.ko}</div><div class="va"><button id="vSay">🔊 발음</button><button id="vSave" class="${S.saved.has(key) ? 'on' : ''}">${S.saved.has(key) ? '✓ 단어장에 있음' : '+ 단어장에 추가'}</button></div>`;
  const r = v.getBoundingClientRect(), host = $('book').getBoundingClientRect();
  pop.style.left = `${Math.min(r.left - host.left, host.width - 230)}px`; pop.style.top = `${r.bottom - host.top + 8}px`;
  pop.hidden = false;
  $('vSay').onclick = () => { if (!synth) return; const u = new SpeechSynthesisUtterance(key); const vv = VOICES[+($('voice') as HTMLSelectElement).value] || VOICES[0]; if (vv) { u.voice = vv; u.lang = vv.lang; } synth.speak(u); };
  $('vSave').onclick = () => {
    S.saved.has(key) ? S.saved.delete(key) : S.saved.add(key);
    document.querySelectorAll(`.voc[data-v="${key}"]`).forEach((n) => n.classList.toggle('saved', S.saved.has(key)));
    $('wordCount').textContent = `${S.saved.size}/${Object.keys(VOCAB).length}`;
    showVocab(v);
  };
}
document.addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest('#vpop, .voc')) $('vpop').hidden = true; });
let toastT: any;
function toast(msg: string) { const n = $('toast'); n.textContent = msg; n.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (n.hidden = true), 2600); }
$('wordCount').textContent = `0/${Object.keys(VOCAB).length}`;

// first frame
renderAll();
enterScene("street"); gotoLine(0, false, true); S.queue = []; S.resume = 0;
let pref = location.hash === '#lineart';
try { if (localStorage.getItem('vf-lineart') === '1') pref = true; } catch (e) { /* storage unavailable */ }
setArt(pref);
(window as any).__vf = { S, gotoLine, SPEC, setArt };

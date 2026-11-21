// Vocaflow read-along sample: a scene spec (per book) drives line-art scenes,
// narration and word highlighting. Library: line-art-animation (MIT).
import { el, inkDefs, run, f } from '../lib/ink.ts';
import { palette, applyPalette, rgb } from '../lib/daynight.ts';
import { pointerWind, ease } from '../lib/motion.ts';
import { W, H, GROUND, buildStreet, buildLab, buildBaker } from './sets.ts';
import { createMan } from './figures.ts';

// ================================================================= 1) the per-book spec
const SPEC: any = {
  book: 'A Study in Scarlet — LCP adapted, B1',
  scenes: {
    street: { title: 'London, 1881', set: 'street', tau: 0.31, cam: { x: 360, y: 330, z: 1.5 }, actors: { watson: { x: 30, dir: 1, pose: 'stand' }, stamford: { x: 1010, dir: -1 } } },
    lab:    { title: "St Bart's Hospital — the chemistry lab", set: 'lab', tau: 0.5, cam: { x: 310, y: 330, z: 1.5 }, actors: { holmes: { x: 440, dir: -1, pose: 'hold', holding: true }, watson: { x: -40, dir: 1 }, stamford: { x: -110, dir: 1 } } },
    baker:  { title: '221B Baker Street', set: 'baker', tau: 0.735, cam: { x: 400, y: 320, z: 1.35 }, actors: { watson: { x: -40, dir: 1 }, holmes: { x: -110, dir: 1 } } },
  },
  lines: [
    { s: 'street', en: 'London, 1881. Dr. John Watson came home from the war, tired and alone.', ko: '1881년 런던. 존 왓슨 박사는 전쟁에서 돌아왔다. 지치고 외로운 몸으로.',
      do: [['watson', 'walk', 330, 0, 'pocket']], cam: { x: 480, y: 240, z: 1 } },
    { s: 'street', en: 'He had little money and no friends in the big, grey city.', ko: '크고 잿빛인 도시에서 그는 돈도 거의 없었고 친구도 없었다.', do: [], cam: { x: 330, y: 340, z: 1.7 } },
    { s: 'street', en: 'One foggy morning, someone called his name in the street.', ko: '안개 낀 어느 아침, 누군가 길에서 그의 이름을 불렀다.',
      do: [['stamford', 'walk', 540, 0.2, 'wave'], ['watson', 'pose', 'stand', 0.8]], cam: { x: 440, y: 320, z: 1.4 } },
    { s: 'street', en: 'It was Stamford, an old friend from the hospital.', ko: '병원 시절의 옛 친구 스탬퍼드였다.',
      do: [['watson', 'tip', 0, 0.1], ['stamford', 'walk', 400, 0.3, 'shake'], ['watson', 'pose', 'shake', 2.6]], cam: { x: 368, y: 345, z: 1.95 } },
    { s: 'street', en: '“I need a cheap room,” said Watson.', ko: '“싼 방이 필요해.” 왓슨이 말했다.',
      do: [['watson', 'pose', 'talk'], ['stamford', 'pose', 'pocket']], cam: { x: 368, y: 345, z: 1.95 } },
    { s: 'street', en: 'Stamford smiled. “I know a man who needs a roommate.”', ko: '스탬퍼드가 웃었다. “룸메이트를 구하는 사람을 한 명 알아.”',
      do: [['stamford', 'pose', 'talk'], ['watson', 'pose', 'pocket']], cam: { x: 368, y: 345, z: 1.95 } },

    { s: 'lab', en: 'The man was in a chemistry lab, bent over his test tubes.', ko: '그 남자는 화학 실험실에서 시험관 위로 몸을 숙이고 있었다.',
      do: [['watson', 'walk', 240, 0.6], ['stamford', 'walk', 170, 0.6, 'pocket']] },
    { s: 'lab', en: 'Suddenly he jumped up. “I’ve found it! I’ve found it!”', ko: '갑자기 그가 벌떡 일어났다. “찾았어! 찾았다고!”',
      do: [['holmes', 'hold', false], ['holmes', 'pose', 'up'], ['holmes', 'jump', 0, 0.15], ['holmes', 'jump', 0, 0.75]] },
    { s: 'lab', en: 'Then he turned and shook Watson’s hand.', ko: '그러고는 돌아서서 왓슨과 악수했다.',
      do: [['holmes', 'walk', 296, 0, 'shake'], ['watson', 'pose', 'shake', 2.2]] },
    { s: 'lab', en: '“You have been in Afghanistan, I see,” he said.', ko: '“아프가니스탄에 다녀오셨군요.” 그가 말했다.',
      do: [['holmes', 'pose', 'point'], ['watson', 'pose', 'stand']], cam: { x: 268, y: 350, z: 2.05 } },
    { s: 'lab', en: 'Watson’s mouth fell open. “How did you know that?”', ko: '왓슨은 입이 떡 벌어졌다. “그걸 어떻게 아셨죠?”',
      do: [['watson', 'pose', 'surprised'], ['holmes', 'pose', 'pocket', 0.4]], cam: { x: 268, y: 350, z: 2.05 } },
    { s: 'lab', en: 'The man only smiled. His name was Sherlock Holmes.', ko: '그 남자는 그저 미소 지었다. 그의 이름은 셜록 홈스였다.',
      do: [['watson', 'pose', 'stand'], ['holmes', 'tip', 0, 0.9]], cam: { x: 320, y: 330, z: 1.6 } },

    { s: 'baker', en: 'A few days later, the two men moved into rooms at 221B Baker Street.', ko: '며칠 뒤, 두 사람은 베이커가 221B번지의 방으로 이사했다.',
      do: [['watson', 'walk', 445], ['holmes', 'walk', 340, 0.5]] },
    { s: 'baker', en: 'That night, the lamp in their window burned late.', ko: '그날 밤, 그들의 창가 등불은 늦게까지 타올랐다.', tau: 0.93,
      do: [['holmes', 'walk', 400, 0], ['watson', 'face', -1, 0.4], ['holmes', 'vanish', 0, 2.2], ['watson', 'walk', 400, 2.4], ['watson', 'vanish', 0, 3.6], ['@', 'lights', 1, 3.8]], cam: { x: 420, y: 300, z: 1.5 } },
    { s: 'baker', en: 'Their adventures were about to begin.', ko: '그들의 모험이 이제 막 시작되려 하고 있었다.', tau: 0.95,
      do: [['@', 'lights', 2, 0.4]], cam: { x: 390, y: 280, z: 1.45 } },
  ],
};

// ================================================================= 2) the stage
const $ = (id: string) => document.getElementById(id)!;
const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Line-art scene' });
$('stage').prepend(svg);
const ink = inkDefs(svg, 'k');
const defs = ink.defs;
const skyG = el('linearGradient', { id: 'k-sky', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
const sTop = el('stop', { offset: 0 }, skyG), sBot = el('stop', { offset: 1 }, skyG);
el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: 'url(#k-sky)' }, svg);
const cam = el('g', {}, svg);
const skyL = el('g', {}, cam);
const scene = el('g', { filter: ink.filter }, cam);
const mk = (p: Element, a: any = {}) => el('g', a, p);
let L: any;
function freshLayers() {
  skyL.innerHTML = ''; scene.innerHTML = '';
  L = { defs, sky: mk(skyL), far: mk(scene), back: mk(scene), houses: mk(scene), front: mk(scene), fog: mk(scene, { style: 'pointer-events:none' }), walkers: mk(scene) };
  if (glowL) glowL.remove();
  glowL = mk(cam, { style: 'mix-blend-mode:screen;pointer-events:none' });
  L.glow = glowL;
}
let glowL: any = null;
const wind = pointerWind(svg, 0.25);

// ================================================================= 3) state + actions
const S: any = { scene: null, set: null, actors: {}, line: -1, playing: false, lights: 0, tau: 0.31, tauTo: 0.31,
  cam: { x: W / 2, y: H / 2, z: 1 }, camFrom: null, camTo: null, camT0: 0, queue: [], lineT0: 0, charIdx: 0, boundary: false, token: 0 };
let T = 0;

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
  $('sceneTitle').textContent = sc.title;
  $('specView').textContent = JSON.stringify({ scene: { [name]: sc }, lines: SPEC.lines.filter((l: any) => l.s === name).map(({ en, do: d, cam, tau }: any) => ({ en, do: d, ...(cam ? { cam } : {}), ...(tau ? { tau } : {}) })) }, null, 1);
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
  renderText();
  if (play) speak(i);
}

// ================================================================= 4) text + highlight
function renderText() {
  const ln = SPEC.lines[S.line];
  const ws: string[] = []; const re = /\S+/g; let m;
  while ((m = re.exec(ln.en))) ws.push(`<span class="w todo" data-i="${m.index}">${m[0]}</span>`);
  $('en').innerHTML = ws.join(' ');
  $('ko').textContent = ln.ko;
  document.querySelectorAll('#list li').forEach((li, k) => li.classList.toggle('cur', k === S.line));
  ($('bar') as HTMLElement).style.width = `${(S.line / SPEC.lines.length) * 100}%`;
}
function paintWords(ci: number) {
  const ws = $('en').children; let cur = -1;
  for (let k = 0; k < ws.length; k++) if (+(ws[k] as HTMLElement).dataset.i! <= ci) cur = k;
  for (let k = 0; k < ws.length; k++) ws[k].className = 'w ' + (k < cur ? 'done' : k === cur ? 'now' : 'todo');
}

// ================================================================= 5) narration
// sample: the browser's TTS (Edge → Microsoft Natural voices). Production: a
// pre-rendered Opus file + word timestamps, with audio.currentTime as the clock.
const synth: SpeechSynthesis | null = (window as any).speechSynthesis || null;
let VOICES: SpeechSynthesisVoice[] = [], utterRef: any = null;
function loadVoices() {
  if (!synth) return;
  VOICES = synth.getVoices().filter((v) => /^en(-|_)/i.test(v.lang));
  const rank = (v: SpeechSynthesisVoice) => (/natural/i.test(v.name) ? 0 : /online/i.test(v.name) ? 1 : /google/i.test(v.name) ? 2 : /en-gb/i.test(v.lang) ? 2.5 : 3)
    + (/en-gb/i.test(v.lang) ? -0.6 : 0) + (/ryan|thomas|guy|andrew|brian|christopher|daniel|george|male/i.test(v.name) ? -0.4 : 0);
  VOICES.sort((a, b) => rank(a) - rank(b));
  const sel = $('voice') as HTMLSelectElement, prev = sel.value;
  sel.innerHTML = VOICES.map((v, i) => `<option value="${i}">${v.name.replace(/Microsoft |Online |\(Natural\)/g, '').trim()} · ${v.lang}</option>`).join('') + '<option value="silent">무음(자막만)</option>';
  if (prev) sel.value = prev;
}
if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; } else $('voice').innerHTML = '<option value="silent">무음(자막만)</option>';
const rate = () => +($('rate') as HTMLSelectElement).value;
function speak(i: number) {
  const tok = ++S.token, ln = SPEC.lines[i], vsel = ($('voice') as HTMLSelectElement).value;
  if (!synth || vsel === 'silent' || !VOICES.length) {
    const dur = (ln.en.split(/\s+/).length * 0.38 + 0.8) / rate();
    setTimeout(() => { if (tok === S.token && S.playing) next(); }, dur * 1000);
    return;
  }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(ln.en);
  u.voice = VOICES[+vsel] || VOICES[0]; u.lang = u.voice.lang; u.rate = rate();
  u.onboundary = (e) => { if (tok !== S.token) return; if (e.name && e.name !== 'word') return; S.boundary = true; S.charIdx = e.charIndex; };
  u.onend = () => { if (tok === S.token && S.playing) setTimeout(() => { if (tok === S.token && S.playing) next(); }, 450); };
  utterRef = u; synth.speak(u);
}
function next() {
  if (S.line + 1 >= SPEC.lines.length) { setTimeout(() => stop(true), 2500); return; }
  if (SPEC.lines[S.line + 1].s !== S.scene) {
    svg.classList.add('fade');
    setTimeout(() => { if (!S.playing) { svg.classList.remove('fade'); return; } gotoLine(S.line + 1, true); svg.classList.remove('fade'); }, 600);
  } else gotoLine(S.line + 1, true);
}
function play(from: number, force = false) {
  S.playing = true; ($('bigplay') as HTMLElement).hidden = true; $('play').textContent = '❚❚ 일시정지';
  gotoLine(from, true, force);
}
function stop(ended = false) {
  S.playing = false; S.token++; if (synth) synth.cancel();
  $('play').textContent = ended ? '▶ 다시 보기' : '▶ 재생';
  if (ended) { ($('bar') as HTMLElement).style.width = '100%'; paintWords(1e9); }
}

// ================================================================= 6) frame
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
  const c = S.cam;
  // keep the frame inside the drawing when zoomed
  const hw = W / 2 / c.z, hh = H / 2 / c.z;
  const cx = Math.min(W - hw, Math.max(hw, c.x)), cy = Math.min(H - hh, Math.max(hh, c.y));
  cam.setAttribute('transform', `translate(${W / 2} ${H / 2}) scale(${f(c.z)}) translate(${f(-cx)} ${f(-cy)})`);
  if (S.set) S.set.update(t, dt, P, wind.value, S);
  let stopped = false;
  for (const m of Object.values<any>(S.actors)) { const was = m.target; m.draw(t, dt, P, wind.value); if (was !== null && m.target === null) stopped = true; }
  if (stopped) faceEachOther();
  if (S.playing && S.line >= 0) paintWords(S.boundary ? S.charIdx : (T - S.lineT0 - 0.15) * 14.5 * rate());
});

// ================================================================= 7) UI
$('list').innerHTML = SPEC.lines.map((l: any, i: number) => {
  const first = i === 0 || SPEC.lines[i - 1].s !== l.s;
  return `<li data-i="${i}">${first ? `<span class="sc">${SPEC.scenes[l.s].title}</span>` : ''}${l.en}</li>`;
}).join('');
$('list').addEventListener('click', (e) => { const li = (e.target as HTMLElement).closest('li'); if (li) play(+(li as HTMLElement).dataset.i!, true); });
$('play').onclick = () => { if (S.playing) { stop(); return; } if (S.line < 0 || $('play').textContent!.includes('다시')) play(0, true); else play(S.line, true); };
$('bigplay').onclick = () => play(0, true);
$('restart').onclick = () => { stop(); play(0, true); };
$('rate').onchange = () => { if (S.playing) speak(S.line); };
$('voice').onchange = () => { if (S.playing) speak(S.line); };
$('kobtn').onclick = () => { const on = $('kobtn').getAttribute('aria-pressed') !== 'true'; $('kobtn').setAttribute('aria-pressed', String(on)); $('subtitle').classList.toggle('hide-ko', !on); };

enterScene('street'); S.line = 0; renderText(); paintWords(-1); S.line = -1;
(window as any).__vf = { S, gotoLine, SPEC };
setTimeout(() => {
  const total = new Blob([document.documentElement.outerHTML]).size;
  const spec = new Blob([JSON.stringify(SPEC)]).size;
  const words = SPEC.lines.reduce((n: number, l: any) => n + l.en.split(/\s+/).length, 0);
  const secs = Math.round(words * 0.42), opus = Math.round((secs * 32000) / 8 / 1024);
  $('meter').innerHTML = `<div>페이지 전체(엔진+에셋+스펙) <b>${(total / 1024).toFixed(0)} KB</b></div><div>이 책의 장면 스펙 <b>${(spec / 1024).toFixed(1)} KB</b></div><div>실서비스 오디오 추정(Opus 32kbps, ${secs}초) <b>≈ ${opus} KB</b></div>`;
}, 300);

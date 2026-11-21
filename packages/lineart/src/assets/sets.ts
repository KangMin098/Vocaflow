// packages/lineart/src/assets/sets.ts
// 원본: line-art-animation Sherlock 샘플 세트(MIT © 2026 JDhruv14 — packages/lineart/NOTICE). 앞부분(street · lab · baker)은 원본 그대로,
// 뒤의 harbour · frontier · ward · bar 는 시드 챕터(A Study in Scarlet 1장)용 Vocaflow 추가다. SETS 가 registry.SET_IDS 와 1:1.
// Scenery for the Sherlock sample: Victorian London elevations, a chemistry lab,
// Baker Street at night. Drawn once per scene; live parts are returned for update().
import { el, pen, shape, blot, paint, f, PEN, PAPER } from '../lib/ink';
import { seeded, pendulum, clamp, lerp, smooth } from '../lib/motion';
import { rgb, mix, toRGB, nightTint } from '../lib/daynight';

export const W = 960, H = 480;
export const BASE = 404;     // house fronts meet the pavement
export const GROUND = 438;   // figures' feet
export const SP = PEN * 1.02; // scene pen
const SERIF = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
const WARM = toRGB('#ffd38a'), WARM2 = toRGB('#f2a650');

const Pn = (g: Element, d: string, w = SP) => { const n = pen(g, w); n.setAttribute('d', d); return n; };
const Sh = (g: Element, d: string, w = SP) => { const n = shape(g, w); n.setAttribute('d', d); return n; };
const Bl = (g: Element, d: string) => { const n = blot(g); n.setAttribute('d', d); return n; };
const Pt = (g: Element, c: string, d: string, w = SP) => { const n = paint(g, c, w); n.setAttribute('d', d); return n; };
const R = (x0: number, y0: number, x1: number, y1: number) => `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y0)}L${f(x1)} ${f(y1)}L${f(x0)} ${f(y1)}Z`;
const oval = (cx: number, cy: number, rx: number, ry: number) => `M${f(cx - rx)} ${f(cy)} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
function text(g: Element, x: number, y: number, s: string, size: number, o: any = {}) {
  const n = el('text', { x, y, 'font-size': size, 'font-family': SERIF, 'font-weight': o.weight ?? 600, fill: o.fill ?? 'currentColor', 'text-anchor': o.anchor ?? 'middle', 'dominant-baseline': 'central', 'letter-spacing': o.ls ?? 1.2 }, g);
  n.textContent = s; return n;
}

export interface Layers { sky: Element; far: Element; back: Element; houses: Element; fog: Element; front: Element; glow: Element; defs: Element }
export interface Win { pane: SVGPathElement; glow: SVGElement; x: number; y: number; w: number; h: number; thr: number; lit: number; force: number; warmth: number }
export interface SetLive { windows: Win[]; lamps: any[]; update(t: number, dt: number, P: any, wind: number, S: any): void }

// ------------------------------------------------------------------ shared pieces
function gradients(defs: Element) {
  if (defs.querySelector('#s-warm')) return;
  const rg = el('radialGradient', { id: 's-warm' }, defs);
  el('stop', { offset: 0, 'stop-color': '#ffd894', 'stop-opacity': 0.85 }, rg);
  el('stop', { offset: 0.45, 'stop-color': '#ffb85c', 'stop-opacity': 0.28 }, rg);
  el('stop', { offset: 1, 'stop-color': '#ff9a3c', 'stop-opacity': 0 }, rg);
  const cone = el('linearGradient', { id: 's-cone', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#ffe2a8', 'stop-opacity': 0.55 }, cone);
  el('stop', { offset: 1, 'stop-color': '#ffe2a8', 'stop-opacity': 0 }, cone);
  const shaft = el('linearGradient', { id: 's-shaft', x1: 0, y1: 0, x2: 0.4, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#fff6dc', 'stop-opacity': 0.55 }, shaft);
  el('stop', { offset: 1, 'stop-color': '#fff6dc', 'stop-opacity': 0 }, shaft);
  const fogF = el('filter', { id: 's-fogblur', x: '-20%', y: '-50%', width: '140%', height: '200%' }, defs);
  el('feGaussianBlur', { stdDeviation: 9 }, fogF);
}

function sashWindow(g: Element, glow: Element, wins: Win[], x: number, y: number, w: number, h: number, o: any = {}) {
  // lintel with keystone, sill, frame, two sashes of 6 panes
  Sh(g, R(x - 4, y - 9, x + w + 4, y - 2), SP * 0.85);
  Sh(g, `M${x + w / 2 - 4} ${y - 11}L${x + w / 2 + 4} ${y - 11}L${x + w / 2 + 3} ${y - 1}L${x + w / 2 - 3} ${y - 1}Z`, SP * 0.7);
  const pane = el('path', { d: R(x, y, x + w, y + h), fill: PAPER, stroke: 'currentColor', 'stroke-width': SP }, g) as SVGPathElement;
  const bars: string[] = [];
  const mid = y + h / 2;
  bars.push(`M${x} ${f(mid)}L${x + w} ${f(mid)}`, `M${x} ${f(mid + 1.6)}L${x + w} ${f(mid + 1.6)}`);
  for (let i = 1; i < 3; i++) bars.push(`M${f(x + (w * i) / 3)} ${y}L${f(x + (w * i) / 3)} ${y + h}`);
  bars.push(`M${x} ${f(y + h / 4)}L${x + w} ${f(y + h / 4)}`, `M${x} ${f(y + (h * 3) / 4)}L${x + w} ${f(y + (h * 3) / 4)}`);
  Pn(g, bars.join(' '), SP * 0.5);
  Sh(g, R(x - 5, y + h, x + w + 5, y + h + 4), SP * 0.85);
  if (o.box) { // window box with plants
    Sh(g, R(x - 2, y + h + 4, x + w + 2, y + h + 11), SP * 0.7);
    const r = seeded(Math.round(x));
    const leaves: string[] = [];
    for (let i = 0; i < 9; i++) { const lx = x + 2 + (i * (w - 4)) / 8; leaves.push(`M${f(lx)} ${y + h + 4} q${f(r(-3, 3))} ${f(-r(4, 8))} ${f(r(-1, 4))} ${f(-r(6, 10))}`); }
    Pn(g, leaves.join(' '), SP * 0.5);
  }
  const gl = el('ellipse', { cx: x + w / 2, cy: y + h / 2, rx: w * 1.1, ry: h * 0.9, fill: 'url(#s-warm)', opacity: 0 }, glow);
  const win: Win = { pane, glow: gl, x, y, w, h, thr: o.thr ?? 0.5, lit: 0, force: o.force ?? -1, warmth: o.warmth ?? 0.4 };
  wins.push(win);
  return win;
}

function bricks(g: Element, x0: number, x1: number, y0: number, y1: number, seed: number) {
  const r = seeded(seed);
  const d: string[] = [];
  for (let y = y0 + 6; y < y1 - 2; y += 6.5) {
    for (let x = x0 + r(2, 30); x < x1 - 12; x += r(26, 70)) d.push(`M${f(x)} ${f(y)}l${f(r(7, 15))} 0`);
  }
  Pn(g, d.join(' '), SP * 0.32).setAttribute('opacity', '0.55');
}

function railings(g: Element, x0: number, x1: number, gaps: number[][] = []) {
  const posts: string[] = [], tips: string[] = [];
  const top = BASE - 30;
  for (let x = x0; x <= x1; x += 6.4) {
    if (gaps.some(([a, b]) => x > a && x < b)) continue;
    posts.push(`M${f(x)} ${BASE}L${f(x)} ${top}`);
    tips.push(`M${f(x - 1.5)} ${top + 1}L${f(x)} ${top - 4}L${f(x + 1.5)} ${top + 1}Z`);
  }
  const rails: string[] = [];
  let a = x0;
  [...gaps, [x1 + 1, x1 + 1]].forEach(([g0, g1]) => { rails.push(`M${f(a)} ${top + 3}L${f(Math.min(g0, x1))} ${top + 3} M${f(a)} ${BASE - 4}L${f(Math.min(g0, x1))} ${BASE - 4}`); a = g1; });
  Pn(g, posts.join(' '), SP * 0.7);
  Pn(g, rails.join(' '), SP * 0.8);
  Bl(g, tips.join(' '));
}

function door(g: Element, glow: Element, wins: Win[], x: number, w: number, o: any = {}) {
  const top = BASE - 78;
  Sh(g, R(x - 8, top - 26, x + w + 8, BASE), SP);             // surround
  Pn(g, `M${x - 8} ${top - 26}L${x + w + 8} ${top - 26} M${x - 10} ${top - 29}L${x + w + 10} ${top - 29}`, SP * 0.8);
  const fan = el('path', { d: `M${x} ${top}A${w / 2} ${w / 2 * 0.62} 0 0 1 ${x + w} ${top}Z`, fill: PAPER, stroke: 'currentColor', 'stroke-width': SP * 0.8 }, g) as SVGPathElement;
  const rays: string[] = [];
  for (let i = 1; i < 6; i++) { const a = Math.PI * (i / 6); rays.push(`M${f(x + w / 2)} ${top}L${f(x + w / 2 - Math.cos(a) * w / 2)} ${f(top - Math.sin(a) * w / 2 * 0.62)}`); }
  Pn(g, rays.join(' '), SP * 0.4);
  Pt(g, o.colour ?? '#2c3a33', R(x, top, x + w, BASE), SP);
  Pn(g, `${R(x + 4, top + 6, x + w / 2 - 2, top + 34)} ${R(x + w / 2 + 2, top + 6, x + w - 4, top + 34)} ${R(x + 4, top + 40, x + w / 2 - 2, BASE - 6)} ${R(x + w / 2 + 2, top + 40, x + w - 4, BASE - 6)}`, SP * 0.45).setAttribute('stroke', '#d9cdb5');
  el('circle', { cx: x + w / 2, cy: top + 37, r: 2, fill: '#c9a24a', stroke: 'currentColor', 'stroke-width': 0.6 }, g);
  el('circle', { cx: x + w - 6, cy: top + 46, r: 1.4, fill: '#c9a24a' }, g);
  // steps down to the pavement
  Sh(g, R(x - 12, BASE, x + w + 12, BASE + 7), SP * 0.85);
  Sh(g, R(x - 16, BASE + 7, x + w + 16, BASE + 14), SP * 0.85);
  if (o.label) text(g, x + w / 2, top - 9, o.label, 8.5, { weight: 700, ls: 1.4 });
  const gl = el('ellipse', { cx: x + w / 2, cy: top - 8, rx: w, ry: 18, fill: 'url(#s-warm)', opacity: 0 }, glow);
  wins.push({ pane: fan, glow: gl, x, y: top - 18, w, h: 18, thr: o.thr ?? 0.45, lit: 0, force: -1, warmth: 0.7 });
}

function house(L: Layers, wins: Win[], smoke: any[], o: { x: number; w: number; top: number; floors: number; doorAt?: number; label?: string; seed: number; shop?: string; door?: string; boxes?: boolean; thr?: number[] }) {
  const g = el('g', {}, L.houses);
  const { x, w, top } = o;
  // chimney stack(s)
  [x + w * 0.18, x + w * 0.78].forEach((cx, i) => {
    Sh(g, R(cx - 11, top - 30, cx + 11, top), SP);
    Sh(g, R(cx - 13, top - 33, cx + 13, top - 28), SP * 0.8);
    [-6, 0, 6].forEach((d) => Sh(g, `M${cx + d - 2.2} ${top - 33}L${cx + d - 1.6} ${top - 41}L${cx + d + 1.6} ${top - 41}L${cx + d + 2.2} ${top - 33}Z`, SP * 0.6));
    if ((o.seed + i) % 2 === 0) smoke.push({ x: cx, y: top - 42, puffs: [] as any[], nextT: 0, g: L.back });
  });
  Sh(g, R(x, top, x + w, BASE), SP);
  bricks(g, x, x + w, top + 8, BASE, o.seed);
  Sh(g, R(x - 3, top - 4, x + w + 3, top + 4), SP * 0.9);           // parapet coping
  Pn(g, `M${x} ${top + 9}L${x + w} ${top + 9}`, SP * 0.5);
  const gH = 112;                                                   // ground floor height
  Sh(g, R(x - 2, BASE - gH - 4, x + w + 2, BASE - gH + 2), SP * 0.8); // string course
  // stucco ground floor with rustication
  const ru: string[] = [];
  for (let y = BASE - gH + 12; y < BASE; y += 11) ru.push(`M${x} ${y}L${x + w} ${y}`);
  Pn(g, ru.join(' '), SP * 0.35).setAttribute('opacity', '0.5');
  el('path', { d: R(x + 0.5, BASE - gH + 2.5, x + w - 0.5, BASE - 0.5), fill: PAPER, opacity: 0.55 }, g);
  const upperH = (BASE - gH - 4 - top - 14) / (o.floors - 1);
  const nW = Math.max(2, Math.round(w / 78));
  for (let fl = 0; fl < o.floors - 1; fl++) {
    const fy = top + 16 + fl * upperH;
    const wh = upperH * (fl === o.floors - 2 ? 0.66 : 0.56), ww = 30;
    for (let i = 0; i < nW; i++) {
      const wx = x + (w / nW) * (i + 0.5) - ww / 2;
      sashWindow(g, L.glow, wins, wx, fy + 10, ww, wh, { box: o.boxes && fl === o.floors - 2, thr: o.thr ? o.thr[(i + fl) % o.thr.length] : 0.35 + ((o.seed * 7 + i * 13 + fl * 5) % 10) / 18 });
    }
    if (fl === o.floors - 2) Pn(g, `M${x + 6} ${f(fy + 10 + wh + 16)}L${x + w - 6} ${f(fy + 10 + wh + 16)}`, SP * 0.6); // balcony line
  }
  const dx = o.doorAt ?? x + 18;
  door(g, L.glow, wins, dx, 32, { label: o.label, colour: o.door });
  if (o.shop) {
    const sx0 = dx > x + w / 2 ? x + 14 : dx + 54, sx1 = dx > x + w / 2 ? dx - 22 : x + w - 14;
    Pt(g, '#2c3a33', R(sx0 - 4, BASE - gH + 6, sx1 + 4, BASE - gH + 26), SP);
    text(g, (sx0 + sx1) / 2, BASE - gH + 16, o.shop, 11, { fill: '#e8d9b0', weight: 700, ls: 2.4 });
    const sw = sashWindow(g, L.glow, wins, sx0, BASE - gH + 32, sx1 - sx0, 52, { thr: 0.25, warmth: 0.8 });
    sw.pane.setAttribute('d', R(sx0, BASE - gH + 32, sx1, BASE - gH + 84));
    Sh(g, R(sx0 - 3, BASE - gH + 84, sx1 + 3, BASE - 6), SP * 0.8);
    // bottles in the window
    const r = seeded(o.seed + 3); const bt: string[] = [];
    for (let bx = sx0 + 6; bx < sx1 - 6; bx += r(9, 14)) { const bh = r(10, 18); bt.push(`M${f(bx)} ${BASE - gH + 84}L${f(bx)} ${f(BASE - gH + 84 - bh + 4)}Q${f(bx)} ${f(BASE - gH + 84 - bh)} ${f(bx + 3)} ${f(BASE - gH + 84 - bh)}Q${f(bx + 6)} ${f(BASE - gH + 84 - bh)} ${f(bx + 6)} ${f(BASE - gH + 84 - bh + 4)}L${f(bx + 6)} ${BASE - gH + 84}`); }
    Pn(g, bt.join(' '), SP * 0.6);
  } else {
    const n = Math.max(1, Math.round((w - 60) / 70));
    for (let i = 0; i < n; i++) {
      const span = dx > x + w / 2 ? [x + 10, dx - 20] : [dx + 50, x + w - 10];
      const ww = 32, wx = span[0] + ((span[1] - span[0]) / n) * (i + 0.5) - ww / 2;
      sashWindow(g, L.glow, wins, wx, BASE - gH + 22, ww, 62, { thr: 0.3 + i * 0.12 });
    }
  }
  railings(L.front, x + 2, x + w - 2, [[dx - 18, dx + 50]]);
  return g;
}

function gasLamp(L: Layers, x: number, live: any[]) {
  const g = el('g', {}, L.front);
  const top = BASE - 150;
  Sh(g, `M${x - 7} ${GROUND - 2}L${x - 5} ${GROUND - 14}L${x - 2.4} ${GROUND - 18}L${x - 2} ${top + 22}L${x + 2} ${top + 22}L${x + 2.4} ${GROUND - 18}L${x + 5} ${GROUND - 14}L${x + 7} ${GROUND - 2}Z`, SP);
  Pn(g, `M${x - 9} ${top + 24}L${x + 9} ${top + 24} M${x - 9} ${top + 24}l-2 -3 M${x + 9} ${top + 24}l2 -3`, SP * 0.8);
  Sh(g, `M${x - 5} ${top + 22}L${x - 9} ${top}L${x + 9} ${top}L${x + 5} ${top + 22}Z`, SP * 0.6);
  const pane = el('path', { d: `M${x - 4.4} ${top + 21}L${x - 7.8} ${top + 1.6}L${x + 7.8} ${top + 1.6}L${x + 4.4} ${top + 21}Z`, fill: PAPER, stroke: 'currentColor', 'stroke-width': SP * 0.5 }, g);
  Pn(g, `M${x} ${top + 1.6}L${x} ${top + 21}`, SP * 0.4);
  Sh(g, `M${x - 11} ${top}L${x} ${top - 9}L${x + 11} ${top}Z`, SP * 0.85);
  Bl(g, oval(x, top - 11, 1.8, 1.8));
  const glow = el('circle', { cx: x, cy: top + 11, r: 46, fill: 'url(#s-warm)', opacity: 0 }, L.glow);
  const cone = el('path', { d: `M${x - 6} ${top + 22}L${x - 70} ${GROUND + 6}L${x + 70} ${GROUND + 6}L${x + 6} ${top + 22}Z`, fill: 'url(#s-cone)', opacity: 0 }, L.glow);
  const pool = el('ellipse', { cx: x, cy: GROUND + 4, rx: 70, ry: 6, fill: 'url(#s-warm)', opacity: 0 }, L.glow);
  live.push({ pane, glow, cone, pool, on: 0 });
}

function street(L: Layers, y = GROUND) {
  const g = el('g', {}, L.front);
  Sh(g, R(-20, BASE + 14, W + 20, y + 4), SP * 0);             // pavement fill
  Pn(g, `M-20 ${y + 4}L${W + 20} ${y + 4} M-20 ${y + 9}L${W + 20} ${y + 9}`, SP * 0.9); // kerb
  const r = seeded(5); const fl: string[] = [];
  for (let x = 10; x < W; x += r(40, 60)) fl.push(`M${f(x)} ${BASE + 15}l${f(r(-3, 3))} ${f(y + 4 - BASE - 15)}`);
  Pn(g, fl.join(' '), SP * 0.35).setAttribute('opacity', '0.5');
  const cob: string[] = [];
  for (let row = 0; row < 5; row++) {
    const yy = y + 16 + row * 7;
    for (let x = -10 + (row % 2) * 5; x < W + 10; x += r(10, 13)) if (r() > 0.18) cob.push(`M${f(x)} ${yy}q${f(r(3, 4.5))} -3.4 ${f(r(7, 9))} 0`);
  }
  Pn(g, cob.join(' '), SP * 0.45).setAttribute('opacity', '0.6');
}

function skyline(L: Layers, dome = true) {
  const g = el('g', { opacity: 0.28 }, L.far);
  const r = seeded(21); let d = `M-20 ${BASE - 150}`;
  for (let x = -20; x < W + 40;) {
    const w = r(30, 70), h = r(120, 200);
    d += ` L${f(x)} ${f(BASE - h)} L${f(x + w)} ${f(BASE - h)}`;
    if (r() > 0.4) d += ` M${f(x + w * 0.3)} ${f(BASE - h)} l0 -10 l6 0 l0 10 M${f(x + w)} ${f(BASE - h)}`;
    x += w;
  }
  Pn(g, d, SP * 0.7);
  if (dome) {
    const cx = 640, by = BASE - 230;
    Sh(g, `M${cx - 46} ${by}A46 40 0 0 1 ${cx + 46} ${by}Z`, SP * 0.8);
    Sh(g, R(cx - 52, by, cx + 52, by + 22), SP * 0.7);
    Pn(g, Array.from({ length: 9 }, (_, i) => `M${cx - 48 + i * 12} ${by + 2}l0 18`).join(' '), SP * 0.4);
    Sh(g, R(cx - 6, by - 52, cx + 6, by - 38), SP * 0.6);
    Pn(g, `M${cx} ${by - 52}l0 -12 M${cx - 3} ${by - 60}l6 0`, SP * 0.6);
    Pn(g, `M${cx - 30} ${by - 28}Q${cx} ${by - 44} ${cx + 30} ${by - 28}`, SP * 0.4);
  }
}

// ------------------------------------------------------------------ live helpers
function liveWindows(wins: Win[], P: any, t: number, S: any) {
  wins.forEach((w, i) => {
    let target = smooth(w.thr, w.thr + 0.2, P.lamp);
    if (w.force >= 0) target = S.lights >= w.force ? 1 : 0;
    w.lit += (target - w.lit) * 0.05;
    const c = mix(P.paper, mix(WARM, WARM2, w.warmth), w.lit * 0.9);
    w.pane.style.fill = rgb(c);
    w.glow.setAttribute('opacity', f(w.lit * (0.75 + 0.06 * Math.sin(t * 5 + i))));
  });
}
function liveLamps(lamps: any[], P: any, t: number) {
  lamps.forEach((l, i) => {
    const on = smooth(0.25, 0.5, P.lamp);
    const fl = 0.92 + 0.08 * Math.sin(t * 11 + i) * Math.sin(t * 3.7);
    l.pane.style.fill = rgb(mix(P.paper, toRGB('#fff0c4'), on));
    l.glow.setAttribute('opacity', f(on * fl));
    l.cone.setAttribute('opacity', f(on * 0.7 * fl));
    l.pool.setAttribute('opacity', f(on * 0.8));
  });
}
function liveSmoke(smoke: any[], t: number, dt: number, wind: number, P: any) {
  smoke.forEach((s) => {
    if (t > s.nextT) { s.nextT = t + 0.9 + Math.random() * 0.7; s.puffs.push({ n: el('path', { fill: 'none', stroke: 'currentColor', 'stroke-width': SP * 0.6, 'stroke-linecap': 'round' }, s.g), age: 0, x: s.x + (Math.random() - 0.5) * 6, y: s.y }); }
    s.puffs = s.puffs.filter((p: any) => {
      p.age += dt; p.y -= dt * 9; p.x += dt * (6 + wind * 9);
      const r = 3 + p.age * 3.2, o = Math.max(0, 0.55 - p.age * 0.09);
      p.n.setAttribute('d', `M${f(p.x - r)} ${f(p.y)}a${f(r)} ${f(r * 0.8)} 0 1 1 ${f(r * 1.3)} ${f(-r * 0.5)}a${f(r * 0.7)} ${f(r * 0.6)} 0 1 1 ${f(r * 0.7)} ${f(r * 0.6)}`);
      p.n.setAttribute('opacity', f(o));
      if (o <= 0) { p.n.remove(); return false; }
      return true;
    });
  });
}
function fogBands(L: Layers, n: number) {
  const bands: any[] = [];
  for (let i = 0; i < n; i++) {
    const e = el('ellipse', { cx: 0, cy: BASE - 150 - i * 60, rx: 300, ry: 30, fill: 'var(--paper)', opacity: 0.62, filter: 'url(#s-fogblur)' }, L.fog);
    bands.push({ e, x: (i * 330) % 1200 - 120, v: 7 + i * 3 });
  }
  return (t: number, dt: number, wind: number, amount: number) => bands.forEach((b) => {
    b.x += dt * (b.v + wind * 6); if (b.x > W + 300) b.x = -300;
    b.e.setAttribute('cx', f(b.x)); b.e.setAttribute('opacity', f(0.34 * amount));
  });
}

// ------------------------------------------------------------------ scenes
export function buildStreet(L: Layers): SetLive {
  gradients(L.defs);
  const wins: Win[] = [], smoke: any[] = [], lamps: any[] = [];
  skyline(L, true);
  house(L, wins, smoke, { x: -30, w: 250, top: 96, floors: 4, doorAt: 160, seed: 3, boxes: true });
  house(L, wins, smoke, { x: 220, w: 230, top: 118, floors: 4, doorAt: 236, seed: 8, shop: 'CHEMIST' });
  house(L, wins, smoke, { x: 450, w: 240, top: 88, floors: 4, doorAt: 620, seed: 13, boxes: true });
  house(L, wins, smoke, { x: 690, w: 300, top: 110, floors: 4, doorAt: 712, seed: 17, shop: 'TOBACCONIST' });
  street(L);
  gasLamp(L, 120, lamps); gasLamp(L, 560, lamps); gasLamp(L, 880, lamps);
  const fog = fogBands(L, 4);
  return {
    windows: wins, lamps,
    update(t, dt, P, wind, S) { liveWindows(wins, P, t, S); liveLamps(lamps, P, t); liveSmoke(smoke, t, dt, wind, P); fog(t, dt, wind, 1); },
  };
}

export function buildLab(L: Layers): SetLive {
  gradients(L.defs);
  const g = el('g', {}, L.houses), front = el('g', {}, L.front);
  const wins: Win[] = [];
  const BENCH = GROUND - 54;
  // wall: wainscot and panelling
  Pn(g, `M-10 300L${W + 10} 300 M-10 306L${W + 10} 306`, SP * 0.8);
  Pn(g, Array.from({ length: 24 }, (_, i) => `M${i * 42 + 10} 306L${i * 42 + 10} ${BENCH}`).join(' '), SP * 0.4);
  Pn(g, `M-10 64L${W + 10} 64 M-10 70L${W + 10} 70`, SP * 0.8);
  // tall arched windows with light shafts
  const shafts: any[] = [];
  [70, 790].forEach((wx) => {
    const ww = 110, wt = 96, wb = 292;
    Sh(g, `M${wx - 8} ${wb + 6}L${wx - 8} ${wt + 20}A${ww / 2 + 8} ${ww / 2 + 8} 0 0 1 ${wx + ww + 8} ${wt + 20}L${wx + ww + 8} ${wb + 6}Z`, SP);
    const pane = el('path', { d: `M${wx} ${wb}L${wx} ${wt + 20}A${ww / 2} ${ww / 2} 0 0 1 ${wx + ww} ${wt + 20}L${wx + ww} ${wb}Z`, fill: '#f4f1e6', stroke: 'currentColor', 'stroke-width': SP * 0.8 }, g);
    const bars: string[] = [];
    for (let i = 1; i < 4; i++) bars.push(`M${wx + (ww * i) / 4} ${wt + 20 - (i === 2 ? 55 : 46)}L${wx + (ww * i) / 4} ${wb}`);
    for (let y = wt + 40; y < wb; y += 28) bars.push(`M${wx} ${y}L${wx + ww} ${y}`);
    Pn(g, bars.join(' '), SP * 0.45);
    Sh(g, R(wx - 12, wb + 4, wx + ww + 12, wb + 10), SP * 0.8);
    const s = el('path', { d: `M${wx} ${wt + 30}L${wx + ww} ${wt + 30}L${wx + ww + 150} ${GROUND + 30}L${wx + 90} ${GROUND + 30}Z`, fill: 'url(#s-shaft)', opacity: 0.5 }, L.glow);
    shafts.push(s); void pane;
  });
  // shelves of bottles
  const r = seeded(9);
  [140, 196, 252].forEach((sy, k) => {
    Sh(g, R(250, sy, 710, sy + 5), SP * 0.8);
    Pn(g, `M262 ${sy + 5}l8 10 M698 ${sy + 5}l-8 10`, SP * 0.6);
    for (let bx = 258 + k * 7; bx < 700;) {
      const bw = r(9, 17), bh = r(18, 36), kind = r();
      if (kind < 0.45) Sh(g, `M${f(bx)} ${sy}L${f(bx)} ${f(sy - bh + 8)}Q${f(bx)} ${f(sy - bh + 3)} ${f(bx + bw * 0.35)} ${f(sy - bh + 2)}L${f(bx + bw * 0.35)} ${f(sy - bh - 4)}L${f(bx + bw * 0.65)} ${f(sy - bh - 4)}L${f(bx + bw * 0.65)} ${f(sy - bh + 2)}Q${f(bx + bw)} ${f(sy - bh + 3)} ${f(bx + bw)} ${f(sy - bh + 8)}L${f(bx + bw)} ${sy}Z`, SP * 0.7);
      else if (kind < 0.8) { Sh(g, R(bx, sy - bh * 0.7, bx + bw + 3, sy), SP * 0.7); Sh(g, R(bx - 1, sy - bh * 0.7 - 4, bx + bw + 4, sy - bh * 0.7), SP * 0.6); }
      else Sh(g, `M${f(bx + bw / 2 - 2)} ${f(sy - bh)}L${f(bx + bw / 2 - 2)} ${f(sy - bh * 0.55)}A${f(bw / 2 + 2)} ${f(bw / 2 + 2)} 0 1 0 ${f(bx + bw / 2 + 2)} ${f(sy - bh * 0.55)}L${f(bx + bw / 2 + 2)} ${f(sy - bh)}Z`, SP * 0.7);
      if (r() < 0.5) Pn(g, R(bx + 2, sy - bh * 0.35 - 4, bx + bw - 1, sy - bh * 0.35 + 3), SP * 0.35);
      if (r() < 0.18) el('path', { d: R(bx + 1, sy - 7, bx + bw - 0.5, sy - 0.8), fill: r() < 0.5 ? '#b3412d' : '#5d7d6a', opacity: 0.8 }, g);
      bx += bw + r(3, 9);
    }
  });
  // hanging lamps
  const hangs = [330, 630].map((hx) => {
    const lg = el('g', {}, g);
    Pn(lg, `M0 0L0 76`, SP * 0.6);
    Sh(lg, `M-15 92Q-14 78 0 76Q14 78 15 92Z`, SP * 0.9);
    const bulb = el('ellipse', { cx: 0, cy: 94, rx: 5, ry: 3, fill: '#fff0c4', stroke: 'currentColor', 'stroke-width': SP * 0.5 }, lg);
    const gl = el('circle', { r: 50, fill: 'url(#s-warm)', opacity: 0.5 }, L.glow);
    return { lg, gl, p: pendulum(9, 0.6, 0.02 * (hx % 3 - 1)), x: hx, bulb };
  });
  // the bench: top, drawers, things on it
  Sh(g, R(40, BENCH, 920, BENCH + 9), SP);
  Sh(g, R(52, BENCH + 9, 908, GROUND - 2), SP);
  const dr: string[] = [], kn: string[] = [];
  for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) {
    const x0 = 58 + i * 60.6, y0 = BENCH + 14 + j * 30;
    dr.push(R(x0, y0, x0 + 54, y0 + 25)); kn.push(oval(x0 + 27, y0 + 12.5, 1.6, 1.6));
  }
  Pn(g, dr.join(' '), SP * 0.5); Bl(g, kn.join(' '));
  // microscope
  Sh(g, `M150 ${BENCH}L178 ${BENCH}L176 ${BENCH - 5}L152 ${BENCH - 5}Z`, SP * 0.8);
  Pn(g, `M170 ${BENCH - 5}Q178 ${BENCH - 26} 168 ${BENCH - 42}`, SP * 1.4);
  Sh(g, `M158 ${BENCH - 46}L170 ${BENCH - 30}L175 ${BENCH - 34}L163 ${BENCH - 50}Z`, SP * 0.8);
  Sh(g, R(156, BENCH - 20, 176, BENCH - 17), SP * 0.6);
  // books
  [['#7a4a3a', 22], ['#3e4a5d', 18], ['#5d6b4a', 20]].forEach(([c, h], i) => Pt(g, nightTint(c as string, { inkT: 0 } as any), R(214 + i * 9, BENCH - (h as number), 222 + i * 9, BENCH), SP * 0.7));
  Pt(g, '#8a6a4a', `M244 ${BENCH}L276 ${BENCH}L276 ${BENCH - 6}L244 ${BENCH - 6}Z`, SP * 0.7);
  // beakers
  [[330, 22, 18], [356, 30, 14]].forEach(([bx, bh, bw]) => {
    el('path', { d: R(bx + 1, BENCH - bh * 0.45, bx + bw - 1, BENCH - 0.6), fill: '#9fb7c4', opacity: 0.55 }, g);
    Pn(g, `M${bx - 2} ${BENCH - bh}L${bx} ${BENCH - bh + 2}L${bx} ${BENCH}L${bx + bw} ${BENCH}L${bx + bw} ${BENCH - bh}`, SP * 0.8);
    Pn(g, `M${bx + 3} ${BENCH - bh * 0.7}l5 0 M${bx + 3} ${BENCH - bh * 0.5}l3 0`, SP * 0.35);
  });
  // test tube rack
  Sh(g, R(470, BENCH - 14, 540, BENCH - 10), SP * 0.7);
  Pn(g, `M474 ${BENCH}L474 ${BENCH - 14} M536 ${BENCH}L536 ${BENCH - 14}`, SP * 0.7);
  for (let i = 0; i < 6; i++) {
    const tx = 480 + i * 10;
    if (i !== 3) { el('path', { d: `M${tx - 1.6} ${BENCH - 10}L${tx - 1.6} ${BENCH - 4}Q${tx} ${BENCH - 2} ${tx + 1.6} ${BENCH - 4}L${tx + 1.6} ${BENCH - 10}Z`, fill: ['#b3412d', '#5d7d6a', '#c9a24a', '', '#7a5d8a', '#b3412d'][i], opacity: 0.85 }, g); Pn(g, `M${tx - 2} ${BENCH - 30}L${tx - 2} ${BENCH - 4}Q${tx} ${BENCH - 1} ${tx + 2} ${BENCH - 4}L${tx + 2} ${BENCH - 30}`, SP * 0.6); }
  }
  // retort stand + round flask + burner
  Sh(g, R(590, BENCH - 4, 640, BENCH), SP * 0.7);
  Pn(g, `M598 ${BENCH - 4}L598 ${BENCH - 96} M598 ${BENCH - 70}L628 ${BENCH - 70}`, SP * 0.9);
  const liquidL = el('path', { d: `M612 ${BENCH - 52}A14 14 0 0 0 640 ${BENCH - 52}Z`, fill: '#b3412d', opacity: 0.85 }, g);
  Pn(g, `M622 ${BENCH - 78}L622 ${BENCH - 64}A16 16 0 1 0 630 ${BENCH - 64}L630 ${BENCH - 78}`, SP * 0.9);
  Pn(g, `M626 ${BENCH - 78}Q650 ${BENCH - 96} 690 ${BENCH - 70}L700 ${BENCH - 40}`, SP * 0.7);
  Sh(g, `M693 ${BENCH}L707 ${BENCH}L705 ${BENCH - 30}L695 ${BENCH - 30}Z`, SP * 0.7);
  Sh(g, R(618, BENCH - 18, 634, BENCH), SP * 0.7);
  const flame = el('path', { fill: '#7fb0e0', stroke: 'currentColor', 'stroke-width': SP * 0.4, opacity: 0.9 }, g);
  const flameGlow = el('circle', { cx: 626, cy: BENCH - 24, r: 22, fill: 'url(#s-warm)', opacity: 0.6 }, L.glow);
  const bubbles = Array.from({ length: 6 }, () => el('circle', { r: 1.2, fill: 'none', stroke: 'currentColor', 'stroke-width': 0.6 }, g));
  // big carboys at the end
  Sh(g, `M800 ${BENCH}L800 ${BENCH - 40}Q800 ${BENCH - 52} 812 ${BENCH - 54}L812 ${BENCH - 62}L824 ${BENCH - 62}L824 ${BENCH - 54}Q836 ${BENCH - 52} 836 ${BENCH - 40}L836 ${BENCH}Z`, SP * 0.9);
  Sh(g, `M846 ${BENCH}L846 ${BENCH - 30}Q846 ${BENCH - 40} 856 ${BENCH - 42}L856 ${BENCH - 48}L866 ${BENCH - 48}L866 ${BENCH - 42}Q876 ${BENCH - 40} 876 ${BENCH - 30}L876 ${BENCH}Z`, SP * 0.9);
  Pn(g, R(806, BENCH - 30, 830, BENCH - 16) + R(850, BENCH - 22, 872, BENCH - 12), SP * 0.4);
  // floorboards
  const fb: string[] = [];
  for (let y = GROUND + 6; y < H; y += 9) fb.push(`M-10 ${y}L${W + 10} ${y}`);
  for (let i = 0; i < 40; i++) fb.push(`M${f(r(0, W))} ${f(GROUND + 6 + Math.floor(r(0, 4)) * 9)}l0 9`);
  Pn(front, fb.join(' '), SP * 0.4).setAttribute('opacity', '0.55');
  Pn(front, `M-10 ${GROUND + 1}L${W + 10} ${GROUND + 1}`, SP);
  // stools
  [[110, 1], [860, -1]].forEach(([sx]) => { Sh(front, R(sx - 16, GROUND - 42, sx + 16, GROUND - 37), SP * 0.8); Pn(front, `M${sx - 12} ${GROUND - 37}L${sx - 16} ${GROUND} M${sx + 12} ${GROUND - 37}L${sx + 16} ${GROUND} M${sx - 14} ${GROUND - 14}L${sx + 14} ${GROUND - 14}`, SP * 0.8); });
  return {
    windows: wins, lamps: [],
    update(t, dt, P, wind) {
      hangs.forEach((h) => { const a = h.p.step(Math.sin(t * 0.7 + h.x) * 0.05, dt); h.lg.setAttribute('transform', `translate(${h.x} 0) rotate(${f(a * 57.3)})`); h.gl.setAttribute('cx', f(h.x - Math.sin(a) * 94)); h.gl.setAttribute('cy', f(Math.cos(a) * 94)); });
      const fh = 15 + Math.sin(t * 17) * 1.6 + Math.sin(t * 29) * 1;
      flame.setAttribute('d', `M621 ${BENCH - 18}Q620 ${f(BENCH - 18 - fh * 0.6)} 626 ${f(BENCH - 18 - fh)}Q632 ${f(BENCH - 18 - fh * 0.6)} 631 ${BENCH - 18}Z`);
      flameGlow.setAttribute('opacity', f(0.5 + 0.1 * Math.sin(t * 13)));
      bubbles.forEach((b, i) => { const u = (t * 0.7 + i / 6) % 1; b.setAttribute('cx', f(626 + Math.sin(t * 3 + i) * 5)); b.setAttribute('cy', f(BENCH - 54 - u * 22)); b.setAttribute('r', f(0.8 + u * 1.4)); b.setAttribute('opacity', f(1 - u)); });
      void liquidL;
    },
  };
}

export function buildBaker(L: Layers): SetLive {
  gradients(L.defs);
  const wins: Win[] = [], smoke: any[] = [], lamps: any[] = [];
  skyline(L, false);
  house(L, wins, smoke, { x: -40, w: 250, top: 104, floors: 4, doorAt: 150, seed: 31, boxes: false });
  const hw = wins.length;
  house(L, wins, smoke, { x: 210, w: 330, top: 92, floors: 4, doorAt: 384, seed: 34, label: '221B', door: '#1f2a24', boxes: true });
  // first-floor sitting-room windows of 221B are driven by the story (force)
  const mine = wins.slice(hw);
  mine.forEach((w) => { w.thr = 0.99; });
  const sitting = mine.filter((w) => w.y > 200 && w.y < 300);
  sitting.forEach((w, i) => { w.force = i === 1 ? 2 : 1; w.warmth = 0.55; });
  mine.filter((w) => w.y >= 300).forEach((w) => { w.force = 1; w.warmth = 0.3; });
  const before = wins.length;
  house(L, wins, smoke, { x: 540, w: 260, top: 112, floors: 4, doorAt: 556, seed: 37, shop: 'STATIONER' });
  house(L, wins, smoke, { x: 800, w: 220, top: 98, floors: 4, doorAt: 860, seed: 41 });
  const nr = seeded(5);
  wins.slice(0, hw).concat(wins.slice(before)).forEach((w) => { w.thr = nr() < 0.6 ? 2 : nr(0.4, 0.8); });
  // street sign on 221B's corner
  const sg = el('g', {}, L.houses);
  Pt(sg, '#ece6da', R(222, 176, 312, 194), SP * 0.8);
  text(sg, 267, 185.5, 'BAKER STREET W.', 7.2, { weight: 700, ls: 0.9, fill: '#1c1c1c' });
  // silhouette at the window, with a pipe — appears with the second light
  const target = sitting[1] ?? sitting[0];
  const sil = el('g', { opacity: 0 }, L.houses);
  if (target) {
    const cx = target.x + target.w / 2, by = target.y + target.h;
    Bl(sil, `M${cx - 13} ${by}Q${cx - 13} ${by - 16} ${cx - 4} ${by - 20}L${cx - 4} ${by - 25}Q${cx - 9} ${by - 28} ${cx - 8} ${by - 34}Q${cx - 7} ${by - 42} ${cx} ${by - 42}Q${cx + 7} ${by - 41} ${cx + 7} ${by - 34}L${cx + 9} ${by - 30}L${cx + 6} ${by - 29}Q${cx + 6} ${by - 25} ${cx + 3} ${by - 24}L${cx + 4} ${by - 20}Q${cx + 13} ${by - 16} ${cx + 13} ${by}Z M${cx + 5} ${by - 27}L${cx + 13} ${by - 25}L${cx + 14} ${by - 30}L${cx + 18} ${by - 30}L${cx + 17} ${by - 24}Q${cx + 14} ${by - 21} ${cx + 12} ${by - 23}L${cx + 5} ${by - 25}Z`).setAttribute('fill', '#2a2420');
  }
  street(L);
  gasLamp(L, 292, lamps); gasLamp(L, 720, lamps);
  // moon and stars live in the sky layer
  const moon = el('path', { d: `M820 64A26 26 0 1 0 852 100A20 20 0 1 1 820 64Z`, fill: '#f3ead2', opacity: 0 }, L.sky);
  const moonGlow = el('circle', { cx: 828, cy: 88, r: 70, fill: 'url(#s-warm)', opacity: 0 }, L.sky);
  const sr = seeded(77);
  const stars = Array.from({ length: 34 }, () => el('circle', { cx: sr(0, W), cy: sr(6, 150), r: sr(0.6, 1.4), fill: '#f6efd9', opacity: 0 }, L.sky));
  const ph = stars.map(() => sr(0, 6.28));
  return {
    windows: wins, lamps,
    update(t, dt, P, wind, S) {
      liveWindows(wins, P, t, S); liveLamps(lamps, P, t); liveSmoke(smoke, t, dt, wind, P);
      moon.setAttribute('opacity', f(P.night)); moonGlow.setAttribute('opacity', f(P.night * 0.25));
      stars.forEach((s, i) => s.setAttribute('opacity', f(P.night * (0.45 + 0.45 * Math.sin(t * 1.3 + ph[i])))));
      sil.setAttribute('opacity', f(clamp((S.lights - 1) * 0.9, 0, 0.9) * (sitting[1]?.lit ?? 1)));
    },
  };
}

// ================================================================== Vocaflow 추가 세트
// 같은 붓(Pn · Sh · Bl · Pt)과 같은 판(W × H, BASE · GROUND)을 쓴다. 그리기는 장면 진입 때 한 번, update 는 속성만 바꾼다.

/** 선반 하나에 병을 늘어놓는다(lab 의 선반 규칙을 함수로 뺐다) */
function bottleShelf(g: Element, x0: number, x1: number, sy: number, seed: number) {
  const r = seeded(seed);
  Sh(g, R(x0, sy, x1, sy + 5), SP * 0.8);
  Pn(g, `M${x0 + 12} ${sy + 5}l8 10 M${x1 - 12} ${sy + 5}l-8 10`, SP * 0.6);
  for (let bx = x0 + 8; bx < x1 - 10;) {
    const bw = r(8, 14), bh = r(18, 34), kind = r();
    if (kind < 0.6) Sh(g, `M${f(bx)} ${sy}L${f(bx)} ${f(sy - bh + 8)}Q${f(bx)} ${f(sy - bh + 3)} ${f(bx + bw * 0.35)} ${f(sy - bh + 2)}L${f(bx + bw * 0.35)} ${f(sy - bh - 5)}L${f(bx + bw * 0.65)} ${f(sy - bh - 5)}L${f(bx + bw * 0.65)} ${f(sy - bh + 2)}Q${f(bx + bw)} ${f(sy - bh + 3)} ${f(bx + bw)} ${f(sy - bh + 8)}L${f(bx + bw)} ${sy}Z`, SP * 0.7);
    else Sh(g, R(bx, sy - bh * 0.6, bx + bw + 3, sy), SP * 0.7);
    if (r() < 0.35) el('path', { d: R(bx + 1, sy - bh * 0.45, bx + bw - 0.5, sy - 0.8), fill: r() < 0.5 ? '#b3412d' : r() < 0.5 ? '#5d7d6a' : '#c9a24a', opacity: 0.7 }, g);
    bx += bw + r(3, 8);
  }
}

/** 매달린 등(lab 의 hangs 와 같은 진자) */
function hangingLamps(g: Element, glow: Element, xs: number[], drop = 76) {
  return xs.map((hx, i) => {
    const lg = el('g', {}, g);
    Pn(lg, `M0 0L0 ${drop}`, SP * 0.6);
    Sh(lg, `M-15 ${drop + 16}Q-14 ${drop + 2} 0 ${drop}Q14 ${drop + 2} 15 ${drop + 16}Z`, SP * 0.9);
    el('ellipse', { cx: 0, cy: drop + 18, rx: 5, ry: 3, fill: '#fff0c4', stroke: 'currentColor', 'stroke-width': SP * 0.5 }, lg);
    const gl = el('circle', { r: 54, fill: 'url(#s-warm)', opacity: 0.5 }, glow);
    return { lg, gl, p: pendulum(9, 0.6, 0.02 * ((i % 3) - 1)), x: hx, drop };
  });
}
function swingLamps(hangs: ReturnType<typeof hangingLamps>, t: number, dt: number, wind = 0) {
  hangs.forEach((h) => {
    const a = h.p.step(Math.sin(t * 0.7 + h.x) * 0.05 + wind * 0.01, dt);
    h.lg.setAttribute('transform', `translate(${h.x} 0) rotate(${f(a * 57.3)})`);
    h.gl.setAttribute('cx', f(h.x - Math.sin(a) * (h.drop + 18))); h.gl.setAttribute('cy', f(Math.cos(a) * (h.drop + 18)));
  });
}

/** 부두 — 봄베이 도착 · 포츠머스 귀국. 바다 · 나무 잔교 · 굴뚝 하나 돛대 둘의 수송선 · 갈매기 */
export function buildHarbour(L: Layers): SetLive {
  gradients(L.defs);
  const lamps: any[] = [], smoke: any[] = [];
  const SEA = 330;
  // 먼 해안선 · 언덕
  const far = el('g', { opacity: 0.35 }, L.far);
  const r = seeded(43);
  let hills = `M-20 ${SEA}`;
  for (let x = -20; x < W + 40;) { const w = r(50, 90); hills += ` Q${f(x + w / 2)} ${f(SEA - r(16, 46))} ${f(x + w)} ${SEA}`; x += w; }
  Pn(far, hills, SP * 0.7);
  Pn(far, `M-20 ${SEA}L${W + 20} ${SEA}`, SP * 0.8);
  // 바다 물결(움직임)
  const waves = Array.from({ length: 7 }, () => Pn(L.back, '', SP * 0.45));
  // 수송선 — 오른쪽에 정박
  const ship = el('g', {}, L.houses);
  const hx0 = 500, hx1 = 920, deck = 286, keel = 352;
  Pt(ship, '#2b2f3a', `M${hx0} ${deck}L${hx1 + 20} ${deck - 6}Q${hx1 + 6} ${keel - 20} ${hx1 - 30} ${keel}L${hx0 + 40} ${keel}Q${hx0 + 6} ${keel - 26} ${hx0} ${deck}Z`, SP);
  Pn(ship, `M${hx0 + 4} ${deck + 12}L${hx1 + 12} ${deck + 6}`, SP * 0.5).setAttribute('stroke', '#efe6cf');
  Pn(ship, Array.from({ length: 12 }, (_, i) => `M${hx0 + 40 + i * 30} ${deck + 24}a2.4 2.4 0 1 0 0.1 0`).join(' '), SP * 0.6).setAttribute('stroke', '#efe6cf');
  Sh(ship, R(hx0 + 150, deck - 26, hx0 + 260, deck), SP * 0.9); // 갑판실
  Pn(ship, Array.from({ length: 5 }, (_, i) => R(hx0 + 160 + i * 20, deck - 20, hx0 + 172 + i * 20, deck - 10)).join(' '), SP * 0.4);
  Pt(ship, '#9c3a30', R(hx0 + 196, deck - 92, hx0 + 222, deck - 26), SP); // 굴뚝
  Pn(ship, `M${hx0 + 196} ${deck - 80}L${hx0 + 222} ${deck - 80}`, SP * 1.6);
  smoke.push({ x: hx0 + 209, y: deck - 96, puffs: [] as any[], nextT: 0, g: L.back });
  [hx0 + 90, hx0 + 330].forEach((mx, k) => {
    Pn(ship, `M${mx} ${deck}L${mx} ${deck - 150 + k * 10} M${mx - 34} ${deck - 110 + k * 10}L${mx + 34} ${deck - 110 + k * 10} M${mx - 24} ${deck - 64}L${mx + 24} ${deck - 64}`, SP * 0.9);
    Pn(ship, `M${mx} ${deck - 150 + k * 10}L${hx0 + (k ? 400 : 0)} ${deck - 4} M${mx} ${deck - 140 + k * 10}L${mx + (k ? -120 : 110)} ${deck - 2}`, SP * 0.35);
  });
  Pn(ship, `M${hx1 + 20} ${deck - 6}L${hx1 + 70} ${deck - 30}`, SP * 0.8); // 제1사장
  // 잔교 — 왼쪽에서 배까지
  const jetty = el('g', {}, L.front);
  Sh(jetty, R(-30, BASE + 18, 560, GROUND + 6), SP);
  Pn(jetty, Array.from({ length: 30 }, (_, i) => `M${-20 + i * 20} ${BASE + 19}l0 ${GROUND + 5 - BASE - 19}`).join(' '), SP * 0.4).setAttribute('opacity', '0.6');
  Pn(jetty, Array.from({ length: 10 }, (_, i) => `M${-10 + i * 62} ${GROUND + 6}L${-10 + i * 62} ${H + 10} M${-4 + i * 62} ${GROUND + 6}L${-4 + i * 62} ${H + 10}`).join(' '), SP * 0.9);
  Pn(jetty, `M-30 ${GROUND + 20}L560 ${GROUND + 20}`, SP * 0.6);
  // 계선주 · 밧줄 · 상자
  Sh(jetty, `M486 ${BASE + 18}L486 ${BASE + 4}Q494 ${BASE - 4} 502 ${BASE + 4}L502 ${BASE + 18}Z`, SP * 0.8);
  Pn(jetty, `M494 ${BASE + 4}Q520 ${BASE - 40} ${hx0 + 30} ${deck + 8}`, SP * 0.6);
  Pt(jetty, '#8a6a4a', R(40, BASE - 12, 82, BASE + 18), SP * 0.8);
  Pn(jetty, `M40 ${BASE - 12}L82 ${BASE + 18} M82 ${BASE - 12}L40 ${BASE + 18}`, SP * 0.5);
  Pt(jetty, '#8a6a4a', R(88, BASE - 2, 118, BASE + 18), SP * 0.8);
  gasLamp(L, 300, lamps);
  // 갈매기
  const gulls = Array.from({ length: 4 }, (_, i) => ({ n: Pn(L.sky, '', SP * 0.8), x: 120 + i * 210, y: 90 + (i % 2) * 40, v: 14 + i * 4, ph: i * 1.7 }));
  const fog = fogBands(L, 2);
  return {
    windows: [], lamps,
    update(t, dt, P, wind) {
      waves.forEach((w, i) => {
        const y = SEA + 14 + i * 20, off = (t * (8 + i * 3)) % 60;
        let d = '';
        for (let x = -60 + off - (i % 2) * 30; x < W + 60; x += 60) d += `M${f(x)} ${y}q10 -4 20 0`;
        w.setAttribute('d', d);
        w.setAttribute('opacity', f(0.55 - i * 0.04));
      });
      ship.setAttribute('transform', `translate(0 ${f(Math.sin(t * 0.9) * 1.6)}) rotate(${f(Math.sin(t * 0.7) * 0.25)} 710 330)`);
      gulls.forEach((g) => {
        g.x += dt * (g.v + wind * 8); if (g.x > W + 40) g.x = -40;
        const flap = Math.sin(t * 6 + g.ph) * 3, bob = Math.sin(t * 0.8 + g.ph) * 6;
        g.n.setAttribute('d', `M${f(g.x - 8)} ${f(g.y + bob - flap)} Q${f(g.x - 4)} ${f(g.y + bob - 4)} ${f(g.x)} ${f(g.y + bob + 1)} Q${f(g.x + 4)} ${f(g.y + bob - 4)} ${f(g.x + 8)} ${f(g.y + bob - flap)}`);
      });
      liveLamps(lamps, P, t); liveSmoke(smoke, t, dt, wind, P); fog(t, dt, wind, 0.5);
    },
  };
}

/** 아프가니스탄 국경 — 산길 · 칸다하르 흙벽 요새 · 막사 천막. S.lights ≥ 1 이면 전투(마이완드): 포연 · 섬광 */
export function buildFrontier(L: Layers): SetLive {
  gradients(L.defs);
  const r = seeded(61);
  // 먼 산맥 두 겹(앞 겹 봉우리에 눈)
  ([[0.3, 210, 300, 140], [0.5, 290, 340, 90]] as const).forEach(([op, top, base, amp], k) => {
    const g = el('g', { opacity: op }, L.far);
    let d = `M-20 ${base}`, snow = '';
    for (let x = -20; x < W + 60;) {
      const w = r(80, 150), py = top + r(-amp * 0.3, amp * 0.4);
      d += ` L${f(x + w / 2)} ${f(py)} L${f(x + w)} ${f(base - r(0, 30))}`;
      if (k === 0) snow += `M${f(x + w / 2 - 14)} ${f(py + 16)} L${f(x + w / 2)} ${f(py)} L${f(x + w / 2 + 14)} ${f(py + 16)} `;
      x += w;
    }
    Pn(g, d, SP * 0.8);
    if (snow) Pn(g, snow, SP * 1.4);
  });
  // 길 · 땅
  const ground = el('g', {}, L.front);
  Sh(ground, `M-20 ${BASE + 6}Q240 ${BASE - 6} 480 ${BASE + 4}T${W + 20} ${BASE}L${W + 20} ${H + 20}L-20 ${H + 20}Z`, SP);
  const rocks: string[] = [], scrub: string[] = [];
  for (let i = 0; i < 26; i++) { const x = r(-10, W), y = r(BASE + 16, H - 6); rocks.push(`M${f(x)} ${f(y)}q${f(r(3, 6))} ${f(-r(3, 6))} ${f(r(8, 14))} 0`); }
  for (let i = 0; i < 14; i++) { const x = r(0, W), y = r(BASE + 8, BASE + 30); scrub.push(`M${f(x)} ${f(y)}l-3 -7 M${f(x)} ${f(y)}l1 -9 M${f(x)} ${f(y)}l4 -6`); }
  Pn(ground, rocks.join(' '), SP * 0.5).setAttribute('opacity', '0.6');
  Pn(ground, scrub.join(' '), SP * 0.5);
  Pn(ground, `M-20 ${GROUND + 8}Q300 ${GROUND - 4} 620 ${GROUND + 6}T${W + 20} ${GROUND + 4}`, SP * 0.4).setAttribute('opacity', '0.5');
  // 흙벽 요새(오른쪽) — 총안 · 망루 · 문 · 깃발
  const fort = el('g', {}, L.houses);
  const fx0 = 600, fx1 = 940, wallTop = BASE - 110;
  let cren = `M${fx0} ${BASE + 4}L${fx0} ${wallTop}`;
  for (let x = fx0; x < fx1; x += 20) cren += ` L${x + 10} ${wallTop} L${x + 10} ${wallTop - 8} L${x + 20} ${wallTop - 8} L${x + 20} ${wallTop}`;
  cren += ` L${fx1} ${BASE + 4}Z`;
  Pt(fort, '#c9a77a', cren, SP);
  Pt(fort, '#c9a77a', `M${fx0 + 120} ${wallTop}L${fx0 + 120} ${wallTop - 60}L${fx0 + 116} ${wallTop - 66}L${fx0 + 184} ${wallTop - 66}L${fx0 + 180} ${wallTop - 60}L${fx0 + 180} ${wallTop}Z`, SP);
  Pn(fort, `M${fx0 + 140} ${wallTop - 30}l0 12 M${fx0 + 160} ${wallTop - 30}l0 12 M${fx0 + 40} ${wallTop + 30}l0 12 M${fx0 + 260} ${wallTop + 30}l0 12`, SP * 1.6);
  Pt(fort, '#3a2a1e', `M${fx0 + 70} ${BASE + 4}L${fx0 + 70} ${BASE - 40}Q${fx0 + 90} ${BASE - 62} ${fx0 + 110} ${BASE - 40}L${fx0 + 110} ${BASE + 4}Z`, SP);
  Pn(fort, Array.from({ length: 18 }, () => `M${f(fx0 + 8 + r(0, fx1 - fx0 - 20))} ${f(wallTop + 14 + r(0, 90))}l${f(r(6, 12))} 0`).join(' '), SP * 0.35).setAttribute('opacity', '0.5');
  Pn(fort, `M${fx0 + 150} ${wallTop - 66}L${fx0 + 150} ${wallTop - 120}`, SP * 0.9);
  const flag = Pt(fort, '#9c3a30', '', SP * 0.7);
  // 천막(왼쪽)
  const tents = el('g', {}, L.houses);
  ([[60, 1], [170, 0.9], [270, 0.8]] as const).forEach(([tx, s]) => {
    const w = 90 * s, h = 64 * s, by = BASE + 8;
    Pt(tents, '#ece6da', `M${tx - w / 2} ${by}L${tx} ${by - h}L${tx + w / 2} ${by}Z`, SP);
    Pn(tents, `M${tx} ${by - h}L${tx} ${by - h - 10} M${tx} ${by}L${tx - 8} ${by - h * 0.45}L${tx + 8} ${by}`, SP * 0.8);
    Pn(tents, `M${tx - w / 2} ${by}l-12 4 M${tx + w / 2} ${by}l12 4`, SP * 0.5);
  });
  // 전투 — 포연 · 총구 섬광(lights 가 켤 때만)
  const smoke: any[] = ([[420, BASE - 10], [520, BASE - 4], [330, BASE]] as const).map(([x, y]) => ({ x, y, puffs: [] as any[], nextT: 0, g: L.back }));
  const flashes = ([[430, BASE - 18], [540, BASE - 12], [350, BASE - 8], [700, BASE - 70]] as const).map(([x, y]) => el('circle', { cx: x, cy: y, r: 14, fill: 'url(#s-warm)', opacity: 0 }, L.glow));
  const dust = fogBands(L, 2);
  return {
    windows: [], lamps: [],
    update(t, dt, P, wind, S) {
      const war = !!S && S.lights >= 1;
      const fw = Math.sin(t * 5) * 3 + wind * 3;
      flag.setAttribute('d', `M${fx0 + 150} ${wallTop - 120}Q${f(fx0 + 166)} ${f(wallTop - 124 + fw * 0.3)} ${f(fx0 + 186)} ${f(wallTop - 116 + fw)}L${f(fx0 + 184)} ${f(wallTop - 100 + fw)}Q${f(fx0 + 166)} ${f(wallTop - 106 + fw * 0.3)} ${fx0 + 150} ${wallTop - 102}Z`);
      flag.setAttribute('fill', nightTint('#9c3a30', P));
      if (war) liveSmoke(smoke, t, dt, wind + 0.6, P);
      else smoke.forEach((s) => { s.puffs.forEach((p: any) => p.n.remove()); s.puffs = []; });
      flashes.forEach((fl, i) => fl.setAttribute('opacity', war ? f(Math.max(0, Math.sin(t * (5 + i) + i * 2)) ** 8) : '0'));
      dust(t, dt, wind + 0.4, war ? 0.9 : 0.35);
    },
  };
}

/** 페샤와르 기지 병원 병동 — 높은 덧문 창 · 천장 부채(펑카) · 철제 침대 셋 · 탁자 위 등 */
export function buildWard(L: Layers): SetLive {
  gradients(L.defs);
  const g = el('g', {}, L.houses), front = el('g', {}, L.front);
  const r = seeded(71);
  // 벽 · 징두리
  Pn(g, `M-10 300L${W + 10} 300 M-10 306L${W + 10} 306`, SP * 0.8);
  Pn(g, Array.from({ length: 24 }, (_, i) => `M${i * 42 + 10} 306L${i * 42 + 10} ${GROUND - 4}`).join(' '), SP * 0.4);
  Pn(g, `M-10 58L${W + 10} 58 M-10 64L${W + 10} 64`, SP * 0.8);
  // 높은 창 둘 + 덧문 + 햇살
  const shafts: SVGElement[] = [];
  [150, 660].forEach((wx) => {
    const ww = 96, wt = 92, wb = 280;
    Sh(g, R(wx - 8, wt - 8, wx + ww + 8, wb + 8), SP);
    el('path', { d: R(wx, wt, wx + ww, wb), fill: '#f4f1e6', stroke: 'currentColor', 'stroke-width': SP * 0.8 }, g);
    Pn(g, `M${wx + ww / 2} ${wt}L${wx + ww / 2} ${wb} M${wx} ${wt + 62}L${wx + ww} ${wt + 62} M${wx} ${wt + 124}L${wx + ww} ${wt + 124}`, SP * 0.45);
    // 덧문(겹친 판자 줄)
    [[wx - 44, wx - 8], [wx + ww + 8, wx + ww + 44]].forEach(([a, b]) => {
      Pt(g, '#5d7d6a', R(a, wt - 4, b, wb + 4), SP * 0.8);
      Pn(g, Array.from({ length: 18 }, (_, i) => `M${a + 3} ${wt + 6 + i * 10}L${b - 3} ${wt + 2 + i * 10}`).join(' '), SP * 0.35).setAttribute('stroke', '#efe6cf');
    });
    shafts.push(el('path', { d: `M${wx} ${wt + 20}L${wx + ww} ${wt + 20}L${wx + ww + 160} ${GROUND + 30}L${wx + 70} ${GROUND + 30}Z`, fill: 'url(#s-shaft)', opacity: 0.45 }, L.glow));
  });
  // 천장 부채 — 진자
  const punkah = el('g', {}, g);
  Pn(punkah, 'M0 0L0 34 M-150 34L150 34', SP * 0.7);
  Pt(punkah, '#ece6da', 'M-150 34L150 34L148 70Q0 76 -148 70Z', SP * 0.9);
  Pn(punkah, 'M-140 62Q0 68 140 62', SP * 0.35);
  const pk = pendulum(4, 0.4, 0.06);
  // 철제 침대 셋
  const beds = el('g', {}, L.front);
  ([[90, 0], [380, 1], [690, 2]] as const).forEach(([bx, k]) => {
    const top = GROUND - 46, w = 190;
    Pn(beds, `M${bx} ${GROUND}L${bx} ${top - 34} M${bx + w} ${GROUND}L${bx + w} ${top - 18} M${bx} ${top - 30}Q${bx + 4} ${top - 40} ${bx + 10} ${top - 30} M${bx} ${top - 14}L${bx + 10} ${top - 14}`, SP * 1.1);
    Pn(beds, Array.from({ length: 4 }, (_, i) => `M${bx + 2 + i * 2.4} ${top - 28}L${bx + 2 + i * 2.4} ${top}`).join(' '), SP * 0.4);
    Sh(beds, R(bx, top, bx + w, top + 12), SP * 0.9); // 매트리스
    Pt(beds, k === 1 ? '#7a4a3a' : '#9fb7c4', `M${bx + 40} ${top + 1}Q${bx + 110} ${top - 10 - k * 2} ${bx + w - 2} ${top - 2}L${bx + w} ${top + 14}L${bx + 40} ${top + 14}Z`, SP * 0.8); // 담요
    Sh(beds, `M${bx + 6} ${top}Q${bx + 6} ${top - 12} ${bx + 22} ${top - 12}Q${bx + 38} ${top - 12} ${bx + 38} ${top}Z`, SP * 0.7); // 베개
    Pn(beds, `M${bx + 4} ${top + 12}L${bx + w - 4} ${top + 12} M${bx + 10} ${GROUND}L${bx + 14} ${top + 12} M${bx + w - 10} ${GROUND}L${bx + w - 14} ${top + 12}`, SP * 0.7);
  });
  // 탁자 · 물병 · 등
  Sh(front, R(300, GROUND - 58, 352, GROUND - 52), SP * 0.8);
  Pn(front, `M306 ${GROUND - 52}L304 ${GROUND} M346 ${GROUND - 52}L348 ${GROUND}`, SP * 0.9);
  Sh(front, `M312 ${GROUND - 58}L312 ${GROUND - 76}Q312 ${GROUND - 82} 318 ${GROUND - 82}L318 ${GROUND - 88}L324 ${GROUND - 88}L324 ${GROUND - 82}Q330 ${GROUND - 82} 330 ${GROUND - 76}L330 ${GROUND - 58}Z`, SP * 0.7);
  Sh(front, `M336 ${GROUND - 58}L336 ${GROUND - 66}Q342 ${GROUND - 80} 348 ${GROUND - 66}L348 ${GROUND - 58}Z`, SP * 0.7);
  const lampPane = el('path', { d: `M338 ${GROUND - 66}Q342 ${GROUND - 78} 346 ${GROUND - 66}Z`, fill: PAPER }, front) as SVGPathElement;
  const lampGlow = el('circle', { cx: 342, cy: GROUND - 70, r: 60, fill: 'url(#s-warm)', opacity: 0 }, L.glow);
  // 마룻바닥
  const fb: string[] = [];
  for (let y = GROUND + 6; y < H; y += 9) fb.push(`M-10 ${y}L${W + 10} ${y}`);
  for (let i = 0; i < 36; i++) fb.push(`M${f(r(0, W))} ${f(GROUND + 6 + Math.floor(r(0, 4)) * 9)}l0 9`);
  Pn(front, fb.join(' '), SP * 0.4).setAttribute('opacity', '0.55');
  Pn(front, `M-10 ${GROUND + 1}L${W + 10} ${GROUND + 1}`, SP);
  return {
    windows: [], lamps: [],
    update(t, dt, P) {
      const a = pk.step(Math.sin(t * 1.1) * 0.5, dt);
      punkah.setAttribute('transform', `translate(480 64) rotate(${f(a * 20)})`);
      shafts.forEach((s) => s.setAttribute('opacity', f(0.45 * (1 - P.lamp))));
      const on = smooth(0.3, 0.6, P.lamp);
      lampPane.style.fill = rgb(mix(P.paper, toRGB('#fff0c4'), on));
      lampGlow.setAttribute('opacity', f(on * (0.85 + 0.08 * Math.sin(t * 9))));
    },
  };
}

/** 크라이테리언 바 · 홀번 식당 — 마호가니 카운터 · 놋쇠 난간 · 뒤 거울 · 병 선반 · 가스 등 · 모자이크 천장 아치 */
export function buildBar(L: Layers): SetLive {
  gradients(L.defs);
  const g = el('g', {}, L.houses), front = el('g', {}, L.front);
  // 천장 아치(모자이크)
  let arches = '';
  for (let x = -40; x < W + 40; x += 160) arches += `M${x} 96Q${x + 80} 20 ${x + 160} 96 `;
  Pn(g, arches, SP);
  Pn(g, Array.from({ length: 30 }, (_, i) => `M${-40 + i * 34} 70l6 -6 l6 6 l-6 6Z`).join(' '), SP * 0.4).setAttribute('opacity', '0.6');
  Pn(g, `M-10 100L${W + 10} 100 M-10 106L${W + 10} 106`, SP * 0.8);
  // 뒤 거울 셋 + 반짝 사선
  ([[120, 300], [360, 600], [660, 840]] as const).forEach(([a, b]) => {
    Pt(g, '#3a2a1e', R(a - 8, 120, b + 8, 296), SP);
    el('path', { d: R(a, 128, b, 288), fill: '#e8eef0', stroke: 'currentColor', 'stroke-width': SP * 0.6, opacity: 0.9 }, g);
    Pn(g, `M${a + 30} 140L${a + 70} 200 M${a + 50} 136L${a + 110} 226 M${b - 60} 230L${b - 30} 276`, SP * 0.35).setAttribute('opacity', '0.5');
  });
  bottleShelf(g, 130, 290, 226, 3); bottleShelf(g, 370, 590, 226, 5); bottleShelf(g, 670, 830, 226, 7);
  bottleShelf(g, 130, 290, 280, 11); bottleShelf(g, 370, 590, 280, 13); bottleShelf(g, 670, 830, 280, 17);
  const hangs = hangingLamps(g, L.glow, [240, 480, 720], 60);
  // 카운터 — 상판 · 앞판 판넬 · 놋쇠 발걸이
  const top = GROUND - 70;
  Pt(front, '#6b3b2a', R(60, top, 900, top + 10), SP);
  Pt(front, '#5a3222', R(72, top + 10, 888, GROUND - 4), SP);
  Pn(front, Array.from({ length: 12 }, (_, i) => R(84 + i * 67, top + 20, 140 + i * 67, GROUND - 14)).join(' '), SP * 0.45).setAttribute('stroke', '#efe6cf');
  Pn(front, `M60 ${GROUND - 10}L900 ${GROUND - 10}`, SP * 1.8).setAttribute('stroke', '#c9a24a');
  // 카운터 위 잔 · 맥주 꼭지
  const glasses: string[] = [];
  [180, 196, 520, 760, 780].forEach((x) => glasses.push(`M${x} ${top}L${x - 3} ${top - 14}L${x + 9} ${top - 14}L${x + 6} ${top}Z`));
  Pn(front, glasses.join(' '), SP * 0.7);
  Pn(front, `M420 ${top}L420 ${top - 30} M412 ${top - 30}L428 ${top - 30} M440 ${top}L440 ${top - 26} M432 ${top - 26}L448 ${top - 26}`, SP * 1.1);
  // 타일 바닥
  const fl: string[] = [];
  for (let y = GROUND + 6; y < H; y += 10) fl.push(`M-10 ${y}L${W + 10} ${y}`);
  for (let x = -10; x < W; x += 26) fl.push(`M${x} ${GROUND + 6}L${x - 30} ${H}`);
  Pn(front, fl.join(' '), SP * 0.35).setAttribute('opacity', '0.5');
  Pn(front, `M-10 ${GROUND + 1}L${W + 10} ${GROUND + 1}`, SP);
  return {
    windows: [], lamps: [],
    update(t, dt, _P, wind) { swingLamps(hangs, t, dt, wind); },
  };
}

/** registry.SET_IDS 와 1:1 — 스펙의 set 이름이 여기서 그리기 함수가 된다 */
export const SETS = {
  street: buildStreet,
  lab: buildLab,
  baker: buildBaker,
  harbour: buildHarbour,
  frontier: buildFrontier,
  ward: buildWard,
  bar: buildBar,
} as const;

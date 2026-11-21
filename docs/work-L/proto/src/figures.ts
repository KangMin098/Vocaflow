// Victorian figures for the Sherlock sample, built on lib/ink + lib/gait.
// Figure space: ~95 units tall, feet on y = 120, facing +x, hip above x = 40.
import { el, pen, shape, blot, paint, limb, shoe, joint, f, pt, PEN, PAPER } from '../lib/ink.ts';
import { gait } from '../lib/gait.ts';
import { spring, ease, clamp } from '../lib/motion.ts';
import { nightTint } from '../lib/daynight.ts';

export const FS = 1.06;              // figure scale in the scene
const RAD = Math.PI / 180;

export const LOOKS: Record<string, any> = {
  holmes:   { scale: 1.07, hat: 'deer',   coat: '#8c7b5f', hem: 99, cape: '#6d5f4a', back: 31.2 },
  watson:   { scale: 1.0,  hat: 'bowler', coat: '#3e4a5d', hem: 92, back: 30.6, tash: true },
  stamford: { scale: 0.95, hat: 'cap',    coat: '#7d5c3e', hem: 90, back: 29.2, scarf: '#b3412d' },
};

// hand targets relative to the shoulder (figure units); n = near arm, f = far arm
const POSES: Record<string, { n: number[]; f: number[] }> = {
  stand:     { n: [3, 31],   f: [-3, 31] },
  pocket:    { n: [7, 23],   f: [-5, 23] },
  wave:      { n: [11, -23], f: [-3, 31] },
  shake:     { n: [24, 15],  f: [-3, 31] },
  point:     { n: [29, 1],   f: [-4, 30] },
  up:        { n: [10, -28], f: [3, -29] },
  surprised: { n: [14, 7],   f: [10, 9] },
  hold:      { n: [16, -5],  f: [-2, 30] },
  talk:      { n: [19, 13],  f: [-3, 31] },
  tip:       { n: [5, -14],  f: [-3, 31] },
};

const lowElbow = (a: number[], b: number[], l1: number, l2: number) => {
  const e1 = joint(a, b, l1, l2, 1), e2 = joint(a, b, l1, l2, -1);
  return e1[1] > e2[1] ? e1 : e2;          // elbows hang down
};

export function createMan(parent: Element, id: string, opts: { x: number; dir?: 1 | -1; pose?: string }) {
  const L = LOOKS[id];
  const sc = FS * L.scale;
  const g = el('g', {}, parent);
  const fig = el('g', {}, g);

  const farArm = L.coat === '#ece6da' ? limb(fig, 3.6) : solidLimb(limb(fig, 3.6), L.coat);
  const legs = [solidLimb(limb(fig, 4.2), '#2b2a2a'), solidLimb(limb(fig, 4.2), '#2b2a2a')];
  const shoes = [blot(fig), blot(fig)];
  const coat = paint(fig, L.coat);
  const seam = pen(fig, PEN * 0.6);
  const buttons = blot(fig);
  const neck = limb(fig, 3.0);
  const scarfTail = L.scarf ? paint(fig, L.scarf, PEN * 0.8) : null;
  const head = el('ellipse', { rx: 3.7, ry: 4.7, fill: PAPER, stroke: 'currentColor', 'stroke-width': PEN }, fig);
  const hair = blot(fig);
  const tash = L.tash ? pen(fig, PEN * 0.9) : null;
  const hatG = el('g', {}, fig);
  const hat = blot(hatG);
  const hatLine = pen(hatG, PEN * 0.5);
  const scarf = L.scarf ? paint(fig, L.scarf, PEN * 0.8) : null;
  const cape = L.cape ? paint(fig, L.cape) : null;
  const capeLine = L.cape ? pen(fig, PEN * 0.55) : null;
  const nearArm = L.coat === '#ece6da' ? limb(fig, 3.6) : solidLimb(limb(fig, 3.6), L.coat);
  const handN = el('ellipse', { rx: 1.7, ry: 1.5, fill: PAPER, stroke: 'currentColor', 'stroke-width': PEN * 0.7 }, fig);
  const tubeG = el('g', {}, fig);
  const tube = shape(tubeG, PEN * 0.7);
  const liquid = el('path', { fill: '#b3412d', stroke: 'none' }, tubeG);

  const walk = gait({ kind: 'walk', period: 0.92 });
  const speed = walk.speed * sc;
  const hand = { n: [spring(70, 12), spring(70, 12)], f: [spring(70, 12), spring(70, 12)] };
  const tail = spring(30, 4);
  let phase = Math.random(), go = 0, started = false;

  const st: any = {
    g, id, x: opts.x, dir: opts.dir ?? 1, pose: opts.pose ?? 'stand', target: null as null | number, after: null as null | string,
    jumpT: -9, tipT: -9, holding: false,
    walkTo(x: number, after?: string) { if (Math.abs(x - st.x) < 1) { if (after) st.pose = after; return; } st.target = x; st.after = after ?? null; st.dir = x > st.x ? 1 : -1; if (!['wave'].includes(st.pose)) st.pose = 'stand'; },
    snapTo(x: number, after?: string) { st.x = x; st.target = null; if (after) st.pose = after; },
    jump(t: number) { st.jumpT = t; },
    face(d: 1 | -1) { st.dir = d; },
    draw(t: number, dt: number, P: any, wind: number) {
      // locomotion: ease in, travel at exactly gait speed, ease out onto the mark
      let goT = 0;
      if (st.target !== null) {
        const rem = Math.abs(st.target - st.x);
        goT = clamp(rem / (speed * 0.45), 0.25, 1);
        if (rem < 0.6) { st.x = st.target; st.target = null; goT = 0; if (st.after) st.pose = st.after; }
      }
      go += (goT - go) * Math.min(1, dt * 6);
      if (go < 0.01 && st.target === null) go = 0;
      phase += (dt / walk.period) * go;
      if (st.target !== null) st.x += st.dir * speed * dt * go;
      const ju = (t - st.jumpT) / 0.42;
      const jy = ju >= 0 && ju < 1 ? -11 * Math.sin(Math.PI * ju) : 0;
      g.setAttribute('transform', `translate(${f(st.x)} ${f(opts.y ?? 0)}) scale(${f(st.dir * sc)} ${f(sc)}) translate(-40 ${f(-120 + jy)})`);

      const p = walk.pose(phase, go);
      const b = p.bob;
      p.feet.forEach((fo, i) => { legs[i].draw([p.hip, fo.knee, fo.ankle], [0.3, 0.8]); shoe(shoes[i], fo.ankle, fo.pitch); });
      fig.insertBefore(legs[p.front].g, coat); fig.insertBefore(shoes[p.front], coat);

      // coat drawn around the forward knee so the hem opens with the stride
      const kF = p.feet[p.front].knee, aF = p.feet[p.front].ankle;
      const sh = [41, 41 + b], hemY = L.hem;
      const fx = Math.max(kF[0] + 2.4, 46.6);
      coat.setAttribute('d', `M${f(sh[0] - 6)} ${f(sh[1] + 1)} Q${f(sh[0] - 1)} ${f(sh[1] - 2.4)} ${f(sh[0] + 5)} ${f(sh[1] + 1)} L${f(fx - 0.6)} ${f(70 + b)} Q${f(fx)} ${f(82 + b * 0.5)} ${f(Math.max(fx, aF[0] - 4))} ${hemY} L${f(L.back)} ${hemY + 1} L${f(33.2)} ${f(70 + b)}Z`);
      coat.setAttribute('fill', nightTint(L.coat, P));
      seam.setAttribute('d', `M${f(sh[0] + 2.6)} ${f(sh[1] + 4)} L${f(sh[0] + 3.8)} ${f(66 + b)} M${f(L.back + 3)} ${f(72 + b)} L${f(46.4)} ${f(72.6 + b)}`);
      buttons.setAttribute('d', [52, 58, 64].map((y) => `M${f(sh[0] + 5.4)} ${f(y + b)} a0.7 0.7 0 1 0 0.1 0`).join(' '));
      neck.draw([[41.4, 41 + b], [41.8, 35.4 + b]], [0.2, 0.2]);

      // head and hat
      const hc = [42.6, 31.2 + b];
      head.setAttribute('cx', f(hc[0])); head.setAttribute('cy', f(hc[1]));
      hair.setAttribute('d', `M${f(hc[0] - 3.8)} ${f(hc[1] - 1.5)} Q${f(hc[0] - 4.4)} ${f(hc[1] + 2.6)} ${f(hc[0] - 2)} ${f(hc[1] + 3.6)} L${f(hc[0] - 1.6)} ${f(hc[1] - 1)}Z`);
      if (tash) tash.setAttribute('d', `M${f(hc[0] + 1.6)} ${f(hc[1] + 2.2)} q1.6 0.9 3.2 0`);
      const tu = (t - st.tipT) / 1.6, tip = tu > 0 && tu < 1 ? (tu < 0.25 ? ease(tu / 0.25) : tu < 0.7 ? 1 : 1 - ease((tu - 0.7) / 0.3)) : 0;
      hatG.setAttribute('transform', `translate(0 ${f(-tip * 5)}) rotate(${f(-tip * 10)} ${f(hc[0])} ${f(hc[1] - 4)})`);
      const [hx, hy] = hc;
      if (L.hat === 'bowler') {
        hat.setAttribute('d', `M${f(hx - 6.4)} ${f(hy - 3.6)} L${f(hx + 6.6)} ${f(hy - 3.6)} Q${f(hx + 4.4)} ${f(hy - 5)} ${f(hx + 4)} ${f(hy - 8)} Q${f(hx)} ${f(hy - 11)} ${f(hx - 3.8)} ${f(hy - 8)} Q${f(hx - 4.2)} ${f(hy - 5)} ${f(hx - 6.4)} ${f(hy - 3.6)}Z`);
        hatLine.setAttribute('d', '');
      } else if (L.hat === 'deer') {
        hat.setAttribute('d', `M${f(hx - 8.6)} ${f(hy - 2.6)} Q${f(hx - 5.2)} ${f(hy - 4.4)} ${f(hx - 4.4)} ${f(hy - 6.4)} Q${f(hx - 3.4)} ${f(hy - 10.6)} ${f(hx + 0.6)} ${f(hy - 10.4)} Q${f(hx + 4.6)} ${f(hy - 10.2)} ${f(hx + 4.8)} ${f(hy - 5.8)} Q${f(hx + 6.8)} ${f(hy - 4.6)} ${f(hx + 9.2)} ${f(hy - 3.2)} Q${f(hx + 3)} ${f(hy - 2.4)} ${f(hx - 1)} ${f(hy - 3.2)} Q${f(hx - 5)} ${f(hy - 2.2)} ${f(hx - 8.6)} ${f(hy - 2.6)}Z`);
        hatLine.setAttribute('d', `M${f(hx - 2.4)} ${f(hy - 4.4)} L${f(hx - 2.8)} ${f(hy + 0.6)} M${f(hx + 0.6)} ${f(hy - 10.4)} l0 -1.4`);
        hatLine.setAttribute('stroke', '#efe6cf');
      } else {
        hat.setAttribute('d', `M${f(hx - 4.6)} ${f(hy - 3.4)} Q${f(hx - 5)} ${f(hy - 9.6)} ${f(hx + 1.4)} ${f(hy - 9.4)} Q${f(hx + 5.4)} ${f(hy - 8.6)} ${f(hx + 5.6)} ${f(hy - 5.2)} L${f(hx + 9)} ${f(hy - 3.8)} Q${f(hx + 5)} ${f(hy - 2.8)} ${f(hx - 4.6)} ${f(hy - 3.4)}Z`);
        hatLine.setAttribute('d', '');
      }
      if (scarf) {
        scarf.setAttribute('d', `M${f(hx - 4.6)} ${f(hy + 4.6)} Q${f(hx)} ${f(hy + 8.4)} ${f(hx + 4)} ${f(hy + 4.8)} L${f(hx + 4.4)} ${f(hy + 7.6)} Q${f(hx)} ${f(hy + 11)} ${f(hx - 4.8)} ${f(hy + 7.4)}Z`);
        scarf.setAttribute('fill', nightTint(L.scarf, P));
        const flow = tail.step(-5 - speed * 0.06 * go - wind * 4 + Math.sin(t * 7) * 0.6, dt);
        scarfTail!.setAttribute('d', `M${f(hx - 3.6)} ${f(hy + 6)} Q${f(hx - 6 + flow * 0.4)} ${f(hy + 9)} ${f(hx - 4 + flow)} ${f(hy + 16 + flow * 0.2)} L${f(hx - 1 + flow * 0.9)} ${f(hy + 16.6 + flow * 0.2)} Q${f(hx - 3 + flow * 0.3)} ${f(hy + 10)} ${f(hx - 0.8)} ${f(hy + 7.4)}Z`);
        scarfTail!.setAttribute('fill', nightTint(L.scarf, P));
      }
      if (cape) {
        cape.setAttribute('d', `M${f(sh[0] - 7)} ${f(sh[1] + 0.6)} Q${f(sh[0] - 1)} ${f(sh[1] - 2.6)} ${f(sh[0] + 6)} ${f(sh[1] + 0.8)} Q${f(sh[0] + 10)} ${f(sh[1] + 9)} ${f(sh[0] + 10.4)} ${f(sh[1] + 19)} Q${f(sh[0])} ${f(sh[1] + 21.4)} ${f(sh[0] - 10.6)} ${f(sh[1] + 19.6)} Q${f(sh[0] - 10.2)} ${f(sh[1] + 8)} ${f(sh[0] - 7)} ${f(sh[1] + 0.6)}Z`);
        cape.setAttribute('fill', nightTint(L.cape, P));
        capeLine!.setAttribute('d', `M${f(sh[0] + 2)} ${f(sh[1] + 3)} Q${f(sh[0] + 3)} ${f(sh[1] + 12)} ${f(sh[0] + 2.6)} ${f(sh[1] + 20)}`);
      }

      // arms: hands chase a target through springs (swing while walking, key poses otherwise)
      const shF = [sh[0] - 1, sh[1] + 2], shN = [sh[0] + 1.6, sh[1] + 2.4];
      const legSwing = (p.feet[0].ankle[0] - 40) / (walk.stride / 2);
      let tn: number[], tf: number[];
      const ps = POSES[st.pose] || POSES.stand;
      if (st.pose === 'stand' || st.pose === 'pocket') {
        const aN = legSwing * 15 * go * RAD, aF = -legSwing * 17 * go * RAD;
        tn = go > 0.05 ? [Math.sin(aN) * 31 + 2, Math.cos(aN) * 31] : ps.n;
        tf = go > 0.05 ? [Math.sin(aF) * 31 - 2, Math.cos(aF) * 31] : ps.f;
      } else { tn = ps.n.slice(); tf = ps.f.slice(); }
      if (st.pose === 'wave') tn = [tn[0] + 3 * Math.sin(t * 9), tn[1] + Math.abs(Math.cos(t * 9))];
      if (st.pose === 'talk') tn = [tn[0] + 1.5 * Math.sin(t * 4.3), tn[1] - 2 * Math.abs(Math.sin(t * 3.1))];
      if (tip > 0) tn = [hc[0] - shN[0] + 3, hc[1] - shN[1] - 6 - tip * 5];
      if (!started) { hand.n[0].x = tn[0]; hand.n[1].x = tn[1]; hand.f[0].x = tf[0]; hand.f[1].x = tf[1]; started = true; }
      const HN = [shN[0] + hand.n[0].step(tn[0], dt), shN[1] + hand.n[1].step(tn[1], dt)];
      const HF = [shF[0] + hand.f[0].step(tf[0], dt), shF[1] + hand.f[1].step(tf[1], dt)];
      farArm.draw([shF, lowElbow(shF, HF, 17, 16), HF], [0.2, 0.5]);
      nearArm.draw([shN, lowElbow(shN, HN, 17, 16), HN], [0.2, 0.4]);
      handN.setAttribute('cx', f(HN[0])); handN.setAttribute('cy', f(HN[1]));
      tubeG.style.display = st.holding ? '' : 'none';
      if (st.holding) {
        tube.setAttribute('d', `M${f(HN[0] - 1.2)} ${f(HN[1] - 11)} L${f(HN[0] - 1.2)} ${f(HN[1] + 1)} Q${f(HN[0])} ${f(HN[1] + 2.6)} ${f(HN[0] + 1.2)} ${f(HN[1] + 1)} L${f(HN[0] + 1.2)} ${f(HN[1] - 11)}`);
        liquid.setAttribute('d', `M${f(HN[0] - 1)} ${f(HN[1] - 4)} L${f(HN[0] - 1)} ${f(HN[1] + 0.8)} Q${f(HN[0])} ${f(HN[1] + 2.2)} ${f(HN[0] + 1)} ${f(HN[1] + 0.8)} L${f(HN[0] + 1)} ${f(HN[1] - 4)}Z`);
      }
    },
  };
  return st;
}

function solidLimb(l: any, colour: string) {
  const n = l.g.querySelector('path');
  n.classList.remove('pp'); n.setAttribute('fill', colour);
  return l;
}

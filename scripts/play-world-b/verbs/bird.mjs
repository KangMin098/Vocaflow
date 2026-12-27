// scripts/play-world-b/verbs/bird.mjs
import { pose } from './motion.mjs'
const paint = {
  red: ['#ffe2a1', '#f77442', '#be3920', '#67211b'],
  navy: ['#6f99a0', '#31505f', '#152735'],
  ivory: ['#fffce0', '#ffdb9a', '#bd673c'],
  brass: ['#ffefa0', '#f2ac30', '#974211'],
  blue: ['#a7f4e8', '#43b7b0', '#19717b', '#124253'],
  oak: ['#fbd98e', '#cc803e', '#75321d'],
  black: ['#615053', '#291c28', '#170e13'],
}
export const stock = `<svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs>
${Object.entries(paint)
  .map(
    ([name, colors]) =>
      `<radialGradient id="${name}" cx=".34" cy=".14" r=".95">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</radialGradient>`
  )
  .join('')}
<g id="pin"><circle cy="2" r="6" fill="#602c21"/><circle r="6" fill="url(#brass)"/><path d="M-3 2L3 -2" stroke="#994819" stroke-width="2"/></g>
<g id="wheel">
<circle r="23" fill="url(#black)"/><circle cy="-1" r="18" fill="url(#red)" stroke="#ffbd5a" stroke-width="2"/>
${Array.from({ length: 6 }, (_, i) => `<path transform="rotate(${60 * i})" d="M-3 -9Q-5 -16 0 -16T3 -9Z" fill="#69281a"/>`).join('')}
<use href="#pin"/></g>
<g id="cargo">
<path d="M0 0L12 -9H80V60L68 69H0Z" fill="#8c4426"/><path d="M0 0L12 -9H80L68 0Z" fill="#ffe8aa"/>
<rect width="68" height="69" rx="4" fill="url(#oak)"/>
<path d="M9 10H59V60H9Z" fill="#b46031" stroke="#ffcf79" stroke-width="3"/>
<path d="M10 18L19 10L59 51L51 60Z" fill="url(#oak)"/>
${[7, 61].map((x) => [7, 62].map((y) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#803f25"/>`).join('')).join('')}
</g>
<g id="wing"><path d="M-51 -11 Q-34 -23 -9 -20C28 -16 29 15 5 21Q-27 24 -51 -11Z" fill="url(#blue)" stroke="#125163" stroke-width="3"/>
<path d="M-39 -9Q-24 6 -13 4M-28 -12Q-18 -4 -9 -5" fill="none" stroke="#98e0d4" stroke-width="4" stroke-linecap="round"/><use href="#pin"/></g>
</defs></svg>`
const shift = (x, y, a = 0) => 'translate(' + x + ' ' + y + ') rotate(' + a + ')'
export function bird(action, t) {
  const { x, face, box, angle, brake, lean, tail, blink } = pose(action, t)
  const head = face * 22,
    width = 1 - Math.abs(face)
  const eye = (
    side
  ) => `<g transform="${shift(13 * face + side * 21, -5)}" opacity="${Math.min(1, Math.max(0, (side * face + 0.56) * 5))}">
    <ellipse rx="11" ry="14" fill="#fff4cd"/>
    ${blink ? '<path d="M-7 0 Q0 4 7 0" fill="none" stroke="#45211b" stroke-width="4"/>' : `<ellipse cx="${face * 3}" rx="7.6" ry="10" fill="url(#black)"/><circle cx="${face * 3 - 2}" cy="-4" r="3" fill="white"/>`}
  </g>`
  return `<svg aria-hidden="true" viewBox="0 0 360 294">
  <ellipse cx="180" cy="258" rx="166" ry="22" fill="#481e1a" opacity=".42"/>
  <path d="M12 226H348L356 249Q356 261 341 261H19Q4 261 4 249Z" fill="url(#oak)" stroke="#6f3720" stroke-width="3"/>
  <path d="M17 215H343L355 235H5Z" fill="#ffdb98"/>
  <path d="M10 234H350" stroke="#60251d" stroke-width="6"/>
  <path d="M12 232H348" stroke="#ecac45" stroke-width="3"/>
  <path d="M32 248H328" stroke="#73351d" stroke-width="7" stroke-linecap="round"/>
  <path d="M32 247H328" stroke="#ffd075" stroke-width="3" stroke-dasharray="5 11"/>
  <use href="#cargo" x="${box}" y="161"/>
  <g transform="${shift(x, 207)}">
    <ellipse cy="23" rx="67" ry="5" fill="#492319" opacity=".66"/>
    <rect x="-61" y="-29" width="122" height="34" rx="10" fill="url(#navy)" stroke="#112d36" stroke-width="3"/>
    <path d="M48 -14H72M-48 -14H-61" stroke="#6b3319" stroke-width="12"/>
    <rect x="65" y="-34" width="11" height="42" rx="4" fill="url(#brass)"/>
    ${[-34, 34].map((z) => `<use href="#wheel" transform="${shift(z, 0, angle)}"/>`).join('')}
    <path d="M-34 0H34" stroke="#7f4125" stroke-width="9" stroke-linecap="round" transform="translate(${9 * Math.sin((angle * Math.PI) / 180)} ${-9 * Math.cos((angle * Math.PI) / 180)})"/>
    <g transform="${shift(-59, -22, 8 - brake * 36)}">
    <path d="M0 0L-12 -45" stroke="#502a18" stroke-width="10" stroke-linecap="round"/>
    <path d="M0 0L-12 -45" stroke="#fdd17b" stroke-width="5"/>
    <circle cx="-12" cy="-45" r="11" fill="url(#red)" stroke="#7a3119" stroke-width="3"/>
    <use href="#pin"/></g>
    <g transform="${shift(0, -16 + brake * 16)}">
    <rect x="-7" y="0" width="14" height="21" fill="url(#brass)"/><rect x="-18" y="14" width="36" height="9" rx="3" fill="url(#red)" stroke="#69271e" stroke-width="1.5"/></g>
    <g transform="${shift(0, -30, lean)}">
    <g transform="${shift(-face * 39, -27, tail)}"><path d="M0 8Q${-36 * face} -12 ${-30 * face} -37Q${-3 * face} -28 8 0Z" fill="url(#blue)" stroke="#184859" stroke-width="3"/></g>
    <path d="M-49 -6 Q-74 -72 -2 -87 Q63 -80 49 -6Q3 14 -49 -6" fill="url(#red)" stroke="#81321a" stroke-width="3"/>
    <ellipse cx="${face * 28}" cy="-31" rx="${18 + 12 * width}" ry="29" fill="url(#ivory)"/>
    <g transform="${shift(head, -89)}">
    <path d="M-9 -38 Q-32 -70 -6 -63Q1 -61 0 -49Q10 -74 20 -55L9 -34Z" fill="url(#red)" stroke="#843827" stroke-width="3"/>
    <ellipse cy="6" rx="49" ry="45" fill="#76281c"/>
    <ellipse rx="49" ry="45" fill="url(#red)" stroke="#9b3921" stroke-width="2"/>
    <ellipse cx="${face * 14}" cy="10" rx="34" ry="28" fill="url(#ivory)"/>
    ${eye(-1)}${eye(1)}
    <path d="M${face * 28 - 14 * width} 9 Q${face * 42} -1 ${face * 54 + 16 * width} 12 L${face * 30} 22 L${face * 28 - 14 * width} 9" fill="url(#brass)" stroke="#a0511b" stroke-width="2"/>
    <path d="M-32 -24Q-24 -33 -8 -35" fill="none" stroke="#ffbd83" stroke-width="4" stroke-linecap="round"/>
    </g>
    <path d="M-37 -4Q-4 5 37 -4" fill="none" stroke="#913a28" stroke-width="4"/>
    ${[-1, 1]
      .map((side) => {
        const sideView = Math.max(0, face * side)
        return `<use href="#wing" transform="${shift(-side * (43 - 33 * sideView), -30, -side * (tail + 10))} scale(${side * (0.18 + 0.82 * sideView)} 1)" opacity="${Math.max(0, Math.min(1, (side * face + 0.4) * 3))}"/>`
      })
      .join('')}
    </g>
  </g>
  </svg>`
}

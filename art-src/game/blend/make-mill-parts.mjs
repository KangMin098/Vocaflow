// art-src/game/blend/make-mill-parts.mjs
// Run from the repo root. Six original mechanical and botanical pieces at 2x.
// Each cell has a 256-unit view box, centered on the axle. The paper sidewalls
// are offset in world space by the renderer, so light stays above turning rims.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const sharp = createRequire(resolve('apps/web/package.json'))('sharp')
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const palettes = {
  honey: ['fff5ad','ffce50','f09422','c2621c'],
  cut: ['ffcf55','cc7120','873d17','572817'],
  cream: ['fffbe3','fff0c8','ffe4a9','f7cc8d'],
  mint: ['6ad9ba','25938a','10655f','073b43'],
  well: ['041f27','063b43','115357','327a73'],
  rose: ['fff3cb','ff9c87','ef4f66','a92153'],
  leaf: ['d9ee7a','86c854','419450','1a5d41'],
}
const defs = Object.entries(palettes).map(([name, colors]) =>
  `<linearGradient id="${name}" x1="20%" y1="0%" x2="65%" y2="100%">` +
  colors.map((c,i) => `<stop offset="${i/3}" stop-color="#${c}"/>`).join('') + '</linearGradient>').join('') +
  '<radialGradient id="shade"><stop stop-color="#231208" stop-opacity=".84"/><stop offset=".68" stop-color="#331a11" stop-opacity=".55"/><stop offset="1" stop-color="#482411" stop-opacity="0"/></radialGradient>'
const disk = (radius, fill, y = 0, attr = '') => `<circle r="${radius}" cy="${y}" fill="${fill}" ${attr}/>`
const stroke = (radius, color, width, attr = '') => disk(radius,'none',0,`stroke="${color}" stroke-width="${width}" ${attr}`)
// 20 teeth, pitch radius 100. Rounded tips and fillets fit the opposing roots.
const point = (a,r) => [Math.cos(a)*r,Math.sin(a)*r].map(n=>n.toFixed(3)).join(' ')
const profile = repeat(20, i => {
  const p = (t,r) => point((i+t)*Math.PI/10,r)
  return `${i?'L':'M'}${p(-.5,89)} L${p(-.34,89)} Q${p(-.26,89)} ${p(-.255,93)}
    L${p(-.163,106)} Q${p(-.14,109)} ${p(-.065,109)}
    L${p(.065,109)} Q${p(.14,109)} ${p(.163,106)}
    L${p(.255,93)} Q${p(.26,89)} ${p(.34,89)}`
}) + 'Z'
const rim = `<path d="${profile}" fill="url(#honey)" stroke="#8e4917" stroke-width="1.5"/>
  <path d="${profile}" fill="none" stroke="#ffed93" stroke-width="2.6" transform="scale(.976)"/>` +
  repeat(20, i => `<g transform="rotate(${i*18})"><path d="M89 -5L104 -2L104 2L89 5Z" fill="#b45110" opacity=".25"/>
  <path d="M91 5L104 2" stroke="#fff1b5" stroke-width="1.6"/></g>`) + disk(88,'url(#cut)')
const face = disk(87,'#71351d',4) + disk(86,'url(#honey)') + disk(81,'url(#cut)') +
  disk(78,'url(#mint)',1) + disk(72,'#6a401b',2) + disk(70,'url(#cream)') +
  stroke(67,'#fffbe4',1.7) + stroke(63,'#ce9359',1.2,'stroke-dasharray="3 5" opacity=".6"') +
  repeat(4,i=>`<g transform="rotate(${i*90+45}) translate(75 0)">${disk(3,'#074748',1)}${disk(2.7,'url(#honey)')}</g>`)
const socket = disk(108,'#51b09a',3) + disk(108,'#052e31') +
  `<path d="${profile}" fill="url(#well)" transform="scale(.972)"/>` +
  disk(86,'#062a30') + disk(81,'url(#well)',3) + stroke(76,'#8dd9c1',2,'stroke-dasharray="7 9" opacity=".8"') +
  '<rect x="-32" y="25" width="64" height="10" rx="5" fill="#05343b"/><rect x="-32" y="22" width="64" height="10" rx="5" fill="#ffe390"/>'
const petal = '<path d="M0 100 C-88 64 -68 -50 -3 -108 Q0 -111 3 -108 C68 -50 88 64 0 100" fill="url(#rose)" stroke="#ffe1b2" stroke-width="2"/>' +
  '<path d="M0 97Q-20 1 0 -106Q-70 26 0 97" fill="#ffeaca" opacity=".4"/><path d="M0 95Q30 10 0 -106Q66 16 0 95" fill="#b52055" opacity=".24"/>'
const pad = '<path d="M0 0L100 -43A111 99 0 1 0 110 -10Z" fill="#20513e" transform="translate(0 9)"/>' +
  '<path d="M0 0L100 -43A111 99 0 1 0 110 -10Z" fill="url(#leaf)" stroke="#d9ee83" stroke-width="2"/>' +
  repeat(11,i=>`<path d="M0 0 Q34 -9 93 0" stroke="#e3f697" stroke-width="2" opacity=".44" fill="none" transform="rotate(${i*31+4})"/>`)
const cells = [rim, face, socket, disk(127,'url(#shade)'), petal, pad]
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="3072" height="2048" viewBox="0 0 768 512">
  <defs>${defs}</defs>${repeat(6, i=>`<g transform="translate(${128+i%3*256} ${128+Math.floor(i/3)*256})">${cells[i]}</g>`)}</svg>`
const {data,info} = await sharp(Buffer.from(svg)).resize(1536).ensureAlpha().raw().toBuffer({resolveWithObject:true})
let seed = 8301
for (let i=0; i<data.length; i+=4) {
  if (!data[i+3] || (i/4 >= 1536*512 && i/4%1536<512)) continue
  seed = (Math.imul(1664525, seed)+1013904223)>>>0
  const fiber = (seed/4294967296-.5)*21
  for (let c=0;c<3;c++) data[i+c] = Math.max(0, Math.min(255, data[i+c]+fiber))
}
await sharp(data,{raw:info}).webp({quality:92,alphaQuality:100,effort:5}).toFile('apps/web/public/kids/papercut/blend/parts.webp')

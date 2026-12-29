// art-src/game/stamp/make-press-parts.mjs
// Run at repository root. Paper press: moving flywheel, fixed axle, two type
// blocks, ink pad and roller. All letters and prompts stay in the game.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const sharp = createRequire(resolve('apps/web/package.json'))('sharp')
const colors = {
  brass: ['fff1a0','ffbd35','dc7215','96421b'],
  copper: ['bd5a20','783712','ffc34a','fff7ba'],
  ink: ['448b79','1d635e','10433f','0c302f'],
  coral: ['ffbd79','ee6f38','bb3b24','8a2518'],
  paper: ['fffbe4','ffe5ae','e5ae61','b66b2f'],
  print: ['ff926c','ff7950','c9432b','702117'],
}
const defs = Object.entries(colors).map(([id,values]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${id === 'print'?0:.2}" y2="1">`+
  values.map((v,j)=>`<stop offset="${j/3}" stop-color="#${v}"/>`).join('')+'</linearGradient>').join('') +
  '<radialGradient id="shade"><stop stop-color="#512616" stop-opacity=".85"/><stop offset=".65" stop-color="#743112" stop-opacity=".55"/><stop offset="1" stop-color="#743112" stop-opacity="0"/></radialGradient>'
const disc = (r, id, y=0) => `<circle r="${r}" cy="${y}" fill="url(#${id})"/>`
const box = (w,h,r,id,y=0) => `<rect x="${-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="${r}" fill="url(#${id})"/>`
const hub = disc(90,'copper',4)+disc(90,'brass')+disc(83,'copper')+disc(78,'ink')+
  Array.from({length:6},(_,i)=>`<g transform="rotate(${60*i})">
    <path d="M-21 -68Q0 -78 21 -68L9 -30H-9Z" fill="#103935"/>
    <path d="M-21 -68Q0 -78 21 -68" stroke="#67b598" stroke-width="3" fill="none"/>
    <g transform="rotate(30)"><path d="M-7 -79H7L13 -18H-13Z" fill="url(#brass)"/>
    ${disc(5,'copper',-63)}${disc(4,'brass',-64)}</g></g>`).join('')
const pin = disc(38,'copper',4)+disc(38,'paper')+disc(26,'copper')+disc(22,'coral',-2)+disc(15,'brass',-3)
const tile = (active) => box(90,96,20,active?'copper':'paper',6)+box(90,96,20,active?'brass':'paper')+
  box(81,88,16,active?'copper':'paper')+box(76,83,14,active?'ink':'paper',1)+
  (active?'<path d="M-19 21H19" stroke="#fff4c9" stroke-width="7" stroke-linecap="round"/>':disc(9,'copper',2))
const pad = box(343,94,42,'copper',8)+box(343,94,42,'brass')+box(332,84,39,'ink')+
  box(311,69,33,'copper')+box(302,63,30,'coral')+
  '<path d="M-118 38H118" stroke="#fff3af" stroke-dasharray="6 7" stroke-width="2" opacity=".76"/>'
const roller = box(427,78,9,'print')+
  '<path d="M-192 -35H192" stroke="#ffbc85" opacity=".5" stroke-width="3"/>' +
  [-1,1].map(n=>`<g transform="translate(${n*204} 0)">${box(10,78,2,'brass')}</g>`).join('')
const pieces = [[104,104,hub],[256,50,pin],[365,64,tile(true)],[470,64,tile(false)],
  [592,64,disc(63,'shade')],[434,179,pad],[226,284,roller]]
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2688" height="1344" viewBox="0 0 672 336"><defs>${defs}</defs>
  ${pieces.map(([x,y,p])=>`<g transform="translate(${x} ${y})">${p}</g>`).join('')}</svg>`
const {data,info} = await sharp(Buffer.from(svg)).resize(1344).ensureAlpha().raw().toBuffer({resolveWithObject:true})
let seed=65729
for(let j=0;j<data.length;j+=4){
  if(!data[j+3])continue
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const fiber=(seed/4294967296-.5)*27
  for(let i=0;i<3;i++) data[j+i]=Math.min(255,Math.max(0,data[j+i]+fiber))
}
await sharp(data,{raw:info}).webp({quality:92,alphaQuality:100,effort:5}).toFile('apps/web/public/kids/papercut/stamp/press.webp')

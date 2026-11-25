import {escapeXML as e} from './render.js';
export const END=240;
const keys=[[0,658,331],[22,665,321],[60,603,367],[96,603,367],[168,677,270],[205,670,259],[240,670,259]];
export function poseAt(frame){
 const f=Math.max(0,Math.min(END,Number(frame)||0));let a=keys[0],b=keys.at(-1);
 for(let i=1;i<keys.length;i++)if(f<=keys[i][0]){a=keys[i-1];b=keys[i];break;}
 const t=b[0]===a[0]?0:(f-a[0])/(b[0]-a[0]),s=t*t*(3-2*t);
 return {frame:f,x:a[1]+(b[1]-a[1])*s,y:a[2]+(b[2]-a[2])*s,grasp:f>=90,look:Math.max(0,Math.min(1,(f-145)/65)),phase:f<30?'앞발을 움직이다':f<75?'주머니에 앞발을 넣다':f<110?'안에서 시계를 잡다':f<205?'시계를 밖으로 꺼내다':'시계를 꺼내어 보다'};
}
export function drawScene(scene,frame=0,cue=null,staging){
 const p=poseAt(frame),alice=scene.entities.find(x=>x.look.id==='girl'),rabbit=scene.entities.find(x=>x.look.id==='rabbit');
 const out=cue==='out',its=cue==='its';
 const arm=`M621 273C643 281 ${p.x+13} ${p.y-29} ${p.x+10} ${p.y-4}Q${p.x+1} ${p.y+8} ${p.x-8} ${p.y-2}C${p.x-8} ${p.y-22} 625 313 611 296Z`;
 const actor = (name) => staging?.[name] ?? {x:0,y:0,stride:0};
 const girl=actor('alice'), rabbitPose=actor('rabbit');
 const shift=({x,y,opacity=1})=>(x||y?` transform="translate(${x} ${y})"`:'')+(opacity<1?` opacity="${opacity}"`:'');
 const leg=(angle,x,y)=>angle?` transform="rotate(${angle} ${x} ${y})"`:'';
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560" role="group" aria-labelledby="scene-title scene-desc"><title id="scene-title">${e(staging?.title??'앨리스와 흰 토끼 · 주머니에서 시계를 꺼내다')}</title><desc id="scene-desc">${e(staging?.description??(`${p.phase}. 시계는 토끼 자신의 조끼 주머니 안에서 밖으로 나온다.`))}</desc>
 <defs><radialGradient id="paper" cx=".3" cy=".2" r="1"><stop stop-color="#fcf8eb"/><stop offset="1" stop-color="#e9e3d5"/></radialGradient><radialGradient id="fur" cx=".3" cy=".2" r=".9"><stop stop-color="#fffdf3"/><stop offset=".7" stop-color="#edeadd"/><stop offset="1" stop-color="#c9c8bc"/></radialGradient><radialGradient id="dress" cx=".3" cy=".2" r=".9"><stop stop-color="#b9acc9"/><stop offset=".75" stop-color="#9b8aaa"/><stop offset="1" stop-color="#766483"/></radialGradient><radialGradient id="hair"><stop stop-color="#6d5c62"/><stop offset="1" stop-color="#463d45"/></radialGradient><radialGradient id="vest" cx=".3" cy=".15" r="1"><stop stop-color="#e0c68e"/><stop offset="1" stop-color="#b8945f"/></radialGradient><radialGradient id="gold" cx=".3" cy=".2" r=".8"><stop stop-color="#fff1bc"/><stop offset="1" stop-color="#b68a3f"/></radialGradient><marker id="arrow" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="none" stroke="#875822" stroke-width="1.5"/></marker></defs>
 <rect width="800" height="560" fill="url(#paper)"/>
 <path d="M0 370Q144 317 327 374T800 359V560H0Z" fill="#dce1cd"/><path d="M0 431Q207 390 419 429T800 421" fill="none" stroke="#bcc5aa" stroke-width="2"/>
 <g fill="none" stroke="#a4ad91" stroke-linecap="round"><path d="M60 404l-3-19m3 19 7-12M739 419l4-21m-4 21-7-10M384 452l-3-16m3 16 8-9M93 491l8-18m-8 18-3-12M712 498l-3-18m3 18 8-11"/></g>
 <g opacity=".14" fill="#8d7a5d"><circle cx="50" cy="50" r="1"/><circle cx="703" cy="116" r="1"/><circle cx="396" cy="70" r="1"/><circle cx="344" cy="190" r="1"/><circle cx="105" cy="280" r="1"/><circle cx="755" cy="310" r="1"/></g>
 <ellipse cx="${234+girl.x}" cy="473" rx="91" ry="11" fill="#9ca78a" opacity=".25"/><ellipse cx="${591+rabbitPose.x}" cy="474" rx="89" ry="11" fill="#9ca78a" opacity="${.25*(rabbitPose.opacity??1)}"/>
 ${staging?.background??''}
 <g data-entity="${e(alice.id)}"${shift(girl)} role="img" aria-label="${staging?'앨리스':'앨리스 · 토끼에서 시계로 시선을 옮기다'}" stroke="#514650" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
 <path d="M202 145C173 146 168 191 177 230Q158 258 179 284C188 300 214 287 226 270L284 244Q297 220 280 196C291 164 266 141 241 143Z" fill="url(#hair)"/>
 <g${leg(girl.stride,220,403)}><path d="M207 403L208 459Q220 467 226 458L232 409" fill="#ece8df"/><path d="M207 455Q200 460 193 468Q191 477 227 474L228 457" fill="#524951"/><path d="M198 470L222 469" stroke="#91838c" stroke-width="1.4"/></g>
 <g${leg(-girl.stride,263,405)}><path d="M251 405L255 460Q269 467 273 458L275 403" fill="#ece8df"/><path d="M255 457Q254 470 258 474L289 474Q295 469 273 460" fill="#524951"/><path d="M260 469h22" stroke="#91838c" stroke-width="1.4"/></g>
 <path d="M205 245Q188 251 181 274L167 319Q167 331 178 333L199 283Z" fill="url(#dress)"/><path d="M172 317Q160 329 168 341L178 343L183 332L180 321" fill="#f5dfca"/>
 <path d="M262 247Q278 247 287 270L313 293L307 305Q279 296 262 277Z" fill="url(#dress)"/><path d="M308 294Q317 289 321 295L326 291Q334 293 327 303L317 309L308 305" fill="#f5dfca"/>
 <path d="M217 230L203 247Q205 287 191 333Q177 373 165 408Q222 438 295 406Q277 367 273 327L267 247L246 232" fill="url(#dress)"/>
 <path d="M209 249L257 247L262 311Q269 361 281 394Q230 415 185 395Q207 349 211 311Z" fill="#faf7ec"/><path d="M216 257Q236 266 251 254M207 314Q233 322 263 314M214 343Q205 372 202 388M252 339L264 388" fill="none" stroke="#cec6be" stroke-width="1.5"/>
 <path d="M219 224L216 244L234 257L249 241L245 220" fill="#f5dfca"/>
 <path d="M209 176C214 158 246 151 265 169Q282 181 275 200L280 211L270 215Q268 234 252 239Q226 240 215 220Z" fill="#f5dfca"/>
 <path d="M204 187Q208 145 244 149Q271 149 278 181Q254 180 239 165Q230 184 204 193Z" fill="url(#hair)"/>
 <path d="M246 189Q257 184 266 189" fill="none" stroke-width="1.6"/><ellipse cx="${263+p.look*2}" cy="${196+p.look*2}" rx="2.6" ry="4.1" fill="#453e46" stroke="none"/><circle cx="${264+p.look*2}" cy="${194+p.look*2}" r=".8" fill="#fff" stroke="none"/><path d="M262 224Q268 225 270 221" fill="none" stroke="#916d69" stroke-width="1.5"/>
 <path d="M217 150Q205 133 196 138L199 158L220 157Q233 135 243 139L239 157Z" fill="#eee9dd"/><path d="M218 150L222 159" stroke="#aba1b1"/>
 <path d="M184 207Q180 232 190 252M193 195Q187 227 199 243" fill="none" stroke="#88747a" stroke-width="1.3"/>
 </g>
 ${its?'<path d="M495 92Q630 40 714 150L730 384Q663 465 525 435L488 257Z" fill="none" stroke="#76518c" stroke-width="4" stroke-dasharray="9 6"/>':''}
 <g data-entity="${e(rabbit.id)}"${shift(rabbitPose)} ${staging?'role="img" aria-label="흰 토끼"':'role="button" tabindex="0" data-cue="its" aria-label="흰 토끼 · its가 가리키는 인물"'} stroke="#51494a" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">
 <path d="M539 384C512 363 494 388 505 406Q514 422 538 414" fill="url(#fur)"/>
 <g${leg(rabbitPose.stride,557,411)}><path d="M548 403Q543 435 526 456C508 465 515 478 551 473L576 421" fill="url(#fur)"/><path d="M523 468L544 467" stroke="#b9b7ab" stroke-width="1.4"/></g>
 <g${leg(-rabbitPose.stride,591,420)}><path d="M599 416L613 456Q635 454 651 466Q656 478 618 476L592 463L581 428" fill="url(#fur)"/><path d="M620 470h24" stroke="#b9b7ab" stroke-width="1.4"/></g>
 <path d="M556 251C532 269 523 328 531 383Q532 432 570 440Q615 440 637 407C656 375 650 296 628 270L606 247Z" fill="url(#fur)"/>
 <path d="M541 290Q516 296 520 328L536 351L549 343Q539 325 552 309" fill="url(#fur)"/>
 <path d="M552 268L577 283L606 258L630 280L642 393L593 414L538 394Z" fill="url(#vest)"/>
 <path d="M577 283L587 409M556 270L570 304L578 289L591 304L608 261" fill="none" stroke="#96774e" stroke-width="1.8"/><path d="M549 316L542 382" stroke="#f5dfa9" stroke-width="3"/>
 <g fill="#6e5a48" stroke="none"><circle cx="583" cy="321" r="2.7"/><circle cx="585" cy="344" r="2.7"/><circle cx="587" cy="370" r="2.7"/></g>
 <path d="M553 177C532 145 517 83 534 75C551 67 564 113 574 165M582 169C573 128 578 64 595 64C615 68 607 130 602 169" fill="url(#fur)"/>
 <path d="M546 152Q532 102 539 92Q553 104 559 153M589 145Q588 93 596 82Q602 102 596 148" fill="#d8bbb4" stroke="none"/>
 <path d="M548 173C562 155 593 151 615 165Q635 177 635 197C650 193 665 205 661 218Q653 233 627 232Q613 260 583 254C549 252 534 219 542 194Z" fill="url(#fur)"/>
 <path d="M550 193Q549 179 561 176M546 202l-7 4 6 6" fill="none" stroke="#a5a399" stroke-width="1.6"/>
 <path d="M606 180Q617 175 626 183" fill="none" stroke-width="2"/><ellipse cx="${619+p.look*3}" cy="${192+p.look*7}" rx="4" ry="5.4" fill="#8f5360" stroke-width="1.4"/><circle cx="${620+p.look*3}" cy="${190+p.look*7}" r="1.5" fill="#fff" stroke="none"/>
 <path d="M656 207l8 3-6 6Z" fill="#b37f82" stroke-width="1.4"/><path d="M644 223Q650 227 655 220M644 219l25 2m-28 3 24 8" fill="none" stroke="#7d7470" stroke-width="1.3"/>
 <path d="M557 233Q568 250 587 248" fill="none" stroke="#c0bfb2" stroke-width="4"/>
 <path data-part="forearm" d="${arm}" fill="url(#fur)"/>
 <defs><clipPath id="pocket-occlusion"><path d="M0 0H800V560H0Z M575 354H637V560H575Z" clip-rule="evenodd"/></clipPath></defs>
 <g clip-path="url(#pocket-occlusion)"><g data-part="hand-watch" data-contact="${p.grasp?'grasped':'open'}" transform="translate(${p.x} ${p.y})">
 ${p.grasp?`<g data-part="watch"${staging?'':' role="button" tabindex="0" aria-label="시계 · 주머니 안에서 밖으로" data-cue="out"'} stroke="${out?'#875822':'#6c573b'}"><circle data-part="watch-ring" cx="0" cy="7" r="6" fill="none" stroke-width="3"/><path d="M-4 14h8v5h-8" fill="url(#gold)"/><circle cx="0" cy="37" r="21" fill="url(#gold)" stroke-width="3"/><circle cx="0" cy="37" r="16" fill="#fff9e6" stroke-width="1"/><path d="M0 25v12l8 5M0 22v3M15 37h-3M0 52v-3M-15 37h3" fill="none" stroke-width="1.7"/><path d="M15 50Q33 63 37 39" fill="none" stroke-width="1.5"/></g>`:''}
 <path data-part="paw" d="M-10-8Q-17-4-14 6L-7 12Q1 14 3 8L0 3Q-4 0 0-3Q6-4 8 1L9 8Q15 6 14-1Q12-12 2-13Z" fill="url(#fur)"/><path d="M-10 1L-6 5M-5-5L-1-2" fill="none" stroke="#b4b1a7" stroke-width="1.1"/>
 </g></g>
 <path data-part="pocket-front" d="M588 354Q605 361 624 354L622 395Q606 404 590 393Z" fill="url(#vest)" stroke="#96774e" stroke-width="2"/><path data-part="pocket-mouth" d="M587 354Q606 361 625 354" fill="none" stroke="#665749" stroke-width="3"/>
 </g>
 ${out?`<g data-highlight="out" fill="none" stroke="#875822" stroke-width="3"><path d="M604 360Q716 369 708 283" stroke-dasharray="6 5" marker-end="url(#arrow)"/><ellipse cx="605" cy="360" rx="27" ry="12"/><circle cx="670" cy="296" r="29" stroke-dasharray="3 5"/></g><g fill="#744e26" font-family="Arial,Malgun Gothic,sans-serif" font-size="17"><text x="671" y="397">안 → 밖</text></g>`:''}
 ${its?'<g data-highlight="its"><path d="M710 172L635 309" fill="none" stroke="#76518c" stroke-width="2"/><rect x="650" y="140" width="107" height="32" rx="16" fill="#eee2f0"/><text x="703" y="162" text-anchor="middle" fill="#63447b" font-family="Arial,Malgun Gothic,sans-serif" font-size="16">토끼 자신의</text><path d="M587 351Q605 358 626 351" fill="none" stroke="#76518c" stroke-width="5"/></g>':''}
 <g font-family="Arial,Malgun Gothic,sans-serif" font-size="18" fill="#6f6467" text-anchor="middle"><text x="${233+girl.x}" y="521">앨리스</text>${(rabbitPose.opacity??1)>0?`<text x="${589+rabbitPose.x}" y="521">흰 토끼</text>`:''}</g>
 ${staging?.overlay??''}
 </svg>`;
}

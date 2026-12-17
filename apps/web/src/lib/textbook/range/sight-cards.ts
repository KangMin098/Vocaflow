import type {Unit} from './types'

const escapeHtml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function sightCards(units:Unit[],digest:string){
 if(!/^[a-f0-9]{64}$/.test(digest)||!units.length||units.some(u=>u.id!==7||u.headwords?.length!==2))throw Error('sight_cards')
 const words=units.flatMap((u,i)=>u.headwords!.map((w,j)=>{
  const text=u.steps[j]!.text
  const sentence=u.steps[j]!.audio
  if(!text||!sentence||sentence!==u.steps[j]!.answer||!/^[a-z]+$/i.test(w))throw Error('sight_card_sentence')
  const word=w.toLowerCase()==='i'?'I':w.toLowerCase()
  let hit=false
  const line=escapeHtml(sentence).replace(/[a-z]+(?:['’-][a-z]+)*/gi,s=>{
   if(s.toLowerCase()!==w.toLowerCase())return s
   hit=true
   return '<b>'+s+'</b>'
  })
  if(!hit)throw Error('sight_card_target')
  return {word,lesson:i+1,line}
 }))
 if(new Set(words.map(c=>c.word)).size!==words.length)throw Error('sight_card_duplicate')
 const pages:string[]=[]
 for(let start=0;start<words.length;start+=10){
  for(const reverse of [false,true]){
   const cells=Array.from({length:10},(_,slot)=>{
    const ix=start+(reverse?(slot^1):slot)
    const item=words[ix]
    if(!item)return '<div aria-hidden="true"></div>'
    const ref=String(ix+1).padStart(3,'0')
    const body=reverse?'<p>'+item.line+'</p>':'<strong>'+item.word+'</strong>'
    return '<div data-card="'+ref+'"><span>'+item.lesson+'단원</span>'+body+'<small>'+ref+'</small></div>'
   }).join('')
   pages.push('<section><header>everyEN　 /　 낱말 카드　'+(start/10+1)+'　 ·　'+(reverse?'뒷면 · 문장으로 확인':'앞면 · 먼저 읽기')+'</header><main>'+cells+'</main><footer>긴 쪽 넘김 · 양면 · A4 실제 크기　 /　 교사용 비공개　 /　 '+digest.slice(0,12)+'</footer></section>')
  }
 }
 return `<!doctype html><html lang="ko"><meta charset="utf-8"><title>everyEN 낱말 카드 ${words.length}개</title>
<style>
@page{size:A4 portrait;margin:0}
*{box-sizing:border-box}
body{margin:0;background:#e7efed;font-family:Arial,sans-serif;color:#102e3c}
section{margin:5mm auto;width:210mm;height:296mm;background:white;padding:10mm 15mm;break-after:page;break-inside:avoid}
section:last-child{break-after:auto}
header,footer{font:10pt/12mm system-ui;height:12mm;text-align:center;color:#375961}
main{display:grid;grid-template-columns:repeat(2,90mm);grid-auto-rows:50mm;border-top:1px dashed #849e9e;border-left:1px dashed #849e9e}
div{display:flex;align-items:center;justify-content:center;text-align:center;position:relative;border-right:1px dashed #849e9e;border-bottom:1px dashed #849e9e;padding:7mm}
span,small{position:absolute;font:9pt system-ui;color:#41656c}
span{left:4mm;top:3mm}small{right:4mm;bottom:3mm}
strong{font-size:40pt;line-height:1.05}
p{font-size:17pt;line-height:1.26;margin:0}
b{color:#00695b;text-decoration:underline;text-underline-offset:3px}
@media print{body{background:white}section{margin:0}}
</style>${pages.join('')}</html>`
}

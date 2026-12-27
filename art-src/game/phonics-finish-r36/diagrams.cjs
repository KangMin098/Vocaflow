// art-src/game/phonics-finish-r36/diagrams.cjs
// Finished, deterministic educational diagrams; no lettering or human faces.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), Module = require('node:module')
const root = path.resolve(__dirname, '../../..'), req = Module.createRequire(path.join(root, 'apps/web/package.json')), sharp = req('sharp')
const here = __dirname, out = path.join(root, 'output/phonics-finish/r36'), sha = b => crypto.createHash('sha256').update(b).digest('hex')
const source = JSON.parse(fs.readFileSync(path.join(root, 'art-src/game/phonics-context-r35/input-final.json'), 'utf8'))
const left = JSON.parse(fs.readFileSync(path.join(root, 'art-src/game/phonics-context-r35/remaining.json'), 'utf8')).rows
const names = 'base center corner deep first floor form line part same side short number twenty thirty date month hour'.split(' ')
const C = { ink: '#183e60', fill: '#42b3a8', orange: '#f2aa40', pale: '#c8e8df', blue: '#468fcb' }
const rect = (x,y,w,h,fill=C.fill,extra='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${C.ink}" stroke-width="5" ${extra}/>`
const circle = (x,y,r,fill=C.fill,extra='') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${C.ink}" stroke-width="4" ${extra}/>`
const arrow = (x,y,tx,ty) => `<path d="M${x} ${y}L${tx} ${ty}" fill="none" stroke="${C.ink}" stroke-width="7" marker-end="url(#arrow)"/>`
const focus = (x,y,w,h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="none" stroke="${C.ink}" stroke-width="6" stroke-dasharray="12 7"/>`
const pencil = (x,y,length) => `<path d="M${x} ${y}h32l-16-30z" fill="${C.orange}" stroke="${C.ink}" stroke-width="4"/><path d="M${x} ${y}v${length}h32v-${length}" fill="${C.fill}" stroke="${C.ink}" stroke-width="4"/>`
function calendar(all) { let s=rect(68,72,376,368,'#fff4d8')+rect(68,72,376,54,C.orange);for(let i=0;i<31;i++){const x=91+i%7*48,y=150+Math.floor(i/7)*54;s+=rect(x,y,36,38,C.pale)}return s+(all?focus(80,138,352,282):focus(226,242,60,62)+arrow(305,200,270,245)) }
function dots(count) { let s='';for(let g=0;g<count/10;g++){const ox=count===20?70+g*205:32+g*160;s+=focus(ox-12,68,count===20?168:136,376);for(let i=0;i<10;i++)s+=circle(ox+24+i%2*(count===20?76:58),102+Math.floor(i/2)*72,count===20?23:20,C.orange,`data-count-token="${g*10+i+1}"`)}return s }
function clock(x,y,hour){let s=circle(x,y,86,'#fff4d8');for(let i=0;i<12;i++){const a=i*Math.PI/6;s+=`<path d="M${x+Math.sin(a)*72} ${y-Math.cos(a)*72}L${x+Math.sin(a)*63} ${y-Math.cos(a)*63}" stroke="${C.ink}" stroke-width="4"/>`}const a=hour*Math.PI/6;return s+`<path d="M${x} ${y}V${y-56}M${x} ${y}L${x+Math.sin(a)*43} ${y-Math.cos(a)*43}" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>`+circle(x,y,6,C.ink)}
;(async()=>{
  fs.mkdirSync(path.join(here,'_wip/diagrams'),{recursive:true});fs.mkdirSync(out,{recursive:true})
  const planFile=path.join(here,'production.json')
  if(!fs.existsSync(planFile)) fs.writeFileSync(planFile,JSON.stringify({round:36,goal:'Finish all109 outstanding graphic meanings with reuse/native diagrams first and original scene art only where necessary; exact independent acceptance before publication',previous:'art-src/game/phonics-context-r35/remaining.json',items:left.map(r=>({word:r.word,meanings:r.meanings,method:names.includes(r.word)?'native-educational-diagram':'scene-art',minimum_art:r.minimum_art,status:'NOT_PRODUCED'}))},null,2)+'\n')
  const stock=JSON.parse(fs.readFileSync(path.join(root,'output/phonics-context/r35/stock.json'),'utf8')),fish=stock.find(r=>r.word==='fish'),fb=fs.readFileSync(path.join(root,fish.file)),fm=await sharp(fb).metadata(),fp=fish.picture,fw=fm.width/fp.columns,fh=fm.height/fp.rows
  const fishAt=(x,y)=>`<svg x="${x}" y="${y}" width="108" height="108" viewBox="${fp.x*fw} ${fp.y*fh} ${fw} ${fh}"><image transform="translate(${fp.x*fw*2+fw} 0) scale(-1 1)" width="${fm.width}" height="${fm.height}" href="data:${fish.file.endsWith('.svg')?'image/svg+xml':'image/webp'};base64,${fb.toString('base64')}"/></svg>`
  const bodies={
    base:rect(80,341,352,78,C.orange)+rect(135,230,242,100)+rect(182,124,148,95)+focus(65,327,382,106)+arrow(256,464,256,426),
    center:[90,212,334].map(x=>rect(x,190,88,126)).join('')+focus(197,175,118,156)+arrow(256,108,256,169),
    corner:`<path d="M100 95V355H417" fill="none" stroke="${C.pale}" stroke-width="88"/><path d="M100 95V355H417" fill="none" stroke="${C.ink}" stroke-width="5"/>`+circle(100,355,47,'none')+arrow(227,238,137,322),
    deep:`<path d="M42 122H225V220H42ZM286 122H470V397H286Z" fill="${C.pale}" stroke="${C.ink}" stroke-width="5"/><path d="M32 122H480" stroke="${C.blue}" stroke-width="8"/>`+arrow(380,158,380,368)+focus(270,105,216,312),
    first:fishAt(60,228)+fishAt(202,228)+fishAt(344,228)+focus(334,217,129,130)+arrow(65,166,435,166),
    floor:`<path d="M80 102H432V285H80Z" fill="#fff4d8" stroke="${C.ink}" stroke-width="5"/><path d="M80 285H432L478 414H34Z" fill="${C.orange}" stroke="${C.ink}" stroke-width="7"/><path d="M80 102L34 179V414M432 102l46 77v235" fill="none" stroke="${C.ink}" stroke-width="5"/>`+arrow(256,462,256,380),
    form:`<circle cx="108" cy="250" r="60" fill="none" stroke="${C.ink}" stroke-width="5"/><path d="M218 310l60-120 60 120Z" fill="none" stroke="${C.ink}" stroke-width="5"/>`+rect(374,190,120,120,'none'),
    line:`<path d="M86 308C160 90 341 415 427 205" fill="none" stroke="${C.orange}" stroke-width="15"/>`+circle(86,308,10,C.ink)+circle(427,205,10,C.ink)+arrow(256,96,256,229),
    part:rect(55,130,136,136)+rect(198,130,136,136)+rect(55,273,136,136)+focus(198,273,136,136)+rect(360,273,136,136,C.orange)+arrow(358,341,338,341),
    same:circle(102,255,53)+circle(249,255,53)+`<path d="M344 313l60-115 60 115Z" fill="${C.fill}" stroke="${C.ink}" stroke-width="5"/>`+focus(32,182,289,145),
    side:rect(200,169,112,175,C.orange)+circle(102,255,49)+circle(413,255,49)+focus(36,189,132,132)+arrow(112,118,112,181),
    short:pencil(160,130,284)+pencil(324,284,130)+focus(304,235,72,197)+arrow(427,260,379,293),
    number:Array.from({length:5},(_,i)=>circle(73+i*91,224,29,C.orange)+`<path d="M${73+i*91} 265v47m-13-13 13 13 13-13" stroke="${C.ink}" stroke-width="5" fill="none"/>`).join('')+`<path d="M46 346v27H469v-27" fill="none" stroke="${C.ink}" stroke-width="7"/>`,
    twenty:dots(20),thirty:dots(30),date:calendar(false),month:calendar(true),
    hour:clock(125,268,3)+clock(387,268,4)+arrow(229,268,275,268)+`<path d="M83 153A76 76 0 1 1 168 153" fill="none" stroke="${C.blue}" stroke-width="7" marker-end="url(#arrow)"/>`
  }
  const plan=JSON.parse(fs.readFileSync(planFile,'utf8')),records=[]
  for(const word of names){const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="7" refY="3" orient="auto"><path d="M0 0L7 3 0 6" fill="none" stroke="${C.ink}" stroke-width="1.5"/></marker></defs>${bodies[word]}</svg>\n`);let file=`art-src/game/phonics-finish-r36/_wip/diagrams/${word}.svg`,target=path.join(root,file),suffix=''
    if(fs.existsSync(target)&&sha(fs.readFileSync(target))!==sha(svg)){if(!process.argv.includes('--revision'))throw Error('Existing diagram differs: '+word);suffix='.r2';file=`art-src/game/phonics-finish-r36/_wip/diagrams/${word}${suffix}.svg`;target=path.join(root,file);if(fs.existsSync(target)&&sha(fs.readFileSync(target))!==sha(svg))throw Error('Existing revision differs: '+word)}
    fs.writeFileSync(target,svg);const preview=`output/phonics-finish/r36/${word}${suffix}.png`;await sharp(svg).png().toFile(path.join(root,preview));const row=source.rows.find(r=>r.word===word),record={word,meaning:row.meanings[0],original:row.original,definition:row.definition,contrast:row.contrast,minimum_art:row.minimum_art,file,sha256:sha(svg),preview,preview_sha256:sha(fs.readFileSync(path.join(root,preview))),references:word==='first'?[{path:fish.file,sha256:sha(fb),picture:fish.picture}]:[]};records.push(record);Object.assign(plan.items.find(r=>r.word===word),{status:'INDEPENDENT_REVIEW_PENDING',file,sha256:record.sha256})
  }
  fs.writeFileSync(planFile,JSON.stringify(plan,null,2)+'\n');fs.writeFileSync(path.join(here,process.argv.includes('--revision')?'diagrams-final-input.json':'diagrams-input.json'),JSON.stringify({round:36,scope:'18 native educational diagrams, not bitmap or placeholder character art',production_model_variant:null,source_design:{path:'art-src/game/phonics-context-r35/input-final.json',sha256:sha(fs.readFileSync(path.join(root,'art-src/game/phonics-context-r35/input-final.json')))},records},null,2)+'\n');console.log(JSON.stringify({native_diagrams:records.length,remaining_scene_requests:plan.items.filter(r=>r.status==='NOT_PRODUCED').length}))
})().catch(e=>{console.error(e);process.exitCode=1})

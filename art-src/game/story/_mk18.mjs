import fs from 'node:fs'
import { pageId, ALL_PAGES, isR8 } from './story-prompts.mjs'
const B=new Set(['unit-fit-first-picnic','unit-fit-everyday-review','unit-fit-animal-homes','unit-fit-garden-trip','unit-fit-outside-review','unit-fit-look-listen','unit-fit-night-day','unit-fit-snack-party','unit-fit-together-review','unit-fit-color-room','unit-fit-count-picnic','unit-fit-family-trip','unit-fit-animal-sounds','unit-fit-opposite-play','unit-fit-island-review','unit-fit-colors-race-01'])
const src=JSON.parse(fs.readFileSync('D:/workspace/Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-passed-20261223.json','utf8'))
const list=src.stories||src.books||src
const bySid={}; for(const s of (Array.isArray(list)?list:Object.values(list))) bySid[s.id||s.story_id||s.slug]=s
const pages=ALL_PAGES.filter(p=>B.has(p[0]))
let bad=0; const ids=[]
for(const p of pages){ if(!isR8(p)) console.log('not r8',p[0],p[2]); if(p[0]==='unit-fit-snack-party'&&p[2]===1) continue
  const s=bySid[p[0]]; const t=s?.pages?.[p[2]-1]?.text; if(t!==p[3]){bad++;console.log('TEXT',p[0],p[2],JSON.stringify(p[3]),'vs',JSON.stringify(t))}; ids.push(pageId(p))}
console.log('pages',ids.length,'bad',bad, 'books', new Set(pages.map(p=>p[0])).size, Object.keys(bySid).slice(0,3))
fs.writeFileSync('story/_ids18.txt', ids.join(','))

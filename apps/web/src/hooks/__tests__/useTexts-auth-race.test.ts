// apps/web/src/hooks/__tests__/useTexts-auth-race.test.ts
// Actual React + useTexts + SWR cache; only Supabase decisions/rows are synthetic. No network/Auth/DB.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { beforeAll, afterAll, describe, expect, it } from 'vitest'
const req = createRequire(import.meta.url)
interface Build {
  onResolve(o: { filter: RegExp }, cb: (a: {path:string}) => { path: string; namespace: string }): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a:{path:string}) => { contents: string; loader: string; resolveDir?:string }): void
}
const esbuild = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite'))('esbuild') as { build(o: Record<string, unknown> & { plugins: { name: string; setup(b: Build): void }[] }): Promise<{ outputFiles: { text: string }[] }> }
const entry = `import React from'react';import{createRoot}from'react-dom/client';import useSWR,{SWRConfig,unstable_serialize}from'swr';import{useTexts}from'./useTexts';import{LibraryCard}from'../components/library/LibraryCard';import{MyLibraryCarousel}from'../components/textviewer/MyLibraryCarousel';
window.auth=[];window.subs=[];window.queries=[];window.fetches=[];window.syncSDK=0;window.inCallback=false;window.snapshots=[];window.cache=new Map();
const root=createRoot(document.getElementById('root'));const config={provider:()=>window.cache,keepPreviousData:true,revalidateOnFocus:false,revalidateOnReconnect:false};
function Probe(){const r=useTexts();window.cardFixtures=r.texts;window.refresh=r.refresh;window.snapshot={rows:r.texts.map(x=>({id:x.id,lifecycle:x.readingLifecycle,percent:x.progressPercent,currentPage:x.currentPage,next:x.nextTextId,preview:x.preview,completed:x.completedChapters})),stats:r.stats,titles:r.texts.map(x=>x.title),count:r.stats.total,continuing:r.continueText?.title??null,loading:r.isLoading,error:r.error?.message??null};window.snapshots.push(window.snapshot);return <pre id="snapshot">{JSON.stringify(window.snapshot)}</pre>}
function Prime(){const a=useSWR(['texts','A'],async()=>[{id:'a',title:'A_PRIVATE',progressPercent:10,lastStudiedAt:null}]);const b=useSWR(['texts','B'],async()=>[{id:'b',title:'B_PRIVATE',progressPercent:10,lastStudiedAt:null}]);window.primed=!!a.data&&!!b.data&&!a.isLoading&&!b.isLoading;return null}
window.activate=()=>root.render(<SWRConfig value={config}><Probe/></SWRConfig>);window.unmount=()=>root.render(null);
window.emit=(event,id)=>{window.inCallback=true;window.callbackPromises=window.subs.map(cb=>cb(event,id?{user:{id}}:null)).filter(x=>x&&typeof x.then==='function').length;window.inCallback=false};
window.confirm=(i,id,error=false)=>window.auth[i].resolve({data:{user:id?{id}:null},error:error?{message:'synthetic failure'}:null});window.fail=i=>window.auth[i].reject(new Error('synthetic rejection'));
window.dropA=()=>window.cache.delete(unstable_serialize(['texts','A']));
window.renderCards=i=>{const t=window.cardFixtures[i];root.render(<div><LibraryCard text={t}/><MyLibraryCarousel books={t.bookId?[t]:[]} scripts={t.bookId?[]:[t]} vocabSets={[]}/></div>)};root.render(<SWRConfig value={config}><Prime/></SWRConfig>);`
const fake = `export function createClient(){return{auth:{getUser(){if(window.inCallback)window.syncSDK++;return new Promise((resolve,reject)=>window.auth.push({resolve,reject}))},onAuthStateChange(cb){window.subs.push(cb);return{data:{subscription:{unsubscribe(){window.subs=window.subs.filter(x=>x!==cb)}}}}}},from(table){let uid;const q={select(){return q},eq(k,v){uid=v;window.queries.push({table,uid});return q},order(){return new Promise(resolve=>window.fetches.push({uid,resolve}))}};return q}}}`
let browser: Browser
let bundle: string
beforeAll(async () => {
  const built = await esbuild.build({ stdin: { contents: entry, resolveDir: resolve(process.cwd(),'src/hooks'), loader: 'tsx' }, bundle:true,write:false,format:'iife',jsx:'automatic',plugins:[{name:'supabase-only',setup(b){
    b.onResolve({filter:/^@\/lib\/supabase\/client$/},()=>({path:'supabase',namespace:'fake'}));b.onLoad({filter:/.*/,namespace:'fake'},()=>({contents:fake,loader:'js'}))
    b.onResolve({filter:/^(next\/(link|image|navigation)|@\/components\/library\/shared\/NetflixDetailSheet|@\/components\/library\/MediaCover)$/},a=>({path:a.path,namespace:'ui-boundary'}))
    b.onLoad({filter:/.*/,namespace:'ui-boundary'},a=>({loader:'jsx',resolveDir:process.cwd(),contents:a.path==='next/navigation'?`export const useRouter=()=>({replace(){},push(){}});export const usePathname=()=>'/text'`:a.path==='next/link'?`import React from'react';export default function Link({prefetch,...p}){return <a {...p}/>} `:a.path==='next/image'?`import React from'react';export default function Image({fill,priority,unoptimized,...p}){return <img {...p}/>} `:a.path.includes('NetflixDetailSheet')?`import React from'react';export function NetflixDetailSheet({variant,onClose}){window.lastVariant=variant;return variant?<div><a id="detail-cta" href={variant.ctaHref}>{variant.ctaLabel}</a><button id="close-detail" onClick={onClose}>Close fixture drawer</button></div>:null}`:`export const MediaCover=()=>null`}))
  }}] })
  bundle=built.outputFiles[0]!.text;browser=await chromium.launch()
},30000)
afterAll(async()=>{await browser?.close()})
async function open() {
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent(`<html><head><style>${process.env.APP_CSS?fs.readFileSync(process.env.APP_CSS,'utf8'):''}</style></head><body><div id="root"></div></body></html>`);await page.addScriptTag({content:bundle});await page.waitForFunction('window.primed===true');await page.evaluate('window.activate()');await page.waitForFunction('window.auth.length===1&&window.subs.length===1');return page
}
const snapshot=async(p:Page)=>JSON.parse((await p.locator('#snapshot').textContent())!) as {titles:string[];count:number;continuing:string|null;loading:boolean;error:string|null}
async function event(p:Page,id:string|null,eventName=id?'SIGNED_IN':'SIGNED_OUT'){await p.evaluate(([e,u])=>(window as unknown as {emit(e:string,u:string|null):void}).emit(e,u),[eventName,id] as const);await p.waitForTimeout(25)}
async function confirmed(p:Page,index:number,id:string|null,error=false){await p.evaluate(([i,u,e])=>(window as unknown as {confirm(i:number,u:string|null,e:boolean):void}).confirm(i,u,e),[index,id,error] as const);await p.waitForTimeout(25)}

describe('useTexts actual SWR auth race',()=>{
  it.each(['B',null])('late initial A cannot restore primed A cache after %s decision',async(target)=>{
    const p=await open();try{await event(p,target);if(target&&await p.evaluate('window.auth.length>1'))await confirmed(p,1,'B');await confirmed(p,0,'A');const s=await snapshot(p);expect(s.titles).toEqual(target?['B_PRIVATE']:[]);expect(s.continuing).toBe(target?'B_PRIVATE':null);expect(s.loading).toBe(false);expect(s.error).toBe(null)}finally{await p.close()}
  })
  it('late initial rejection cannot overwrite confirmed B; callback never awaits SDK and repeated same-user events coalesce',async()=>{
    const p=await open();try{await event(p,'B');await confirmed(p,1,'B');await p.evaluate('window.fail(0)');await event(p,'B');expect((await snapshot(p)).titles).toEqual(['B_PRIVATE']);expect((await snapshot(p)).error).toBe(null);expect(await p.evaluate('window.auth.length')).toBe(2);expect(await p.evaluate('window.syncSDK+window.callbackPromises')).toBe(0)}finally{await p.close()}
  })
  it('error with nonnull initial user is not confirmed and never selects A cache or queries texts',async()=>{
    const p=await open();try{await confirmed(p,0,'A',true);const s=await snapshot(p);expect(s.titles).toEqual([]);expect(s.continuing).toBe(null);expect(s.error).not.toBe(null);expect(s.loading).toBe(false);expect(await p.evaluate('window.queries.length')).toBe(0)}finally{await p.close()}
  })
  it('pending B and failed/mismatched confirmation hide A cache; later genuine B event recovers',async()=>{
    const p=await open();try{await confirmed(p,0,'A');expect((await snapshot(p)).titles).toEqual(['A_PRIVATE']);await event(p,'B');expect((await snapshot(p)).titles).toEqual([]);expect((await snapshot(p)).count).toBe(0);await confirmed(p,1,'A');expect((await snapshot(p)).error).not.toBe(null);expect((await snapshot(p)).titles).toEqual([]);await event(p,'B');await confirmed(p,2,'B');expect((await snapshot(p)).titles).toEqual(['B_PRIVATE']);expect(await p.evaluate('window.queries.length')).toBe(0)}finally{await p.close()}
  })
  it('confirmation failure stays distinct from empty; temporary null refresh preserves B and initial null does not strand load',async()=>{
    const p=await open();try{await event(p,null,'INITIAL_SESSION');await confirmed(p,0,'B');await event(p,null,'TOKEN_REFRESHED');expect((await snapshot(p)).titles).toEqual(['B_PRIVATE']);await event(p,'A');await confirmed(p,1,'A',true);expect((await snapshot(p)).error).not.toBe(null);expect((await snapshot(p)).titles).toEqual([]);expect((await snapshot(p)).loading).toBe(false)}finally{await p.close()}
  })
  it('late old text fetch cannot display A under B or logout; unmount invalidates pending decisions',async()=>{
    const p=await open();try{await confirmed(p,0,'A');await p.evaluate('window.oldRefresh=window.refresh;window.refresh()');await p.waitForFunction('window.fetches.length===1');await event(p,'B');await confirmed(p,1,'B');await p.evaluate(`window.fetches[0].resolve({data:[{id:'a',title:'LATE_A',content:'synthetic',created_at:'2026-11-01T00:00:00Z',progress_percent:10}],error:null})`);await p.waitForTimeout(25);expect((await snapshot(p)).titles).toEqual(['B_PRIVATE']);await event(p,null);expect((await snapshot(p)).titles).toEqual([]);await event(p,'A');await p.evaluate('window.unmount()');await p.waitForFunction('window.subs.length===0');await confirmed(p,2,'A');expect(await p.locator('#snapshot').count()).toBe(0)}finally{await p.close()}
  })
  it('started zero percent is Continue without fabricated progress; group counts and legacy status stay truthful',async()=>{
    const p=await open();try{
      await confirmed(p,0,'A');await p.evaluate('window.refresh()');await p.waitForFunction('window.fetches.length===1');
      await p.evaluate(`window.fetches[0].resolve({error:null,data:[
        {id:'started',title:'Started0',status:'in_progress',progress_percent:0,content:'owned',created_at:'2026-11-01T00:00:00Z'},
        {id:'untouched',title:'Untouched0',status:'not_started',progress_percent:0,created_at:'2026-11-01T00:00:00Z'},
        {id:'done',title:'Done',status:'completed',progress_percent:0,created_at:'2026-11-01T00:00:00Z'},
        {id:'legacy',title:'Legacy',progress_percent:20,created_at:'2026-11-01T00:00:00Z'},
        {id:'g1',title:'Group',user_book_group_id:'G',chapter_idx:1,status:'in_progress',progress_percent:0,created_at:'2026-11-01T00:00:00Z'},
        {id:'g2',title:'Group',user_book_group_id:'G',chapter_idx:2,status:'not_started',progress_percent:0,created_at:'2026-11-01T00:00:00Z'},
        {id:'l1',title:'Library',library_book_id:'L',library_books:{id:'L',title:'Library',chapter_count:1},chapter_idx:1,status:'in_progress',progress_percent:0,created_at:'2026-11-01T00:00:00Z'}
      ]})`)
      await p.waitForFunction(`window.snapshot.titles.includes('Started0')`)
      const s=await p.evaluate('window.snapshot') as {stats:{inProgress:number;notStarted:number;conquered:number};rows:{id:string;lifecycle:string;percent:number;currentPage:number;next?:string;preview:string}[];continuing:string}
      expect(s.stats).toEqual({total:6,inProgress:4,notStarted:1,conquered:1})
      expect(s.continuing).not.toBe('Done')
      expect(s.rows.find(r=>r.id==='started')).toMatchObject({lifecycle:'in_progress',percent:0,currentPage:0})
      expect(s.rows.find(r=>r.id==='G')).toMatchObject({lifecycle:'in_progress',percent:0,currentPage:0,next:'g1'})
      expect(s.rows.find(r=>r.id==='G')!.preview).toContain('진행 1장')
      expect(s.rows.find(r=>r.id==='L')).toMatchObject({lifecycle:'in_progress',percent:0,currentPage:0,next:'l1'})
      await p.evaluate('window.refresh()');await p.waitForFunction('window.fetches.length===2')
      await p.evaluate(`window.fetches[1].resolve({error:null,data:Array.from({length:200},(_,i)=>({id:'chapter'+i,title:'Rounded',library_book_id:'R',library_books:{id:'R',title:'Rounded',chapter_count:200},chapter_idx:i,status:i===199?'in_progress':'completed',progress_percent:i===199?0:100,created_at:'2026-11-01T00:00:00Z'}))})`)
      await p.waitForFunction(`window.snapshot.titles[0]==='Rounded'`)
      expect(await p.evaluate('window.snapshot.rows[0]')).toMatchObject({lifecycle:'in_progress',percent:100,currentPage:199,completed:199,next:'chapter199'})
      expect(await p.evaluate('window.snapshot.stats.inProgress')).toBe(1)
      expect(await p.evaluate('window.snapshot.continuing')).toBe('Rounded')
      await p.evaluate('window.refresh()');await p.waitForFunction('window.fetches.length===3')
      await p.evaluate(`window.fetches[2].resolve({error:null,data:[{id:'explicit',title:'Contradictory',user_book_group_id:'E',chapter_idx:1,status:'in_progress',progress_percent:100,created_at:'2026-11-01T00:00:00Z'},{id:'unknown',title:'Contradictory',user_book_group_id:'E',chapter_idx:2,status:'unrecognized',progress_percent:100,created_at:'2026-11-01T00:00:00Z'}]})`)
      await p.waitForFunction(`window.snapshot.titles[0]==='Contradictory'`)
      expect(await p.evaluate('window.snapshot.rows[0]')).toMatchObject({lifecycle:'in_progress',percent:100,currentPage:2,completed:2,next:'explicit'})
      expect(await p.evaluate('window.snapshot.rows[0].preview')).toContain('완료 2장')
      await p.evaluate('window.refresh()');await p.waitForFunction('window.fetches.length===4')
      await p.evaluate(`window.fetches[3].resolve({error:null,data:[{id:'terminal-zero',title:'Marked done zero',user_book_group_id:'T',chapter_idx:1,status:'completed',progress_percent:0,created_at:'2026-11-01T00:00:00Z'}]})`)
      await p.waitForFunction(`window.snapshot.titles[0]==='Marked done zero'`)
      expect(await p.evaluate('window.snapshot.rows[0]')).toMatchObject({lifecycle:'completed',percent:0,currentPage:0,completed:0})
      expect(await p.evaluate('window.snapshot.rows[0].preview')).not.toContain('완료')
      expect(await p.evaluate('window.snapshot.continuing')).toBe(null)
    }finally{await p.close()}
  })
  it('actual card and carousel main/drawer CTA distinguish started0 from untouched0 with exact URLs and legacy fallback',async()=>{
    const p=await open();try{
      await confirmed(p,0,'A');await p.evaluate('window.refresh()');await p.waitForFunction('window.fetches.length===1')
      await p.evaluate(`window.fetches[0].resolve({error:null,data:[{id:'started',title:'Started0',status:'in_progress',progress_percent:0,created_at:'2026-11-01T00:00:00Z'}]})`)
      await p.waitForFunction(`window.snapshot.titles[0]==='Started0'`);await p.evaluate('window.renderCards(0)')
      expect(await p.getByRole('link',{name:'Started0 - 이어 학습'}).getAttribute('href')).toBe('/text/started?mode=read')
      await p.getByRole('button',{name:/^Started0 /}).focus();await p.keyboard.press('Enter');expect(await p.locator('#detail-cta').textContent()).toBe('이어 학습');expect(await p.locator('#detail-cta').getAttribute('href')).toBe('/text/started?mode=read');expect(await p.evaluate('window.lastVariant.mine.status')).toBe('in_progress');expect(await p.evaluate('window.lastVariant.progressPercent')).toBe(0);await p.locator('#close-detail').click()
      await p.evaluate(`window.cardFixtures[0]={...window.cardFixtures[0],id:'untouched',title:'Untouched0',readingLifecycle:'not_started'};window.renderCards(0)`)
      expect(await p.getByRole('link',{name:'Untouched0 - 시작'}).getAttribute('href')).toBe('/text/untouched?mode=read')
      expect(await p.getByRole('link',{name:'학습 시작',exact:true}).count()).toBe(1)
      await p.evaluate(`window.cardFixtures[0]={...window.cardFixtures[0],id:'legacy',title:'Legacy',readingLifecycle:undefined,progressPercent:20};window.renderCards(0)`)
      expect(await p.getByRole('link',{name:'Legacy - 20%'}).count()).toBe(1);expect(await p.getByRole('link',{name:'이어 학습',exact:true}).count()).toBe(1)
    }finally{await p.close()}
  })

  it('auto-extracted zero remains started across standalone and both owned group types; completed zero never adds numeric chapters',async()=>{
    const p=await open();try{
      await confirmed(p,0,'A');await p.evaluate('window.refresh()');await p.waitForFunction('window.fetches.length===1')
      await p.evaluate(`window.fetches[0].resolve({error:null,data:[
        {id:'extracted-alone',title:'Extracted alone',status:'extracted',progress_percent:0,created_at:'2026-11-01T00:00:00Z'},
        {id:'extracted-user',title:'Extracted user',user_book_group_id:'EU',chapter_idx:1,status:'extracted',progress_percent:0,created_at:'2026-11-01T00:00:00Z'},
        {id:'extracted-library',title:'Extracted library',library_book_id:'EL',library_books:{id:'EL',title:'Extracted library',chapter_count:1},chapter_idx:1,status:'extracted',progress_percent:0,created_at:'2026-11-01T00:00:00Z'},
        {id:'completed-user',title:'Completed user zero',user_book_group_id:'CU',chapter_idx:1,status:'completed',progress_percent:0,created_at:'2026-11-01T00:00:00Z'},
        {id:'completed-library',title:'Completed library zero',library_book_id:'CL',library_books:{id:'CL',title:'Completed library zero',chapter_count:1},chapter_idx:1,status:'completed',progress_percent:0,created_at:'2026-11-01T00:00:00Z'}
      ]})`)
      await p.waitForFunction(`window.snapshot.titles.includes('Extracted alone')`)
      const rows=await p.evaluate('window.snapshot.rows') as {id:string;lifecycle:string;percent:number;currentPage:number;completed?:number;next?:string;preview:string}[]
      for(const id of ['extracted-alone','EU','EL']) expect(rows.find(r=>r.id===id)).toMatchObject({lifecycle:'in_progress',percent:0,currentPage:0})
      expect(rows.find(r=>r.id==='EU')).toMatchObject({completed:0,next:'extracted-user'})
      expect(rows.find(r=>r.id==='EL')).toMatchObject({completed:0,next:'extracted-library'})
      for(const id of ['CU','CL']){expect(rows.find(r=>r.id===id)).toMatchObject({lifecycle:'completed',percent:0,currentPage:0,completed:0});expect(rows.find(r=>r.id===id)!.preview).not.toContain('완료')}
      expect(await p.evaluate('window.snapshot.stats')).toEqual({total:5,inProgress:3,notStarted:0,conquered:2})
      expect(await p.evaluate('window.snapshot.continuing')).toContain('Extracted')
    }finally{await p.close()}
  })

})

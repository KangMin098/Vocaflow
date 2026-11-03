// apps/web/src/hooks/__tests__/useTexts-auth-race.test.ts
// Actual React + useTexts + SWR cache; only Supabase decisions/rows are synthetic. No network/Auth/DB.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { beforeAll, afterAll, describe, expect, it } from 'vitest'
const req = createRequire(import.meta.url)
interface Build {
  onResolve(o: { filter: RegExp }, cb: () => { path: string; namespace: string }): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: () => { contents: string; loader: string }): void
}
const esbuild = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite'))('esbuild') as { build(o: Record<string, unknown> & { plugins: { name: string; setup(b: Build): void }[] }): Promise<{ outputFiles: { text: string }[] }> }
const entry = `import React from'react';import{createRoot}from'react-dom/client';import useSWR,{SWRConfig,unstable_serialize}from'swr';import{useTexts}from'./useTexts';
window.auth=[];window.subs=[];window.queries=[];window.fetches=[];window.syncSDK=0;window.inCallback=false;window.snapshots=[];window.cache=new Map();
const root=createRoot(document.getElementById('root'));const config={provider:()=>window.cache,keepPreviousData:true,revalidateOnFocus:false,revalidateOnReconnect:false};
function Probe(){const r=useTexts();window.refresh=r.refresh;window.snapshot={titles:r.texts.map(x=>x.title),count:r.stats.total,continuing:r.continueText?.title??null,loading:r.isLoading,error:r.error?.message??null};window.snapshots.push(window.snapshot);return <pre id="snapshot">{JSON.stringify(window.snapshot)}</pre>}
function Prime(){const a=useSWR(['texts','A'],async()=>[{id:'a',title:'A_PRIVATE',progressPercent:10,lastStudiedAt:null}]);const b=useSWR(['texts','B'],async()=>[{id:'b',title:'B_PRIVATE',progressPercent:10,lastStudiedAt:null}]);window.primed=!!a.data&&!!b.data&&!a.isLoading&&!b.isLoading;return null}
window.activate=()=>root.render(<SWRConfig value={config}><Probe/></SWRConfig>);window.unmount=()=>root.render(null);
window.emit=(event,id)=>{window.inCallback=true;window.callbackPromises=window.subs.map(cb=>cb(event,id?{user:{id}}:null)).filter(x=>x&&typeof x.then==='function').length;window.inCallback=false};
window.confirm=(i,id,error=false)=>window.auth[i].resolve({data:{user:id?{id}:null},error:error?{message:'synthetic failure'}:null});window.fail=i=>window.auth[i].reject(new Error('synthetic rejection'));
window.dropA=()=>window.cache.delete(unstable_serialize(['texts','A']));
root.render(<SWRConfig value={config}><Prime/></SWRConfig>);`
const fake = `export function createClient(){return{auth:{getUser(){if(window.inCallback)window.syncSDK++;return new Promise((resolve,reject)=>window.auth.push({resolve,reject}))},onAuthStateChange(cb){window.subs.push(cb);return{data:{subscription:{unsubscribe(){window.subs=window.subs.filter(x=>x!==cb)}}}}}},from(table){let uid;const q={select(){return q},eq(k,v){uid=v;window.queries.push({table,uid});return q},order(){return new Promise(resolve=>window.fetches.push({uid,resolve}))}};return q}}}`
let browser: Browser
let bundle: string
beforeAll(async () => {
  const built = await esbuild.build({ stdin: { contents: entry, resolveDir: resolve(process.cwd(),'src/hooks'), loader: 'tsx' }, bundle:true,write:false,format:'iife',jsx:'automatic',plugins:[{name:'supabase-only',setup(b){
    b.onResolve({filter:/^@\/lib\/supabase\/client$/},()=>({path:'supabase',namespace:'fake'}));b.onLoad({filter:/.*/,namespace:'fake'},()=>({contents:fake,loader:'js'}))
  }}] })
  bundle=built.outputFiles[0]!.text;browser=await chromium.launch()
},30000)
afterAll(async()=>{await browser?.close()})
async function open() {
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent('<html><body><div id="root"></div></body></html>');await page.addScriptTag({content:bundle});await page.waitForFunction('window.primed===true');await page.evaluate('window.activate()');await page.waitForFunction('window.auth.length===1&&window.subs.length===1');return page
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
})

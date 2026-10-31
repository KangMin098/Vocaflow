// apps/web/scripts/build-managed-map-harness.mts
// Isolated interactive renderer: actual components, synthetic catalog, no Auth/DB/telemetry writes.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
// Reuse the declared Vitest/Vite toolchain; production does not acquire a bundler dependency.
const require=createRequire(import.meta.url)
const viteRequire=createRequire(createRequire(require.resolve('vitest/package.json')).resolve('vite/package.json'))
const { build }=viteRequire('esbuild')
interface Builder {onResolve(options:{filter:RegExp},fn:(args:{path:string})=>unknown):void;onLoad(options:{filter:RegExp;namespace:string},fn:()=>unknown):void}
const out=path.resolve('test-results-csat-map-management/harness');fs.mkdirSync(out,{recursive:true})
const source=`import React from 'react';import{createRoot}from'react-dom/client';
import{ManagedLearningMap}from'./src/components/csat/diagnosis/map/ManagedLearningMap';
import{ManagedStudyPlan}from'./src/components/csat/diagnosis/map/ManagedStudyPlan';
import{StoryAuthSourceContext}from'./src/components/library/story/use-story-auth-guard';
import{baselineCatalog}from'./src/lib/csat/map/management/baseline';import{learnerCatalog}from'./src/lib/csat/map/management/model';
import'../../packages/design-tokens/src/tokens.css';
const catalog=learnerCatalog(baselineCatalog(),'11111111-1111-4111-8111-111111111111');let listener;
const auth={testOnlyKnownUserId:()=> 'fixture-owner',currentUserId:async()=> 'fixture-owner',subscribe:fn=>{listener=fn;return()=>{listener=null}}};
window.switchMapAccount=()=>listener?.({event:'SIGNED_OUT',userId:null});
createRoot(document.getElementById('root')).render(<StoryAuthSourceContext.Provider value={auth}><main><h1>학습지도 확인대 · 격리 자료</h1><ManagedLearningMap catalog={catalog} states={{}} initialTask="v.core_meaning"/><ManagedStudyPlan initial={{installed:true,plans:[]}} catalog={catalog} viewerId="fixture-owner" initialWorkspace="ws.vocab-context"/></main></StoryAuthSourceContext.Provider>);`
await build({stdin:{contents:source,loader:'tsx',resolveDir:process.cwd(),sourcefile:'managed-map-harness.tsx'},bundle:true,platform:'browser',format:'iife',outdir:out,entryNames:'index',jsx:'automatic',define:{'process.env.NODE_ENV':'"test"'},plugins:[{name:'isolate-runtime',setup(b:Builder){b.onResolve({filter:/^@\/lib\/analytics\/client$/},()=>({path:'analytics',namespace:'quiet'}));b.onResolve({filter:/^@\//},args=>({path:path.resolve('src',args.path.slice(2))+(/\.[a-z]+$/.test(args.path)?'':fs.existsSync(path.resolve('src',args.path.slice(2)+'.tsx'))?'.tsx':'.ts')}));b.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:"import React from 'react';export default function Link({children,href,...props}){return React.createElement('a',{...props,href},children)}",loader:'jsx',resolveDir:process.cwd()}));b.onResolve({filter:/analytics\/client$/},()=>({path:'analytics',namespace:'quiet'}));b.onLoad({filter:/.*/,namespace:'quiet'},()=>({contents:'export function track(){}',loader:'js'}))}}]})
fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>학습지도 격리 확인</title><link rel="stylesheet" href="/index.css"><style>body{margin:0;background:var(--bg);color:var(--t1);font-family:Arial,sans-serif}main{padding:24px;max-width:1360px;margin:auto}h1{font-size:18px}a{color:inherit}</style></head><body><div id="root"></div><script src="/index.js"></script></body></html>')
console.log('Isolated managed-map harness built; no shared writes.')

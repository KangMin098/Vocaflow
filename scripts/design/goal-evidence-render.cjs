// scripts/design/goal-evidence-render.cjs
// Local Remotion render; use the already installed workspace runtime, never a remote render service.
const fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module');
const root=path.resolve(__dirname,'../..'),web=createRequire(path.join(root,'apps/web/package.json'));
let remotion=createRequire(path.join(root,'packages/video-factory/package.json'));
try{remotion.resolve('@remotion/renderer')}catch{remotion=createRequire('D:/workspace/projects/vocaflow/main/packages/video-factory/package.json')}
const {build}=createRequire(web.resolve('vitest/package.json'))('esbuild'),{bundle}=remotion('@remotion/bundler'),renderer=remotion('@remotion/renderer');
const out=path.join(root,'docs/design/shots/goal-analysis-path-20261127'),entry=path.join(root,'tmp/goal-evidence-film-entry.js');
async function run(){
fs.mkdirSync(out,{recursive:true});
await build({entryPoints:[path.join(root,'scripts/design/goal-evidence-remotion.tsx')],outfile:entry,bundle:true,platform:'browser',format:'esm',jsx:'automatic',external:['remotion','react','react/jsx-runtime','react-dom'],tsconfig:path.join(root,'apps/web/tsconfig.json'),nodePaths:[path.join(root,'apps/web/node_modules')]});
const serveUrl=await bundle({entryPoint:entry,enableCaching:false,outDir:path.join(root,'tmp/goal-evidence-film-bundle'),webpackOverride:c=>({...c,cache:false,resolve:{...c.resolve,alias:{...c.resolve?.alias,remotion:path.dirname(remotion.resolve('remotion/package.json')),react:path.dirname(web.resolve('react/package.json'))}}})});
const browserExecutable=web('@playwright/test').chromium.executablePath();
const composition=await renderer.selectComposition({serveUrl,id:'GoalEvidence',browserExecutable});
for(const frame of [75,225,315,420])await renderer.renderStill({composition,serveUrl,browserExecutable,output:path.join(out,`remotion-${frame}.png`),frame});
await renderer.renderMedia({composition,serveUrl,browserExecutable,codec:'h264',outputLocation:path.join(out,'goal-evidence.mp4'),concurrency:2});
fs.writeFileSync(path.join(out,'film.html'),'<!doctype html><meta charset="utf-8"><title>목표로 이어지는 학습지도 · 합성 Remotion 시연</title><body style="margin:24px;background:#f6f5f2;font-family:sans-serif"><h1>목표로 이어지는 학습지도</h1><p>실제 v5 엔진의 고정 합성 응답지와 승인된 교재 메타데이터. 실제 학습자·저장·학습 효과의 증거가 아닙니다.</p><video controls preload="metadata" style="width:100%;max-width:1280px" src="goal-evidence.mp4"></video><p>새 응답지 없음 → 0/2 → 2/2 → 응답지 자료 없음. 가중 점검과 목표 도달을 구분합니다.</p>');
fs.writeFileSync(path.join(out,'remotion-result.json'),JSON.stringify({composition:'GoalEvidence',fps:30,frames:450,width:1280,height:720,render:'PASS',scope:'Local-only render. Synthetic fixture and approved bank metadata; no original passage, identity or credentials.',stills:[75,225,315,420]},null,2));console.log('REMOTION_PASS');
}
run().catch(e=>{console.error(e.message);process.exitCode=1});

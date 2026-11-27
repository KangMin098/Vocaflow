// scripts/design/goal-evidence-cases.mjs
import fs from 'node:fs';import path from 'node:path'
async function runBaselineJourney({origin,out,chromium,server,assert}){
const browser=await chromium.launch(),results=[];
try{for(const width of [1440,390]){
 const c=await browser.newContext({viewport:{width,height:width===390?844:1000},serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage();p.setDefaultTimeout(15000);const errors=[],blocked=[];p.on('pageerror',e=>errors.push(e.message));
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(r.request().method()!=='GET'){blocked.push(u.pathname);return r.abort()}return r.continue()});
 await p.goto(origin+'/csat/goal');await p.getByTestId('goal-evidence-path').waitFor();
 const board=p.getByTestId('goal-evidence-path');assert.ok((await board.textContent()).includes('62점 · 4등급'));assert.ok((await p.getByTestId('evidence-required').textContent()).includes('11/14'));assert.ok((await p.getByTestId('evidence-focus-count').textContent()).includes('5/8'));assert.ok((await p.getByTestId('evidence-recent').textContent()).includes('1/4 → 최근 4/4'));
 await p.screenshot({path:path.join(out,`01-baseline-${width}.png`),fullPage:false});await p.locator('#goal-tab-plan').click();assert.equal(await board.isVisible(),true);await board.screenshot({path:path.join(out,`02-board-${width}.png`)});
 await board.getByText('순서와 배점의 상세 근거',{exact:true}).click();assert.ok((await p.getByTestId('evidence-priority-reason').textContent()).includes('12.2'));await board.getByText('순서와 배점의 상세 근거',{exact:true}).click();
 await board.getByRole('button',{name:/문맥 의미/}).focus();await p.keyboard.press('Enter');assert.ok((await p.getByTestId('evidence-focus-count').textContent()).includes('5/9'));await board.getByRole('button',{name:/중심 의미/}).click();
 await p.getByTestId('evidence-book-open').click();await p.getByTestId('goal-book-dialog').waitFor();assert.equal(await p.getByTestId('goal-book-dialog').locator('input[value="0393ee91-a932-4b88-8290-d7ec7b909a38"]').isChecked(),true);await p.getByTestId('goal-book-dialog').screenshot({path:path.join(out,`03-book-popup-${width}.png`)});const link='Selected registered book verified; first lesson c76541b1-d0ac-4571-b7e2-22aaf9904051 from approved outline. Lesson start still requires the existing plan-save flow.';await p.keyboard.press('Escape');await p.getByTestId('goal-book-dialog').waitFor({state:'detached'});
 const decisions=[];for(const scenario of ['none','miss','pass','no-data']){await p.getByRole('combobox',{name:'고정 합성 입력'}).selectOption(scenario);await p.waitForFunction(s=>document.querySelector('[data-testid="goal-evidence-path"]')?.getAttribute('data-route')===(s==='miss'?'adjust':s==='pass'?'next':'collect'),scenario);const text=await p.getByTestId('evidence-decision').textContent();if(scenario==='miss')assert.ok(text.includes('0/2')&&text.includes('45%'));if(scenario==='pass')assert.ok(text.includes('2/2')&&text.includes('85%'));if(scenario==='no-data'){assert.equal(await p.getByTestId('evidence-book-open').count(),0);assert.equal(await p.locator('[data-testid="goal-evidence-graph"]:visible').getAttribute('data-stopped'),'true')}await p.getByTestId('goal-evidence-path').screenshot({path:path.join(out,`03-${scenario}-${width}.png`)});
 if(scenario==='miss'){await p.getByRole('link',{name:'근거부터 짚는 방법으로 계획 검토'}).click();assert.equal(await p.getByTestId('goal-reach').getAttribute('data-goal-tab'),'review');await p.locator('#goal-tab-plan').click()}
 if(scenario==='pass'){await p.getByTestId('evidence-next-open').click();await p.getByTestId('goal-book-dialog').waitFor();await p.keyboard.press('Escape');await p.getByTestId('goal-book-dialog').waitFor({state:'detached'});assert.ok((await p.getByTestId('evidence-focus-count').textContent()).includes('6/9'))}
 if(scenario==='no-data'){await p.getByTestId('evidence-add-sheet').click();assert.equal(await p.getByTestId('goal-reach').getAttribute('data-goal-tab'),'inputs')}
 decisions.push({scenario,text});}
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.deepEqual(errors,[]);assert.equal(blocked.length,0);results.push({width,decisions,errors,blockedWrites:blocked.length,bookLink:link,keyboardSelection:true,popupEscape:true,realDbWrites:0});await c.close();
}}finally{await browser.close();server.close();fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({scope:'Actual goal components; fixed synthetic v5 inputs and approved book-metadata snapshot. No authenticated DB or production-route acceptance.',results},null,2))}}

export async function run(args){
if(process.env.GOAL_CHECK_FULL_JOURNEY==='1')return runBaselineJourney(args)
const {origin,out,chromium,server,assert}=args,folder=path.join(out,'motion');fs.mkdirSync(folder,{recursive:true})
const browser=await chromium.launch(),results=[]
const graph=p=>p.locator('[data-testid="goal-evidence-graph"]:visible')
const settle=async p=>p.waitForFunction(()=>document.querySelector('[data-testid="goal-evidence-graph"][data-motion-state="complete"]')!==null)
const inspect=async(p,time)=>graph(p).evaluate((el,t)=>{
  const animations=el.getAnimations({subtree:true}).filter(a=>a.id.startsWith('goal-'))
  for(const a of animations){a.pause();a.currentTime=t}
  return {cell:el.dataset.motionCell,mode:el.dataset.motionMode,destination:el.dataset.destination,sourceCount:el.querySelectorAll('[data-motion-source]').length,
    routeOffset:getComputedStyle(el.querySelector('[data-motion-ink="route"]')).strokeDashoffset,
    abilityOpacity:getComputedStyle(el.querySelector('[data-motion-focus="ability"]')).opacity,
    animations:animations.map(a=>({id:a.id,delay:a.effect.getTiming().delay,duration:a.effect.getTiming().duration,frames:a.effect.getKeyframes()}))}
},time)
try{for(const width of[1440,390]){
  const c=await browser.newContext({viewport:{width,height:width===390?844:1000},reducedMotion:'no-preference',serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(15000);const errors=[],writes=[];p.on('pageerror',e=>errors.push(e.message))
  await c.route('**/*',r=>new URL(r.request().url()).origin!==origin||r.request().method()!=='GET'?(r.request().method()!=='GET'&&writes.push(r.request().url()),r.abort()):r.continue())
  await p.addInitScript(()=>{
    const original=Element.prototype.animate
    Element.prototype.animate=function(...a){const animation=original.apply(this,a);if(window.pauseGoalMotion&&this.closest('svg[data-live-motion=true]')){animation.pause();animation.currentTime=0}return animation}
  })
  await p.goto(origin+'/csat/goal');await settle(p);await p.getByTestId('goal-evidence-path').evaluate(el=>el.scrollIntoView({block:'start'}))
  await p.evaluate(()=>{window.pauseGoalMotion=true})
  const pick=p.getByRole('button',{name:/문맥 의미/});await pick.focus();await p.keyboard.press('Enter')
  await p.waitForFunction(()=>document.querySelector('[data-motion-cell="V2-D2"][data-motion-mode="full"]'))
  assert.equal(await pick.getAttribute('aria-pressed'),'true');assert.equal(await pick.evaluate(el=>document.activeElement===el),true)
  assert.ok((await p.getByTestId('evidence-reading-action').textContent()).includes('낱말'))
  const first=await inspect(p,0),unit=Number(first.animations[0].duration)
  assert.ok(first.animations.some(a=>a.id.startsWith('goal-packet')));assert.ok(first.animations.some(a=>a.delay===unit*2));assert.equal(first.cell,'V2-D2');assert.equal(first.sourceCount,9)
  const states=[]
  for(const [name,time]of[['01-selected',0],['02-evidence-moving',unit/2],['03-route-moving',unit*2.5],['04-complete',unit*3]]){
    states.push({name,time,...await inspect(p,time)});await p.screenshot({path:path.join(folder,`${name}-${width}.png`)})
  }
  assert.ok(Number.parseFloat(states[0].routeOffset)>.9);assert.ok(Number.parseFloat(states[3].routeOffset)<.01)
  assert.ok(Number.parseFloat(states[0].abilityOpacity)<.01);assert.ok(Number.parseFloat(states[3].abilityOpacity)>.99)
  const bounds=await graph(p).boundingBox();assert.ok(bounds.y>=0&&bounds.y+bounds.height<=p.viewportSize().height+1)
  // Resume normal timing, interrupt it immediately, and keep only the final source/route.
  await p.evaluate(()=>{window.pauseGoalMotion=false})
  await p.getByRole('button',{name:/중심 의미/}).click();await p.getByRole('button',{name:/연결 · 흐름/}).click();await p.getByRole('button',{name:/문맥 의미/}).click();await settle(p)
  assert.equal(await graph(p).getAttribute('data-motion-cell'),'V2-D2')
  const stale=await p.evaluate(()=>document.getAnimations().filter(a=>a.id.startsWith('goal-')&&a.effect?.target?.closest('svg')?.dataset.motionCell!=='V2-D2').length)
  assert.equal(stale,0)
  // Mid-flight media changes cancel geometry, preserving a gentle state sequence.
  await p.getByRole('button',{name:/중심 의미/}).click();await p.emulateMedia({reducedMotion:'reduce'});await settle(p)
  const reduced=await inspect(p,unit*3)
  assert.equal(reduced.mode,'reduced');assert.ok(reduced.animations.every(a=>a.frames.every(f=>!('transform'in f)&&!('strokeDashoffset'in f))))
  await p.screenshot({path:path.join(folder,`05-reduced-${width}.png`)})
  for(const scenario of['none','miss','pass','no-data']){
    await p.getByRole('combobox',{name:'고정 합성 입력'}).selectOption(scenario);await settle(p)
    const destination=await graph(p).getAttribute('data-destination');assert.equal(destination,scenario==='miss'?'method':scenario==='pass'?'next':'wait')
    if(scenario==='none')assert.equal(await graph(p).evaluate(el=>el.getAnimations({subtree:true}).some(a=>a.id.startsWith('goal-packet')&&a.effect.target?.dataset.motionPacket==='route')),false)
    if(scenario==='no-data')assert.equal(await graph(p).getAttribute('data-has-evidence'),'false')
    await p.screenshot({path:path.join(folder,`06-${scenario}-${width}.png`)})
  }
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.deepEqual(errors,[]);assert.equal(writes.length,0)
  results.push({width,scope:'Actual product components and native WAAPI. Stills pause real animations at their native times; no retiming.',states,reduced,rapidFinal:'V2-D2',staleAnimations:stale,keyboardFocus:true,errors,writes})
  await c.close()
  // Short real-time product recordings, independently of the paused still inspection.
  for(const mode of['no-preference','reduce']){
    const videoContext=await browser.newContext({viewport:{width,height:width===390?844:1000},reducedMotion:mode,serviceWorkers:'block',recordVideo:{dir:path.join(folder,'recordings'),size:{width,height:width===390?844:1000}}}),page=await videoContext.newPage()
    await videoContext.route('**/*',r=>new URL(r.request().url()).origin!==origin||r.request().method()!=='GET'?r.abort():r.continue())
    await page.goto(origin+'/csat/goal');await settle(page);await page.getByTestId('goal-evidence-path').evaluate(el=>el.scrollIntoView({block:'start'}))
    await page.waitForTimeout(400)
    for(const name of[/문맥 의미/,/중심 의미/]){await page.getByRole('button',{name}).click();await settle(page);await page.waitForTimeout(350)}
    for(const name of[/연결 · 흐름/,/문맥 의미/,/중심 의미/])await page.getByRole('button',{name}).click()
    await settle(page);await page.waitForTimeout(400)
    for(const scenario of['none','miss','pass','no-data']){await page.getByRole('combobox',{name:'고정 합성 입력'}).selectOption(scenario);await settle(page);await page.waitForTimeout(450)}
    const video=page.video();await videoContext.close();fs.copyFileSync(await video.path(),path.join(folder,`product-${width}-${mode==='reduce'?'reduced':'motion'}.webm`))
  }
}}finally{await browser.close();server.close();fs.writeFileSync(path.join(folder,'verification.json'),JSON.stringify({scope:'Motion follow-up only; fixed synthetic v5 inputs and approved registered metadata. No actual Auth/DB/3000 or prior full journey rerun.',results},null,2));fs.writeFileSync(path.join(folder,'index.html'),motionIndex())}
}

export function motionIndex(){return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>실제 학습지도 컴포넌트 모션 검수</title><style>body{margin:24px;background:#f7f6f3;color:#252420;font:16px/1.7 sans-serif;word-break:keep-all}main{max-width:1440px;margin:auto}section{margin:32px 0;border-top:1px solid #ccc;padding-top:16px}video{max-width:100%;max-height:80vh;background:#fff}nav{display:flex;gap:16px;flex-wrap:wrap}a{color:inherit}p{max-width:960px}</style><main><h1>실제 학습지도 컴포넌트 모션</h1><p>고정 합성 응답지·승인된 교재 메타데이터로 렌더한 제품 React 화면의 브라우저 녹화입니다. Remotion 시연과 구분합니다. 실제 인증·DB 저장·채점은 실행하지 않았습니다.</p><p>정오 근거 → 선택한 능력 → 교재/방법 검토/다음 약점/대기. 제목과 문구는 즉시 바뀌며 보조 모션만 순서대로 실행합니다.</p><nav><a href="verification.json">실행 결과</a><a href="../film.html">기존 Remotion 시연(보존)</a></nav>${[1440,390].map(w=>`<section><h2>${w}px · 실제 속도</h2><video controls preload="metadata" src="product-${w}-motion.webm"></video><h3>같은 화면 · 동작 줄이기</h3><video controls preload="metadata" src="product-${w}-reduced.webm"></video><nav>${['01-selected','02-evidence-moving','03-route-moving','04-complete','05-reduced'].map(p=>`<a href="${p}-${w}.png">${p}</a>`).join('')}</nav></section>`).join('')}<p>정지 캡처는 실제 WAAPI 애니메이션을 원래 시간값에서 일시 정지해 확인했습니다. 영상은 시간값을 바꾸지 않은 별도 실행입니다.</p></main></html>`}

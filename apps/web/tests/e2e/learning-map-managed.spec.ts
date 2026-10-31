// apps/web/tests/e2e/learning-map-managed.spec.ts
// Isolated real component interaction; this is not live learner efficacy or shared DB verification.
import { test,expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
const dir=path.resolve('test-results-csat-map-management/harness')
test.use({storageState:undefined,viewport:{width:1440,height:1000}})
test.beforeEach(async({page})=>{
  await page.route('http://localhost:4179/**',async route=>{
    const u=new URL(route.request().url());const file=u.pathname==='/'?'index.html':u.pathname.slice(1)
    if(!['index.html','index.js','index.css'].includes(file)){await route.abort();return}
    await route.fulfill({path:path.join(dir,file),contentType:file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript'})
  })
  await page.goto('http://localhost:4179/')
})
test('dynamic task selection changes learning meaning and related paths without grading clicks',async({page})=>{
  await page.getByRole('button',{name:/문맥 의미 선택/}).first().click()
  await expect(page.locator('#managed-task-title')).toHaveText('문맥 의미 선택')
  await page.getByText('연습 방법·확인 범위',{exact:true}).click()
  await expect(page.getByText('별도 예문: The objective is clear.',{exact:false})).toBeVisible()
  expect(new URL(page.url()).searchParams.get('map_task')).toBe('v.contextual_sense')
  await page.getByRole('button',{name:'학습 묶음',exact:true}).click()
  await expect(page.getByRole('link',{name:/계획 보기/}).first()).toBeVisible()
  for(const width of [1440,1280]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false)}
})
test('save plan uses release and expected version, and clears personal state on account change',async({page})=>{
  let writes=0
  await page.route('**/api/csat/learning-map/plan',async route=>{
    const r=route.request()
    if(r.method()==='POST'){const b=r.postDataJSON();expect(b.releaseId).toBe('11111111-1111-4111-8111-111111111111');expect(b.workspaceId).toBe('ws.vocab-context');expect(b.expectedVersion).toBe(0);expect(b).not.toHaveProperty('userId');expect(b).not.toHaveProperty('planned');writes++;await route.fulfill({json:{version:1,reused:false}})}
    else await route.fulfill({json:{installed:true,plans:[{workspaceId:'ws.vocab-context',releaseId:'11111111-1111-4111-8111-111111111111',version:1,title:'문맥 속 어휘',goal:'의미를 읽어요',createdAt:'2020-01-01T00:00:00Z',materials:[],history:[{version:1,createdAt:'2020-01-01T00:00:00Z',releaseId:'11111111-1111-4111-8111-111111111111'}]}]}})
  })
  await page.getByRole('button',{name:'이 구성으로 계획 저장',exact:true}).click()
  await expect(page.getByRole('heading',{name:'문맥 속 어휘 · 저장 1판',exact:true})).toBeVisible()
  expect(writes).toBe(1)
  await page.evaluate(()=>(window as unknown as {switchMapAccount:()=>void}).switchMapAccount())
  await expect(page.getByRole('heading',{name:'계정을 다시 확인해 주세요',exact:true})).toBeVisible()
  await expect(page.getByRole('heading',{name:'문맥 속 어휘 · 저장 1판',exact:true})).toHaveCount(0)
})

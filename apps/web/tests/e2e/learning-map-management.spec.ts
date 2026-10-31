// apps/web/tests/e2e/learning-map-management.spec.ts
// Real authenticated rendering; all mutations below are intercepted in-browser (no shared DB writes).
import { test,expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { baselineCatalog } from '../../src/lib/csat/map/management/baseline'
import type { ManagementSnapshot,MapDraft,MapDocument } from '../../src/lib/csat/map/management/model'
test.setTimeout(180000)
test.use({storageState:process.env.PLAYWRIGHT_ADMIN_STORAGE_STATE??'playwright-auth/.auth-map-management.json',viewport:{width:1440,height:1000}})

test('authenticated four-tab screen, keyboard access and accessibility (read-only)',async({page})=>{
  await page.goto('/admin/csat/learning-map',{waitUntil:'domcontentloaded'})
  await expect(page.getByRole('heading',{name:'학습지도',exact:true,level:1})).toBeVisible({timeout:60000})
  await expect(page.getByTestId('learning-map-management')).toBeVisible()
  const tabs=page.getByRole('navigation',{name:'학습지도 관리',exact:true})
  for(const tab of ['교육체계','학습 구성','개정·적용','운영 확인']) {
    await tabs.getByRole('button',{name:tab,exact:true}).click();await expect(tabs.getByRole('button',{name:tab,exact:true})).toHaveAttribute('aria-current','page')
  }
  await tabs.getByRole('button',{name:'교육체계',exact:true}).click()
  await page.getByLabel('TASK 찾기',{exact:true}).fill('문맥')
  await expect(page.getByTestId('learning-map-management')).toHaveAttribute('data-ready','true')
  await page.getByRole('button',{name:/문맥 의미 선택/}).click()
  await expect(page.getByLabel('TASK 이름',{exact:true})).toHaveValue('문맥 의미 선택')
  await page.getByLabel('TASK 찾기',{exact:true}).focus();await page.keyboard.press('Tab')
  expect(await page.evaluate(()=>document.activeElement?.tagName)).toBe('BUTTON')
  const audit=await new AxeBuilder({page}).include('[data-testid="learning-map-management"]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
  expect(audit.violations).toEqual([])
  for(const width of [1440,1280]) {await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false)}
})

test('draft editing, review invalidation, publish and restore UI with isolated responses',async({page})=>{
  const baseline=baselineCatalog();let draft:MapDraft|null=null
  const snapshot:ManagementSnapshot={installed:true,baseline,active:null,control:{active_release:null,revision:1},drafts:[],releases:[],events:[]}
  const id='11111111-1111-4111-8111-111111111111';let writes=0
  await page.route('**/api/admin/csat/learning-map*',async route=>{
    const request=route.request();if(request.method()==='GET'){await route.fulfill({json:new URL(request.url()).searchParams.has('release')?{release:snapshot.active}:snapshot});return}
    expect(request.method()).toBe('POST');const {action,input}=request.postDataJSON();writes++
    if(action==='create')draft={id,base_release:null,title:'학습지도 개정',note:'',document:structuredClone(baseline),revision:1,state:'draft',created_by:id,updated_by:id,reviewed_by:null,reviewed_at:null,release_id:null,created_at:'2026-10-31T11:00:00Z',updated_at:'2026-10-31T11:00:00Z'}
    if(action==='save'){Object.assign(draft!,{document:input.document as MapDocument,title:input.title,note:input.note,state:'draft',reviewed_by:null,revision:draft!.revision+1})}
    if(action==='review')Object.assign(draft!,{state:'reviewed',reviewed_by:id,revision:draft!.revision+1})
    if(action==='apply'){const release={id:'22222222-2222-4222-8222-222222222222',title:draft!.title,note:draft!.note,document:draft!.document,created_by:id,created_at:'2026-10-31T11:10:00Z'};snapshot.active=release;snapshot.control={active_release:release.id,revision:2};snapshot.releases=[release];Object.assign(draft!,{state:'applied',release_id:release.id,revision:draft!.revision+1})}
    if(action==='restore'){snapshot.active=null;snapshot.control={active_release:null,revision:3}}
    snapshot.drafts=draft?[draft]:[];await route.fulfill({json:{result:draft}})
  })
  await page.goto('/admin/csat/learning-map',{waitUntil:'domcontentloaded'})
  await page.getByRole('button',{name:'새 개정안',exact:true}).click()
  await expect(page.getByText('개정안을 만들었습니다.',{exact:false})).toBeVisible()
  await page.getByLabel('TASK 이름',{exact:true}).fill('기본 뜻을 떠올리기')
  await page.getByRole('button',{name:'저장',exact:true}).click()
  await page.getByRole('navigation',{name:'학습지도 관리',exact:true}).getByRole('button',{name:'개정·적용',exact:true}).click()
  await page.getByLabel('개정 이름',{exact:true}).fill('격리 UI 개정 검증')
  await page.getByLabel('변경 이유·외부 출처·자체 연구 근거',{exact:true}).fill('표현 개선. 수행 목표·기록 해석은 유지.')
  await page.getByRole('button',{name:'저장',exact:true}).click()
  await page.getByRole('button',{name:'검수 완료 기록',exact:true}).click()
  await expect(page.getByRole('button',{name:/서비스 적용/})).toBeEnabled()
  await page.getByLabel('개정 이름',{exact:true}).fill('격리 UI 검증 · 재수정')
  await expect(page.getByRole('button',{name:/서비스 적용/})).toBeDisabled()
  await page.getByRole('button',{name:'저장',exact:true}).click()
  await expect(page.getByRole('button',{name:/서비스 적용/})).toBeDisabled()
  await page.getByRole('button',{name:'검수 완료 기록',exact:true}).click()
  page.on('dialog',dialog=>dialog.accept())
  await page.getByRole('button',{name:/서비스 적용/}).click()
  await expect(page.getByText('새 적용판으로 전환했습니다.',{exact:false})).toBeVisible()
  await page.getByRole('combobox',{name:/편집할 개정안/}).selectOption('history:22222222-2222-4222-8222-222222222222')
  await expect(page.getByText('이전 적용판을 읽기 전용으로 보고 있습니다.',{exact:false})).toBeVisible()
  await expect(page.getByRole('button',{name:'저장',exact:true})).toBeDisabled()
  await page.getByLabel('복귀 이유',{exact:true}).fill('기본판 복귀 흐름 확인')
  await page.getByRole('button',{name:'이 적용판으로 복귀',exact:true}).click()
  await expect(page.getByText('선택한 적용판으로 복귀했습니다.',{exact:false})).toBeVisible()
  expect(writes).toBe(8);expect(snapshot.releases).toHaveLength(1)
})

test('anonymous requests cannot read management data',async({browser,baseURL})=>{
  const context=await browser.newContext({storageState:undefined})
  try {const response=await context.request.get(`${baseURL}/api/admin/csat/learning-map`);expect(response.status()).toBe(401)}finally{await context.close()}
})

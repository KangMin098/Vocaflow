// apps/web/tests/e2e/learning-map-learner-detail.spec.ts
// Real authenticated UI. Analytics are intercepted; no learner attempts or shared plans are written.
import { test,expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test.use({storageState:'playwright-auth/.auth-map-management.json',viewport:{width:1440,height:900}})
test.beforeEach(async({page})=>{await page.route('**/api/analytics/event',r=>r.fulfill({json:{ok:true}}))})
const map='/csat/diagnosis?tab=map&view=full'
test('admin content aligns with the shared heading at every PC width',async({page})=>{
  for(const width of [1280,1440,1920]){
    await page.setViewportSize({width,height:900});await page.goto('/admin/csat/learning-map')
    const content=page.getByTestId('learning-map-management');await expect(content).toHaveAttribute('data-ready','true')
    const actual=await content.boundingBox();const heading=await page.locator('[data-admin-panel] h1').boundingBox()
    expect(actual).not.toBeNull();expect(heading).not.toBeNull()
    expect(Math.abs(actual!.x-heading!.x)).toBeLessThan(1)
    expect(Math.abs(actual!.width-heading!.width)).toBeLessThan(1)
  }
})
test('comparison changes meaning without grading; keyboard and focus return work',async({page})=>{
  const writes:string[]=[];page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname.startsWith('/api/csat/'))writes.push(r.url())})
  await page.goto(map)
  const opener=page.locator('[data-node="v.contextual_sense"]');await opener.click()
  const dialog=page.getByTestId('task-detail');await expect(dialog).toBeVisible()
  const header=await dialog.locator(':scope > div').first().boundingBox()
  const tabs=await dialog.getByRole('tablist',{name:'학습 상세 보기'}).boundingBox()
  expect(header!.height).toBeCloseTo(56,0)
  expect(tabs!.y).toBeGreaterThanOrEqual(header!.y)
  expect(tabs!.y+tabs!.height).toBeLessThanOrEqual(header!.y+header!.height)
  expect(await dialog.getByRole('heading',{level:2}).evaluate(e=>getComputedStyle(e).fontFamily)).toContain('Inter Variable')
  expect(await dialog.evaluate(e=>getComputedStyle(e.querySelector('[role="tabpanel"]')!.parentElement!).backgroundColor===getComputedStyle(e).backgroundColor)).toBe(true)
  await expect(page.getByTestId('task-scene-explanation')).toContainText('달성하려는 목표')
  const second=page.getByRole('button',{name:/문장 B We need an objective opinion/});await second.focus();await page.keyboard.press('Enter')
  await expect(second).toHaveAttribute('aria-pressed','true')
  await expect(page.getByTestId('task-scene-explanation')).toContainText('객관적인')
  await expect(dialog).not.toContainText('돌아온 뒤')
  expect(writes).toEqual([])
  await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(opener).toBeFocused()
})
test('all popup tabs exclude administrative diagnostics and retain usable paths',async({page})=>{
  await page.goto(map);await page.locator('[data-node="v.contextual_sense"]').click()
  const dialog=page.getByTestId('task-detail')
  for(const tab of ['ws-tab-overview','detail-tab-evidence','ws-tab-plan']){
    const button=page.getByTestId(tab);if(await button.isEnabled())await button.click()
    await expect(dialog).not.toContainText(/정식 자격|적격 자료|공급 기록|납품 완료|라인 수준|현재 주석|AI 2명|설계만/)
  }
  await page.getByTestId('ws-tab-overview').click()
  await page.getByTestId('detail-workspace-link').first().click()
  await expect(page.getByTestId('ws-modal')).toBeVisible()
  await expect(page.locator('[role="dialog"]')).toHaveCount(1)
  await expect(page.getByTestId('ws-modal').getByRole('heading',{name:'학습 흐름',exact:true})).toBeVisible()
})
test('popup accessibility and bounds at PC sizes, including held examples',async({page})=>{
  for(const width of [1280,1440]){
    await page.setViewportSize({width,height:900});await page.goto(map);await page.locator('[data-node="r.central_meaning"]').click()
    for(const tab of ['ws-tab-overview','detail-tab-evidence']){
      await page.getByTestId(tab).click()
      const violations=(await new AxeBuilder({page}).include('[data-testid="task-detail"]').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations
      expect(violations).toEqual([])
      const bounds=await page.getByTestId('task-detail').boundingBox();expect(bounds!.width).toBeLessThanOrEqual(680);expect(bounds!.height).toBeLessThanOrEqual(760)
    }
    await page.keyboard.press('Escape')
    await page.locator('[data-testid="umap-node"][data-hold="true"]').first().click()
    await expect(page.getByTestId('task-detail')).toContainText('대조 예문을 준비하고 있어요')
    await expect(page.getByTestId('task-learning-scene')).toHaveCount(0)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false)
  }
})
test('dark and reduced motion preserve comparison, and larger text stays inside one dialog',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'})
  await page.goto(map);await page.locator('[data-node="s.form_scope"]').click()
  await page.evaluate(()=>{document.documentElement.setAttribute('data-theme','dark');document.documentElement.style.setProperty('--csat-fs-scale','1.3')})
  await page.waitForTimeout(350)
  const dialog=page.getByTestId('task-detail')
  await page.getByRole('button',{name:/아무도 아님 No students agreed/}).click()
  await expect(page.getByTestId('task-scene-explanation')).toContainText('동의한 학생이 없다')
  const violations=(await new AxeBuilder({page}).include('[data-testid="task-detail"]').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations
  expect(violations).toEqual([])
  expect(await dialog.evaluate(e=>e.scrollWidth>e.clientWidth)).toBe(false)
  await expect(page.locator('[role="dialog"]')).toHaveCount(1)
})

test('workspace uses a timeline and the plan uses grouped steps inside one scroll boundary',async({page})=>{
  const writes:string[]=[]
  page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname.startsWith('/api/csat/'))writes.push(r.url())})
  await page.goto(map);await page.locator('[data-node="v.contextual_sense"]').click()
  await page.getByTestId('detail-workspace-link').first().click()
  const dialog=page.getByTestId('ws-modal')
  const timeline=dialog.getByRole('list',{name:'학습 순서와 준비된 문항'})
  await expect(timeline.getByTestId('ws-stage')).toHaveCount(4)
  await expect(dialog.getByRole('group',{name:'학습 목표',exact:true})).toBeVisible()
  await expect(dialog.getByTestId('ws-stage').first()).toBeVisible()
  await expect(dialog.getByRole('heading',{name:'준비된 문항',exact:true})).toHaveCount(0)
  for(const tab of ['ws-tab-overview','detail-tab-evidence','ws-tab-plan']){
    await page.getByTestId(tab).click()
    await expect(page.locator('[role="dialog"]')).toHaveCount(1)
    expect((await new AxeBuilder({page}).include('[data-testid="ws-modal"]').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([])
    expect(await dialog.evaluate(e=>e.scrollWidth>e.clientWidth)).toBe(false)
  }
  await expect(dialog.getByRole('heading',{name:'학습 순서와 분량 조정',exact:true})).toBeVisible()
  const saveHeading=dialog.getByRole('heading',{name:'내 계획으로 저장',exact:true})
  await saveHeading.scrollIntoViewIfNeeded();await expect(saveHeading).toBeVisible()
  await expect(dialog.getByTestId('plan-reason')).toBeVisible()
  await expect(dialog.getByTestId('plan-note')).toBeVisible()
  await expect(dialog.getByRole('tab',{name:'학습계획',exact:true})).toBeVisible()
  await expect(dialog.getByRole('button',{name:'닫기',exact:true}).last()).toBeVisible()
  expect(writes).toEqual([])
})

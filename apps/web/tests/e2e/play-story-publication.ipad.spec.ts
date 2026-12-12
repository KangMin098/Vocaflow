// apps/web/tests/e2e/play-story-publication.ipad.spec.ts
// Actual components/media, controlled publication/auth boundary. No real catalog or DB mutation.
import { test, expect } from '@playwright/test'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer, type Server } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { adminFixtureCss } from './_support/admin-fixture-css'

const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..'), requireTool = createRequire(path.join(web, 'package.json'))
const folder = path.join(web, 'content/play-story-assets/pip-snack/r2/5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171')
const receipt = JSON.parse(readFileSync(path.join(folder, 'receipt.json'), 'utf8'))
let html: string, server: Server
const sockets = new Set<Socket>()
test.use({ trace: 'off', video: 'off' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
  const built = await build({ stdin: { resolveDir: web, loader: 'tsx', contents: `
    import {useState} from 'react'; import {createRoot} from 'react-dom/client';
    import {PlayStoryPublication} from './src/app/admin/play/story-preview/PlayStoryPublication';
    import {PlaySpaces} from './src/components/kids/PlaySpaces'; import {PlayMagazine} from './src/components/kids/PlayMagazine';
    import {PLAY_WORDS} from './src/lib/play-content/words';
    const receipt=${JSON.stringify(receipt)}, words=Object.values(PLAY_WORDS); let currentAudio=null;
    window.publicationFixture={active:false, played:[], mount:null};
    const stop=()=>{currentAudio?.pause();currentAudio=null;};
    const play=src=>{stop();currentAudio=new Audio(src);void currentAudio.play().then(()=>window.publicationFixture.played.push(src)).catch(()=>{});};
    function App(){const[view,setView]=useState('admin');window.publicationFixture.mount=setView;
      const media=file=>'/api/kids/story-media?'+new URLSearchParams({childId:'11111111-1111-4111-8111-111111111111',id:'pip-snack',revision:'2',publicationHash:'${'f'.repeat(64)}',file});
      const stories=window.publicationFixture.active?[{id:'pip-snack',revision:2,publicationHash:'${'f'.repeat(64)}',title:receipt.request.brief.title,image:media('image'),columns:2,rows:2,captionWordPlayback:false,sourceWords:[...new Set(receipt.request.scenes.flatMap(s=>s.words))],scenes:receipt.request.scenes.map((scene,index)=>({...scene,words:[],motion:'none',audio:media('scene-'+(index+1))}))}]:[];
      const close=()=>{stop();setView('admin');};
      if(view==='theater')return <div className="kids-root"><PlaySpaces kind="theater" words={words} books={[]} stories={stories} play={play} stop={stop} onClose={close}/></div>;
      if(view==='magazine')return <div className="kids-root"><PlayMagazine issue={{available:true,id:'weekly-fixture',from:'2026-12-07',to:'2026-12-13',theme:'family',title:'Fixture',guideAudio:media('scene-1'),words:words.slice(0,4),story:!!stories.length,storyId:stories[0]?.id??null,books:[],worksheet:null,worksheetStatus:'preparing'}} books={[]} stories={stories} play={play} stop={stop} onClose={close} onGuardian={close}/></div>;
      return <div style={{maxWidth:1050,margin:'auto',padding:24}}><PlayStoryPublication locator={{id:'pip-snack',revision:2,briefHash:receipt.brief_sha256}}/></div>;
    } createRoot(document.getElementById('root')).render(<App/>);
  ` }, outfile: 'publication-fixture.js', bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { '@': path.join(web, 'src'), 'next/image': path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx'), 'next/navigation': path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx'), 'next/link': path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx'), '@/lib/analytics/client': path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx') }, define: { 'process.env.NODE_ENV': '"development"' } })
  const css = await adminFixtureCss(web), kidsCss = ['kids.css', 'kids-tablet.css', 'kids-delight.css', 'kids-world.css'].map(file => readFileSync(path.join(web, 'src/components/kids', file), 'utf8')).join('\n')
  html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}\n${kidsCss}\n${built.outputFiles.filter((file: { path: string }) => file.path.endsWith('.css')).map((file: { text: string }) => file.text).join('\n')}</style></head><body data-area="admin"><main id="root"></main><script>${built.outputFiles.find((file: { path: string }) => file.path.endsWith('.js')).text}</script></body></html>`
})
test.afterAll(async () => { if (server) await new Promise<void>(resolve => { server.close(() => resolve()); for (const socket of sockets) socket.destroy() }); sockets.clear() })

test('local story publication connects exact learner revision and withdraws without legacy resurrection', async ({ page }, info) => {
  let published = false, withdrawn = false, publishAttempts = 0
  const errors: string[] = [], unexpected: string[] = [], actions: string[] = []
  const publication = { publicationHash: 'f'.repeat(64) }
  server = createServer((request, response) => {
    const url = new URL(request.url!, 'http://localhost'), file = url.searchParams.get('file')
    if (url.pathname === '/kids/media/expansion/space-theater.wav') {
      const bytes = readFileSync(path.join(web, 'public/kids/media/expansion/space-theater.wav'))
      response.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': bytes.length }); response.end(bytes); return
    }
    if (url.pathname !== '/api/kids/story-media' || !published || withdrawn || !file || !['image', 'scene-1', 'scene-2', 'scene-3', 'scene-4'].includes(file) || url.searchParams.get('publicationHash') !== publication.publicationHash) { response.writeHead(404); response.end(); return }
    const bytes = readFileSync(path.join(folder, file === 'image' ? receipt.image.file : `${file}.wav`)), headers = { 'Content-Type': file === 'image' ? 'image/png' : 'audio/wav', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store' }
    const match = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '')
    if (match && request.method === 'GET') { const first = Number(match[1]), last = Math.min(match[2] ? Number(match[2]) : bytes.length - 1, bytes.length - 1); if (first > last) { response.writeHead(416); response.end(); return } response.writeHead(206, { ...headers, 'Content-Length': last - first + 1, 'Content-Range': `bytes ${first}-${last}/${bytes.length}` }); response.end(bytes.subarray(first, last + 1)); return }
    response.writeHead(200, { ...headers, 'Content-Length': bytes.length }); response.end(request.method === 'HEAD' ? undefined : bytes)
  })
  server.on('connection', socket => { sockets.add(socket); socket.once('close', () => sockets.delete(socket)) })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve)); const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  page.on('pageerror', error => errors.push(error.message))
  const bundle = () => ({ receiptHash: 'a'.repeat(64), reviewSetHash: 'b'.repeat(64), gateError: null, previews: [{ orientation: 'landscape', previewHash: 'c'.repeat(64) }, { orientation: 'portrait', previewHash: 'd'.repeat(64) }], orientations: { landscape: true, portrait: true }, publication: published ? publication : null, withdrawal: withdrawn ? { reason: '이야기 근거를 다시 확인할 동안 학습자 제공을 중지합니다.' } : null })
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.protocol === 'blob:' && url.pathname.startsWith(`${origin}/`)) return route.continue()
    if (url.pathname === '/publication-fixture') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
    if (url.origin === origin && ['/api/kids/story-media', '/kids/media/expansion/space-theater.wav'].includes(url.pathname)) return route.continue()
    if (url.pathname === '/api/admin/play/story-publication') {
      if (request.method() === 'GET') return route.fulfill({ json: bundle() })
      const input = request.postDataJSON(); actions.push(input.action); expect(input).not.toHaveProperty('actorId')
      if (input.action === 'publish') {
        publishAttempts++; expect(input).toMatchObject({ receiptHash: 'a'.repeat(64), reviewSetHash: 'b'.repeat(64), previewHashes: { landscape: 'c'.repeat(64), portrait: 'd'.repeat(64) } })
        if (publishAttempts === 1) return route.fulfill({ status: 400, json: { error: '현재 낱말 판정을 다시 읽어 재시도하세요.' } })
        const replayed = published; published = true; return route.fulfill({ json: { ...bundle(), replayed } })
      }
      expect(input.publicationHash).toBe(publication.publicationHash); withdrawn = true; return route.fulfill({ json: { publication, withdrawal: bundle().withdrawal, replayed: false } })
    }
    unexpected.push(`${request.method()} ${url.pathname}`); return route.abort()
  })
  await page.goto(`${origin}/publication-fixture`); await page.getByRole('button', { name: '발행 관문과 현재 개정 읽기', exact: true }).click()
  const publish = page.getByRole('button', { name: '현재 개정 로컬 발행', exact: true })
  await expect(publish).toBeDisabled(); await page.getByRole('checkbox').check(); await page.screenshot({ path: info.outputPath('publication-ready.png') })
  await publish.click(); await expect(page.getByRole('status')).toContainText('다시 읽어'); await publish.click(); await expect(page.getByRole('status')).toContainText('로컬 발행 목록')
  await publish.click(); await expect(page.getByRole('status')).toContainText('기존 발행')
  await page.evaluate(() => { const fixture = (window as unknown as { publicationFixture: { active: boolean; mount: (view: string) => void } }).publicationFixture; fixture.active = true; fixture.mount('theater') })
  const theater = page.getByRole('dialog', { name: '그림 이야기 극장', exact: true })
  await expect(theater).toBeVisible(); await expect(theater.locator('img')).toHaveJSProperty('naturalWidth', 1774)
  for (const button of await theater.getByRole('button').all()) {
    const box = await button.boundingBox(); expect(box).not.toBeNull()
    expect(box!.width).toBeGreaterThanOrEqual(64); expect(box!.height).toBeGreaterThanOrEqual(64)
    expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width); expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  }
  await page.screenshot({ path: info.outputPath('published-learner-scene.png') })
  await page.getByRole('button', { name: '핍의 간식 나눔 이야기 시작', exact: true }).click()
  for (let index = 1; index <= 4; index++) { await expect.poll(() => page.evaluate(() => (window as unknown as { publicationFixture: { played: string[] } }).publicationFixture.played.length)).toBe(index); if (index < 4) await page.getByRole('button', { name: '다음 이야기 장면', exact: true }).click() }
  await page.getByRole('button', { name: '낱말 자막과 함께 듣기', exact: true }).click(); await expect(theater.locator('.play-story-captions')).toHaveText('Happy. Family.'); await expect(theater.locator('.play-story-captions button')).toHaveCount(0)
  await theater.getByRole('button', { name: '홈으로', exact: true }).click()
  await page.evaluate(() => (window as unknown as { publicationFixture: { mount: (view: string) => void } }).publicationFixture.mount('magazine'))
  await page.getByRole('button', { name: '이번 주 핍의 간식 나눔 이야기', exact: true }).click(); await expect(page.locator('.play-story-theater img')).toHaveAttribute('src', /\/api\/kids\/story-media\?.*publicationHash=f{64}/)
  await page.getByRole('button', { name: '매거진으로 돌아가기', exact: true }).click(); await page.getByRole('button', { name: '홈으로', exact: true }).click()
  await page.getByRole('button', { name: '발행 관문과 현재 개정 읽기', exact: true }).click()
  await page.getByLabel('제공 중지 사유', { exact: true }).fill('이야기 근거를 다시 확인할 동안 학습자 제공을 중지합니다.'); await page.getByRole('button', { name: '이 발행의 학습자 제공 중지', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('제공 중지 기록'); await expect(publish).toHaveCount(0)
  await page.evaluate(() => { const fixture = (window as unknown as { publicationFixture: { active: boolean; mount: (view: string) => void } }).publicationFixture; fixture.active = false; fixture.mount('theater') })
  await expect(page.locator('.play-story-theater')).toHaveCount(0); await expect(page.getByRole('button', { name: '핍의 간식 나눔 이야기 시작', exact: true })).toHaveCount(0)
  expect(actions).toEqual(['publish', 'publish', 'publish', 'withdraw']); expect(errors).toEqual([]); expect(unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

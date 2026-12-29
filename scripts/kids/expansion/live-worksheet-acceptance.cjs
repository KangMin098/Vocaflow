// scripts/kids/expansion/live-worksheet-acceptance.cjs
// Read-only delivery acceptance. Publication is a separate approved admin action.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { createHash, randomUUID } = require('node:crypto')
const { webRequire } = require('./live-auth.cjs')
const { chromium } = webRequire('@playwright/test')
const dotenv = webRequire('dotenv')
const root = path.resolve(__dirname, '../../..')
const mode = process.argv[2]
const base = process.env.PLAY_ACCEPTANCE_BASE || 'http://localhost:3230'
let stage = 'configuration'

async function main() {
  assert.ok(['--expect-rendered', '--expect-published'].includes(mode), 'Choose an explicit expected publication state')
  const target = new URL(base)
  assert.ok(['http:', 'https:'].includes(target.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname), 'Local development app required')
  const config = dotenv.parse(fs.readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local'))
  const env = dotenv.parse(fs.readFileSync(path.join(root, 'apps/web/.env.local')))
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  assert.equal(new URL(url).hostname.split('.')[0], 'jajenrevcbmrpaliomxv', 'Development project required')
  const client = webRequire('@supabase/supabase-js').createClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const email = config.VFC_STORY_DEV_LEARNER_A_EMAIL
  const password = config.VFC_STORY_DEV_LEARNER_A_PASSWORD
  stage = 'normal-guardian-authentication'
  const auth = await client.auth.signInWithPassword({ email, password })
  assert.ok(!auth.error && auth.data.user)
  const child = await client.from('kids_child_profiles').select('id').eq('guardian_id', auth.data.user.id).limit(1).maybeSingle()
  assert.ok(!child.error && child.data, 'Existing owned test profile required')
  const entries = JSON.parse(fs.readFileSync(path.join(root, 'apps/web/content/play-worksheets/island-one-s1-r2.reviewed.json'), 'utf8')).playWorksheet.units
  assert.equal(entries.length, 30)
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext()
  const anonymous = await browser.newContext()
  let blockedWrites = 0
  try {
    await context.route('**/*', route => {
      const request = route.request(), pathname = new URL(request.url()).pathname
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method()) && pathname !== '/login' && !pathname.startsWith('/auth/v1/token')) {
        blockedWrites++
        return route.fulfill({ status: 204, body: '' })
      }
      return route.continue()
    })
    const page = await context.newPage()
    await page.goto(`${base}/login?next=%2Fprivacy`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await page.getByLabel(/이메일/).fill(email)
    await page.getByLabel(/비밀번호/).first().fill(password)
    await page.getByRole('button', { name: /^로그인/ }).click()
    await page.waitForURL(url => url.pathname === '/privacy', { timeout: 120000 })
    const address = (id, childId) => `${base}/everyen/play/worksheets/${id}?childId=${childId}&download=1`
    stage = 'ownership-boundaries'
    const firstId = `${entries[0].unitId}-${entries[0].artifactRevision}`
    assert.equal((await anonymous.request.get(address(firstId, child.data.id), { maxRedirects: 0 })).status(), 401)
    assert.equal((await context.request.get(address(firstId, randomUUID()), { maxRedirects: 0 })).status(), 403)
    assert.equal((await context.request.get(address(firstId, 'invalid'), { maxRedirects: 0 })).status(), 400)
    stage = 'thirty-source-bound-deliveries'
    for (const entry of entries) {
      const id = `${entry.unitId}-${entry.artifactRevision}`
      const response = await context.request.get(address(id, child.data.id), { maxRedirects: 0, timeout: 120000 })
      assert.equal(response.status(), mode === '--expect-rendered' ? 404 : 200)
      if (mode === '--expect-published') {
        assert.equal(createHash('sha256').update(await response.body()).digest('hex'), entry.htmlSha256)
        assert.match(response.headers()['cache-control'], /private.*no-store/)
        assert.match(response.headers()['content-security-policy'], /script-src 'none'/)
        assert.match(response.headers()['content-disposition'], new RegExp(`attachment; filename="${id}\\.html"`))
      }
    }
    console.log(JSON.stringify({ check: 'worksheet_delivery', expected: mode.slice(9), units: entries.length, boundaries: 3, passed: true, publicationClicked: false, blockedBrowserWrites: blockedWrites }))
  } finally {
    await context.close()
    await anonymous.close()
    await browser.close()
  }
}
main().catch(() => { console.error(`Worksheet acceptance failed at ${stage}; credential-bearing details withheld`); process.exitCode = 1 })

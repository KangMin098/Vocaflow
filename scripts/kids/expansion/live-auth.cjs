// scripts/kids/expansion/live-auth.cjs
'use strict'
const fs = require('node:fs')
const { createRequire } = require('node:module')
const path = require('node:path')
const webRequire = createRequire(path.resolve(__dirname, '../../../apps/web/package.json'))
const config = webRequire('dotenv').parse(fs.readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local'))
/** Real login form only. Never writes credentials, cookies, traces or storage state. */
async function login(page, role, base = 'http://localhost:3230') {
  const target = new URL(base)
  if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || !['http:', 'https:'].includes(target.protocol)) throw new Error('Private development login is restricted to the local app')
  if (!['PRODUCER', 'REVIEWER', 'LEARNER_A', 'LEARNER_B'].includes(role)) throw new Error('Unsupported private test role')
  const prefix = `VFC_STORY_DEV_${role}`
  if (!config[`${prefix}_EMAIL`] || !config[`${prefix}_PASSWORD`]) throw new Error('Private development account configuration missing')
  try {
    await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await page.getByLabel(/이메일/).fill(config[`${prefix}_EMAIL`])
    await page.getByLabel(/비밀번호/).first().fill(config[`${prefix}_PASSWORD`])
    await page.getByRole('button', { name: /^로그인/ }).click()
    await page.waitForURL(url => !url.pathname.startsWith('/login'), { timeout: 60000 })
  } catch { throw new Error(`Normal private login failed for ${role}; credential-bearing Playwright details withheld`) }
}
module.exports = { login, webRequire }

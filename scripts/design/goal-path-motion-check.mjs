// scripts/design/goal-evidence-check.mjs
// Reproducible browser QA for the real goal components with synthetic data.
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const root = process.cwd(),
  req = createRequire(path.join(root, 'apps/web/package.json'))
const { build } = createRequire(req.resolve('vitest/package.json'))('esbuild')
const { chromium } = req('@playwright/test')
const out=process.env.OUT||path.join(root,'tmp/goal-path-motion-20261128')
fs.mkdirSync(out, { recursive: true })
const cssFile = path.join(root, 'tmp/goal-journey-app.css')
execFileSync(process.execPath, ['src/test/compile-app-css.mjs', cssFile], {
  cwd: path.join(root, 'apps/web'),
  stdio: 'pipe',
})
const bundle = await build({
  entryPoints: [process.env.ENTRY||'scripts/design/fixtures/goal-path-motion-page.tsx'],
  bundle: true,
  write: false,
  outdir: 'tmp/goal-path-motion-bundle',
  platform: 'browser',
  format: 'iife',
  jsx: 'automatic',
  tsconfig: 'apps/web/tsconfig.json',
  nodePaths: [path.join(root, 'apps/web/node_modules')],
  define: { 'process.env.NODE_ENV': '"development"' },
  plugins: [
    {
      name: 'no-server',
      setup(b) {
        b.onResolve({filter:/^(server-only|@\/lib\/csat\/map\/v4\/compose)$/},a=>({path:a.path,namespace:'legacy'}))
        b.onLoad({filter:/.*/,namespace:'legacy'},a=>({loader:'js',contents:a.path==='server-only'?'': 'export function composeV4(){return globalThis.legacyView} export function confirmLinksOf(){return {}} export function savedTransferOf(){return {}}'}))
        b.onResolve({filter:/\/use-story-auth-guard$/},a=>({path:a.path,namespace:'fixture'}))
        b.onResolve({ filter: /^next\/(link|navigation)$/ }, (a) => ({ path: a.path, namespace: 'fixture' }))
        b.onResolve({ filter: /^@\/lib\/analytics\/client$/ }, (a) => ({
          path: a.path,
          namespace: 'fixture',
        }))
        b.onResolve({ filter: /^@\/lib\/learner\/dcp-actions$/ }, (a) => ({
          path: a.path,
          namespace: 'fixture',
        }))
        b.onLoad({ filter: /.*/, namespace: 'fixture' }, (a) => ({
          loader: 'jsx',
          resolveDir: path.join(root, 'apps/web'),
          contents:
            a.path.endsWith('use-story-auth-guard') ? 'export function useStoryAuthGuard(){return {status:"same",guard:{status:"same",subscribe(){return ()=>{}},token(){return 1},isCurrent(){return true}}}}' : a.path === 'next/link'
              ? 'import React from "react"; export default function Link(p){return <a {...p}/>}'
              : a.path === 'next/navigation'
                ? 'export function useRouter(){return {push(href){location.assign(href)},replace(href){location.replace(href)},refresh(){}}} export function useSearchParams(){return new URLSearchParams(location.search)} export function usePathname(){return location.pathname}'
                : a.path.endsWith('dcp-actions')
                  ? 'export function gradeDcpItem(){throw Error("Unexpected default grading")} export function recordDcpErrorCause(){throw Error("Unexpected shared recording")}'
                  : 'export function track(){}',
        }))
      },
    },
  ],
})
const js = bundle.outputFiles.find((f) => f.path.endsWith('.js')).text
const fontRoot = path.join(root, 'apps/web/node_modules/@fontsource/ibm-plex-sans-kr')
const fonts = [400, 500, 600]
  .map((w) => fs.readFileSync(path.join(fontRoot, `${w}.css`), 'utf8').replaceAll('./files/', '/fonts/'))
  .join('\n')
const css =
  fs.readFileSync(cssFile, 'utf8') +
  (bundle.outputFiles.find((f) => f.path.endsWith('.css'))?.text || '') +
  fonts +
  ':root{--font-admin-sans:"IBM Plex Sans KR";--font-body-ko:"IBM Plex Sans KR";--font-display-ko:"IBM Plex Sans KR";--font-body-en:"IBM Plex Sans KR";--font-display-en:"IBM Plex Sans KR"} body{font-family:"IBM Plex Sans KR",sans-serif}'
const server = http.createServer((request, response) => {
  if (process.env.REF && request.url === '/ref') { response.setHeader('Content-Type','text/html; charset=utf-8'); response.end(fs.readFileSync(process.env.REF)); return }
  if (/^\/fonts\/[\w.-]+\.woff2?$/.test(request.url)) {
    response.setHeader('Content-Type', 'font/woff2')
    response.end(fs.readFileSync(path.join(fontRoot, 'files', path.basename(request.url))))
    return
  }
  response.setHeader(
    'Content-Type',
    request.url === '/app.js'
      ? 'application/javascript'
      : request.url === '/app.css'
        ? 'text/css'
        : 'text/html; charset=utf-8'
  )
  response.end(
    request.url === '/app.js'
      ? js
      : request.url === '/app.css'
        ? css
        : '<!doctype html><html lang="ko" data-skin="tines"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>학습지도 합성 검수</title><link rel="stylesheet" href="/app.css"><body><div id="root"></div><script src="/app.js"></script></body></html>'
  )
})
await new Promise((resolve) => server.listen(Number(process.env.PORT||3210), '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
if(process.env.SERVE){console.log('serving '+origin)}else{const {run}=await import(process.env.CASES||'./goal-path-motion-cases.mjs');await run({origin,out,chromium,server,assert});}

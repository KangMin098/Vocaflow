// output/claude-team/input-mode-tabs-state/capture/build.mjs — bundles entry.tsx with esbuild (no repo config change)
import { createRequire } from 'node:module'
const require = createRequire('D:/workspace/Vocaflow-main-serving/node_modules/.pnpm/esbuild@0.21.5/node_modules/esbuild/package.json')
const esbuild = require('esbuild')
const W = 'D:/workspace/vocaflow-input-mode-tabs/apps/web'
await esbuild.build({
  entryPoints: ['D:/workspace/vocaflow-input-mode-tabs/output/claude-team/input-mode-tabs-state/capture/entry.tsx'],
  bundle: true, format: 'iife', jsx: 'automatic', outfile: 'D:/workspace/vocaflow-input-mode-tabs/output/claude-team/input-mode-tabs-state/capture/bundle.js',
  alias: { '@': W + '/src' }, nodePaths: [W + '/node_modules'], define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning',
})
console.log('built')

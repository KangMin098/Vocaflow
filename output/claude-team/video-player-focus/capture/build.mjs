// output/claude-team/video-player-focus/capture/build.mjs — bundles entry.tsx (real ComponentVideo) with esbuild; next/* and analytics are stubbed
import { createRequire } from 'node:module'
const require = createRequire('D:/workspace/Vocaflow-main-serving/node_modules/.pnpm/esbuild@0.21.5/node_modules/esbuild/package.json')
const esbuild = require('esbuild')
const W = 'D:/workspace/vocaflow-video-focus/apps/web'
const C = 'D:/workspace/vocaflow-video-focus/output/claude-team/video-player-focus/capture'
await esbuild.build({
  entryPoints: [C + '/entry.tsx'], bundle: true, format: 'iife', jsx: 'automatic', outfile: C + '/bundle.js',
  alias: { 'next/image': C + '/stubs/next-image.tsx', 'next/navigation': C + '/stubs/next-navigation.ts', '@/lib/analytics/client': C + '/stubs/analytics.ts', '@': W + '/src' },
  nodePaths: [W + '/node_modules'], define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning',
})
console.log('built')

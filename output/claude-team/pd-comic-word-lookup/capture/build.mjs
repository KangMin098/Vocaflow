// output/claude-team/pd-comic-word-lookup/capture/build.mjs — bundles entry.tsx (real PdModernReader) with esbuild; supabase client and next/link stubbed
import { createRequire } from 'node:module'
const require = createRequire('D:/workspace/Vocaflow-main-serving/node_modules/.pnpm/esbuild@0.21.5/node_modules/esbuild/package.json')
const esbuild = require('esbuild')
const W = 'D:/workspace/vocaflow-pd-word-lookup/apps/web'
const C = 'D:/workspace/vocaflow-pd-word-lookup/output/claude-team/pd-comic-word-lookup/capture'
await esbuild.build({
  entryPoints: [C + '/entry.tsx'], bundle: true, format: 'iife', jsx: 'automatic', outfile: C + '/bundle.js',
  alias: { '@/lib/supabase/client': C + '/stubs/supabase-client.ts', 'next/link': C + '/stubs/next-link.tsx', '@': W + '/src' },
  nodePaths: [W + '/node_modules'], define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning',
})
console.log('built')

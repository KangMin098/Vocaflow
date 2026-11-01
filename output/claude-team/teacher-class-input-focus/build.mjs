import { build } from 'file:///D:/workspace/vocaflow-teacher-worksheet-pages/node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild/lib/main.js'
const web = 'D:/workspace/vocaflow-teacher-worksheet-pages/apps/web'
const here = process.cwd().split(String.fromCharCode(92)).join('/')
await build({
  entryPoints: [here + '/entry.tsx'], bundle: true, outfile: here + '/dist/app.js', jsx: 'automatic', format: 'esm',
  nodePaths: [web + '/node_modules'], define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, logLevel: 'warning',
  plugins: [{ name: 'doubles', setup(b) {
    b.onResolve({ filter: /^@\/lib\/teacher\/class-actions$/ }, () => ({ path: here + '/stubs/class-actions.ts' }))
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: here + '/stubs/navigation.ts' }))
    b.onResolve({ filter: /^@\// }, (a) => b.resolve('./' + a.path.slice(2), { resolveDir: web + '/src', kind: a.kind }))
  } }],
})
console.log('bundle ok')

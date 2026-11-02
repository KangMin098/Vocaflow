const postcss = require(require.resolve('postcss', { paths: [process.cwd()] }))
const tw = require(require.resolve('tailwindcss', { paths: [process.cwd()] }))
const fs = require('fs'), path = require('path')
const pkgDir = path.resolve('../../packages/design-tokens')
const exp = require(path.join(pkgDir, 'package.json')).exports || {}
let src = fs.readFileSync('src/app/globals.css', 'utf8')
src = src.replace(/@import\s+'@vocaflow\/design-tokens\/([^']+)';/g, (_m, sub) => {
  const target = exp['./' + sub] || ('./src/' + sub)
  return fs.readFileSync(path.join(pkgDir, typeof target === 'string' ? target : target.default), 'utf8')
})
postcss([tw({ config: 'tailwind.config.ts' })]).process(src, { from: 'src/app/globals.css' })
  .then((r) => { fs.writeFileSync(process.argv[2], r.css); console.log('bytes', r.css.length) })
  .catch((e) => { console.error(e); process.exit(1) })

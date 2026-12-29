// node scripts/play-world/pilot-2d/build.cjs <나올 폴더>  — 한 쪽짜리 화면으로 묶는다
const path = require('path'), fs = require('fs'), web = path.resolve(__dirname, '../../../apps/web')
const { build } = require(require.resolve('esbuild', { paths: [web, path.resolve(web, '../..'), process.cwd()] }))
const out = path.resolve(process.argv[2] || 'out'); fs.mkdirSync(out, { recursive: true })
build({ entryPoints: [path.join(__dirname, 'film.js')], bundle: true, format: 'iife', nodePaths: [path.join(web, 'node_modules')], outfile: path.join(out, 'film.js'), logLevel: 'error' }).then(() => fs.writeFileSync(path.join(out, 'film.html'), '<meta charset=utf8><body style="margin:0;background:#000"><script src="film.js"></script>'))

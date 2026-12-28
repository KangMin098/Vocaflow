// art-src/game/quality-r41/check-production.cjs
// Transpile the standalone top-level-await checker without changing repository module mode.
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '../../..');
const req = createRequire(path.join(root, 'apps/web/package.json')), ts = req('typescript');
const source = path.join(root, 'apps/web/tests/e2e/play-quality-r41-production.check.ts');
const temporary = source + '.mjs';
try {
  fs.writeFileSync(temporary, ts.transpileModule(fs.readFileSync(source, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext } }).outputText);
  cp.execFileSync(process.execPath, [temporary], { cwd: root, stdio: 'inherit' });
} finally {
  if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
}

// scripts/play-world-c/browser-boundary.test.mjs
import { build } from 'esbuild'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = 'apps/web/src/components/kids/papercut/motion/story-theatre/'
const ledger = JSON.parse(readFileSync(root + 'server/intake.json'))
for (const entry of ['playback.ts', 'ShadowTheatre.tsx', 'BookEnding.tsx', 'SelectedStory.tsx'])
  test('browser production graph: ' + entry, async () => {
    const result = await build({
      entryPoints: [root + entry],
      format: 'esm',
      platform: 'browser',
      bundle: true,
      write: false,
      metafile: true,
      minify: true,
      tsconfig: 'apps/web/tsconfig.json',
      external: ['/kids/*'],
      outdir: 'out',
      define: { 'process.env.NODE_ENV': '"production"' },
    })
    const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text
    assert.doesNotMatch(
      js,
      /questionPages|intakeSha|art-src\/game|clipSha256|artSha256|approvedFiles|adminCommit|verifiedGetSha256|publicRights|dev-editions|\.mp4/
    )
    for (const input of Object.keys(result.metafile.inputs))
      assert.doesNotMatch(
        input,
        /story-theatre\/server|watch-stories\.json|intake\.json|scripts\/play-world-c/
      )
    for (const e of JSON.parse(readFileSync(root + 'server/editions.json'))) {
      for (const value of [e.bookId, e.bundleId, e.elementsSha256, e.assembly?.text].filter(
        Boolean
      ))
        assert(!js.includes(value))
    }
    for (const s of ledger.stories) {
      for (const value of [
        s.bookId,
        s.bundleId,
        s.file,
        s.sha256,
        s.elementsSha256,
        s.storyId,
        s.sentences[0].clipSha256,
      ])
        assert(!js.includes(value), s.storyId)
    }
  })

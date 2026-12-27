// scripts/play-world-b/blend/recording.mjs
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { pins } from './intake.mjs'
import { snapshot, media } from './audit.mjs'

// Local decoding probe only. Does not supply a lesson, alter release.ts or create a live trace.
export async function checkRecording(browser) {
  const file = {
    src: '/kids/media/letter-island/words/ring.wav',
    sha256: 'eff9d26ec262cce01cdfb9ca70f26298f0563d324b9d10a1fbc1faa578807234',
  }
  const bytes = snapshot('../Vocaflow-play-integration', pins.app).read(media(file.src))
  assert.ok(
    bytes && bytes.equals(snapshot('../Vocaflow-play-world', pins.factory).read(media(file.src)))
  )
  assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256)
  const bundle = await build({
    entryPoints: ['apps/web/src/components/kids/papercut/motion/blend-b/listen.ts'],
    write: false,
    bundle: true,
    globalName: 'probe',
    format: 'iife',
  })
  const page = await browser.newPage()
  await page.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/')
      return route.fulfill({ contentType: 'text/html', body: '<button>Listen</button>' })
    if (path === file.src) return route.fulfill({ contentType: 'audio/wav', body: bytes })
    return route.abort()
  })
  await page.goto('http://localhost/')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  await page.locator('button').click()
  for (const mode of ['ended', 'interrupted', 'failed', 'ended']) {
    const result = await page.evaluate(
      async ({ file, mode }) => {
        const controller = new AbortController()
        const events = []
        if (mode === 'failed') file.sha256 = '0'.repeat(64)
        const timer = mode === 'interrupted' ? setTimeout(() => controller.abort(), 150) : undefined
        const ok = await window.probe.listen(file, controller.signal, (e) => events.push(e))
        clearTimeout(timer)
        return { ok, events }
      },
      { file, mode }
    )
    console.log('ring WAV', mode, result)
    assert.equal(result.ok, mode === 'ended')
    assert.equal(result.events.length, 1)
    const [event] = result.events
    assert.equal(event.outcome, mode)
    assert.equal(event.end > event.start, mode !== 'failed')
  }
  await page.close()
}

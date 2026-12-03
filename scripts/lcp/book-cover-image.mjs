// scripts/lcp/book-cover-image.mjs
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

// Reuse the installed Chromium encoder; no extra native image dependency or API.
const require = createRequire(import.meta.url)
const web = fileURLToPath(new URL('../../apps/web', import.meta.url))
const { chromium } = require(require.resolve('@playwright/test', { paths: [web] }))

export async function encodeCover(original) {
  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage()
    const encoded = await page.evaluate(async base64 => {
      const bytes = Uint8Array.from(atob(base64), ch => ch.charCodeAt(0))
      const image = await createImageBitmap(new Blob([bytes]))
      const { width, height } = image
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d').drawImage(image, 0, 0)
      const data = canvas.toDataURL('image/webp', .88)
      if (!data.startsWith('data:image/webp;base64,')) throw new Error('WebP encoder unavailable')
      return { width, height, base64: data.split(',')[1] }
    }, original.toString('base64'))
    return { width: encoded.width, height: encoded.height, bytes: Buffer.from(encoded.base64, 'base64') }
  } finally {
    await browser.close()
  }
}

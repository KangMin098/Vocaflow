// scripts/lcp/lib/pdf-pages.mjs
// PDF → 쪽별 { text, image } — 그림은 쪽에서 가장 큰 이미지 하나를 PNG 로(sharp). pdfjs-dist 는 apps/web 의존성.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const req = createRequire(path.resolve('apps/web/package.json'))

export async function pdfPages(file) {
  const { getDocument, OPS, ImageKind } = await import(pathToFileURL(req.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href)
  const sharp = req('sharp')
  const doc = await getDocument({ data: new Uint8Array(readFileSync(file)), verbosity: 0 }).promise
  const out = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const text = (await page.getTextContent()).items.map((x) => x.str).join(' ')
    const ops = await page.getOperatorList()
    let best = null
    for (let k = 0; k < ops.fnArray.length; k++) {
      if (ops.fnArray[k] !== OPS.paintImageXObject) continue
      const name = ops.argsArray[k][0]
      const o = await new Promise((r) => (name.startsWith("g_") ? page.commonObjs : page.objs).get(name, r))
      if (!o?.data || !o.width) continue
      if (!best || o.width * o.height > best.width * best.height) best = o
    }
    let image
    if (best && best.width * best.height >= 200 * 200) {
      const channels = best.kind === ImageKind.RGBA_32BPP ? 4 : best.kind === ImageKind.RGB_24BPP ? 3 : 0
      if (channels) {
        image = new Uint8Array(await sharp(Buffer.from(best.data.buffer, best.data.byteOffset, best.data.byteLength), { raw: { width: best.width, height: best.height, channels } }).png().toBuffer())
      }
    }
    out.push({ text, ...(image ? { image } : {}) })
    page.cleanup()
  }
  await doc.cleanup?.()
  return out
}

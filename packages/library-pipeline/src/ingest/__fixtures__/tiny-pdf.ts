// packages/library-pipeline/src/ingest/__fixtures__/tiny-pdf.ts
// 시험용 아주 작은 PDF 합성기 — 실제 그림책 PDF(수 MB)를 커밋하지 않고 pdfjs 텍스트·렌더 경로를 본다.
// 쪽마다 크기(MediaBox)·색 사각형·글(Helvetica)을 따로 줄 수 있다. 크기를 쪽마다 다르게 하면 렌더된 그림의
// 가로세로로 「어느 쪽의 그림인지」를 확인할 수 있다.

export interface TinyPdfPage {
  width: number
  height: number
  /** 글 줄(빈 배열이면 글 없는 쪽) */
  lines?: string[]
  /** 채운 사각형 색 [r,g,b] 0..1 — 그림 대신 */
  fill?: [number, number, number]
}

const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`)

export function tinyPdf(pages: readonly TinyPdfPage[]): Uint8Array {
  const objs: string[] = []
  // 1 catalog · 2 pages · 3 font · 4.. 쪽(page, content) 쌍
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')
  objs.push('<< /Type /Catalog /Pages 2 0 R >>')
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`)
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  pages.forEach((p, i) => {
    const ops: string[] = []
    if (p.fill) ops.push(`${p.fill.join(' ')} rg 0 0 ${p.width} ${p.height} re f`)
    if (p.lines?.length) {
      ops.push('0 0 0 rg BT /F1 10 Tf 12 TL 8 ' + (p.height - 16) + ' Td')
      p.lines.forEach((l, j) => ops.push(`${j ? 'T* ' : ''}(${esc(l)}) Tj`))
      ops.push('ET')
    }
    const stream = ops.join('\n')
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.width} ${p.height}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
    )
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
  })
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objs.forEach((o, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
  for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new TextEncoder().encode(out)
}

/** WebP 바이트 → 가로세로(VP8 · VP8L · VP8X). 형식이 아니면 null. */
export function webpSize(b: Uint8Array): { width: number; height: number } | null {
  const tag = (o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n))
  if (tag(0, 4) !== 'RIFF' || tag(8, 4) !== 'WEBP') return null
  const chunk = tag(12, 4)
  if (chunk === 'VP8 ') return { width: (b[26]! | (b[27]! << 8)) & 0x3fff, height: (b[28]! | (b[29]! << 8)) & 0x3fff }
  if (chunk === 'VP8L') {
    const bits = b[21]! | (b[22]! << 8) | (b[23]! << 16) | (b[24]! << 24)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  if (chunk === 'VP8X') {
    return { width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)), height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)) }
  }
  return null
}

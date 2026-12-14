// packages/library-pipeline/src/ingest/archive-images.ts
// 그림책 삽화·표지를 자체 저장소로 옮긴다 — 화면이 원천 저장소(StoryWeaver 등)를 직접 부르지 않게 한다.
// 키는 내용 주소(SHA-256)라 같은 바이트는 다시 올려도 같은 자리다(재실행 안전).
// 한 장이라도 실패하면 throw — 외부 주소와 자체 주소가 섞인 책을 은행에 넣지 않는다.

import { createHash } from 'node:crypto'
import type { BookIllustration, RawBook } from '../types'

/** 저장소 업로드 — 호출자가 Supabase storage 등을 주입한다. 반환값은 공개 URL. */
export type ImageUploader = (key: string, bytes: Uint8Array, contentType: string) => Promise<string>

export interface ArchivedBookImages {
  illustrations: BookIllustration[]
  cover_image_url?: string
  cover_sha256?: string
}

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }

export function imageKind(bytes: Uint8Array): { type: string; ext: string } | null {
  const b = bytes
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' }
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { type: 'image/png', ext: 'png' }
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { type: 'image/webp', ext: 'webp' }
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { type: 'image/gif', ext: 'gif' }
  return null
}

export async function archiveBookImages(
  raw: Pick<RawBook, 'source' | 'source_id' | 'illustrations' | 'cover_image_url' | 'image_bytes'>,
  deps: { upload: ImageUploader; fetchBytes?: (url: string) => Promise<Uint8Array>; maxBytes?: number; shrink?: (bytes: Uint8Array, maxBytes: number) => Promise<Uint8Array> },
): Promise<ArchivedBookImages> {
  const maxBytes = deps.maxBytes ?? 5_000_000
  // 원천이 바이트를 함께 준 그림(GDL EPUB 안 삽화 — 공개 주소 없음)은 내려받지 않고 그 바이트를 올린다.
  const supplied = raw.image_bytes
  const download =
    deps.fetchBytes ??
    (async (url: string) => {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return new Uint8Array(await res.arrayBuffer())
    })
  const get = async (url: string) => supplied?.get(url) ?? download(url)
  const folder = `${raw.source}/${raw.source_id.replace(/[^a-zA-Z0-9_-]/g, '_')}`
  const store = async (url: string) => {
    // data: URL(바이트를 실은 삽화)은 오류 문구에 통째로 넣지 않는다
    const label = url.startsWith('data:') ? `${url.slice(0, url.indexOf(',') + 1)}…(${url.length}자)` : url
    let bytes: Uint8Array
    try {
      bytes = await get(url)
      // StoryWeaver 크롭은 size1~size7 단계가 있다 — 움직이는 GIF 큰 판이 한도를 넘으면 한 단계씩 작은 판을 쓴다.
      for (let size = Number(url.match(/\/size(\d)\//)?.[1] ?? 0) - 1; bytes.byteLength > maxBytes && size >= 1; size--) {
        bytes = await get(url.replace(/\/size\d\//, `/size${size}/`))
      }
      // 작은 판이 없는 원천(Book Dash 원본 표지 10MB 등)은 주입된 축소기로 줄인다 — 없으면 아래에서 크기 오류.
      if (bytes.byteLength > maxBytes && deps.shrink) bytes = await deps.shrink(bytes, maxBytes)
    } catch (e) {
      throw new Error(`삽화 보관 실패(내려받기): ${label} — ${e instanceof Error ? e.message : String(e)}`)
    }
    if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) throw new Error(`삽화 보관 실패(크기 ${bytes.byteLength}B): ${label}`)
    const kind = imageKind(bytes)
    if (!kind || !TYPES[kind.type]) throw new Error(`삽화 보관 실패(이미지 형식 아님): ${label}`)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const stored = await deps.upload(`${folder}/${sha256}.${kind.ext}`, bytes, kind.type)
    return { url: stored, sha256 }
  }
  const illustrations: BookIllustration[] = []
  for (const item of raw.illustrations ?? []) {
    const original = item.source_url ?? item.url
    const saved = await store(original)
    // 바이트를 그대로 실은 data: URL(Book Dash PDF 렌더)은 원천 주소가 아니다 — DB 에 수십 KB 문자열을 남기지 않는다.
    const { source_url: _prev, ...rest } = item
    illustrations.push({ ...rest, url: saved.url, sha256: saved.sha256, ...(original.startsWith('data:') ? {} : { source_url: original }) })
  }
  if (!raw.cover_image_url) return { illustrations }
  const cover = await store(raw.cover_image_url)
  return { illustrations, cover_image_url: cover.url, cover_sha256: cover.sha256 }
}

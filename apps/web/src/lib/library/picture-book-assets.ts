// apps/web/src/lib/library/picture-book-assets.ts
// 그림책 자산(삽화·표지·낭독) 저장 — /api/lcp/process 와 dev-process 가 같은 규칙을 쓴다.
// StoryWeaver: 삽화·표지는 자체 저장소(book-reader-assets)에 SHA-256 내용 주소로 보관하고,
// Readalong 낭독(CC BY-NC-ND)은 저장하지 않는다(2026-12-08 StoryWeaver 설계 §5).
// 2026-12-13: Let's Read·African Storybook(원천 주소) · GDL(EPUB 안 바이트) · Book Dash(PDF 쪽 렌더 data: URL)도
// 쪽 그림을 내므로 같은 규칙으로 보관한다 — GDL·Book Dash 는 보관하지 않으면 화면이 열 수 없는 값이 DB 에 남는다.
import type { SupabaseClient } from '@supabase/supabase-js'
import { archiveBookImages, type ImageUploader, type RawBook } from '@vocaflow/library-pipeline'

export const PICTURE_BOOK_BUCKET = 'book-reader-assets'
/** 원천 저장소를 화면이 직접 부르지 않도록 보관이 필수인 소스. */
export const ARCHIVED_IMAGE_SOURCES: ReadonlySet<string> = new Set(['storyweaver', 'lets_read', 'african_storybook', 'gdl', 'book_dash'])
/** 원천 라이선스가 수집을 허용하지 않는 낭독. */
const NO_AUDIO_SOURCES: ReadonlySet<string> = new Set(['storyweaver'])

export function storageUploader(client: SupabaseClient, bucket = PICTURE_BOOK_BUCKET): ImageUploader {
  return async (key, bytes, contentType) => {
    const { error } = await client.storage.from(bucket).upload(key, bytes, { contentType, upsert: true, cacheControl: '31536000' })
    if (error) throw new Error(`삽화 업로드 실패(${key}): ${error.message}`)
    return client.storage.from(bucket).getPublicUrl(key).data.publicUrl
  }
}

/** 한도를 넘는 그림을 WebP 로 줄인다(긴 변 2400→1200px, 움직이는 그림은 움직임 유지). 끝까지 크면 마지막 결과를 돌려 호출자가 크기 오류를 낸다. */
export async function shrinkImage(bytes: Uint8Array, maxBytes: number): Promise<Uint8Array> {
  const sharp = (await import('sharp')).default
  let out = bytes
  for (const edge of [2400, 1800, 1200]) {
    out = new Uint8Array(await sharp(bytes, { animated: true }).resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer())
    if (out.byteLength <= maxBytes) break
  }
  return out
}

/** 저장할 자산 열. 보관 실패는 throw — 호출자가 책을 failed 로 멈춘다. */
export async function pictureBookAssetColumns(
  raw: Pick<RawBook, 'source' | 'source_id' | 'illustrations' | 'cover_image_url' | 'audio_url' | 'image_bytes'>,
  upload: ImageUploader,
  fetchBytes?: (url: string) => Promise<Uint8Array>,
): Promise<Record<string, unknown>> {
  const assets: Record<string, unknown> = {}
  if (ARCHIVED_IMAGE_SOURCES.has(raw.source)) {
    const archived = await archiveBookImages(raw, { upload, shrink: shrinkImage, ...(fetchBytes ? { fetchBytes } : {}) })
    if (archived.illustrations.length > 0) assets.illustrations = archived.illustrations
    if (archived.cover_image_url) assets.cover_image_url = archived.cover_image_url
  } else {
    if (raw.illustrations && raw.illustrations.length > 0) assets.illustrations = raw.illustrations
    if (raw.cover_image_url) assets.cover_image_url = raw.cover_image_url
  }
  if (NO_AUDIO_SOURCES.has(raw.source)) assets.audio_url = null
  else if (raw.audio_url) assets.audio_url = raw.audio_url
  return assets
}

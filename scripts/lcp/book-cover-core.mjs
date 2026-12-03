// scripts/lcp/book-cover-core.mjs
import { createHash } from 'node:crypto'

export const COVER_POLICY = 'reader-first-20261203'
export const REVIEW_CRITERIA = ['story_accuracy', 'contemporary_design', 'thumbnail_appeal', 'distinct_identity', 'title_accuracy']
export const hash = value => createHash('sha256').update(value).digest('hex')
export const normalizeTitle = title => title.replace(/[‘’]/g, "'").trim()

export function coverEvidence(book) {
  return hash(JSON.stringify([book.id, book.title, book.author ?? null, book.source, book.source_id,
    book.category_tags ?? [], book.is_picture_book ?? false, book.curation_metadata?.genre_norm ?? null,
    book.curation_metadata?.synopsis_ko ?? null, book.curation_metadata?.themes ?? []]))
}

export function coverRequest(book) {
  const meta = book.curation_metadata ?? {}
  return {
    id: book.id, title: book.title, author: book.author, status: book.status,
    source: book.source, source_id: book.source_id, is_picture_book: !!book.is_picture_book,
    tags: book.category_tags ?? [], genre: meta.genre_norm ?? null,
    synopsis: meta.synopsis_ko ?? null, themes: meta.themes ?? [], age_band: meta.age_band ?? null,
    evidence_sha256: coverEvidence(book), policy: COVER_POLICY,
    brief: '독자가 선택하고 읽고 싶어지는 현대적인 OTT 키아트 수준의 책 표지. 작품의 장르·유형·내용·연령에 맞는 한 가지 강한 호기심을 표현한다. 고전이라는 이유로 옛 제본·세피아·고전 회화·장식 테두리를 반복하지 않는다. 사진·그래픽·콜라주·3D·일러스트 등에서 책에 맞는 매체를 고르고 서가의 다른 책과 구도·색감·타이포까지 구별한다. 시대 배경과 내용은 왜곡하지 않는다. 작은 썸네일에서 제목과 주제가 읽혀야 한다. 기존 판본·영화 포스터·배우의 얼굴·브랜드를 복제하지 않는다.',
    generation: '현재 에이전트의 내장 image_gen으로 권당 1회 생성. 전면만 2:3 세로, 제목·저자 정확히, 로고·평점·광고 문구 없음. 그림책도 연령에 맞는 별도 표지로 만들고 내부 삽화는 바꾸지 않는다. 생성 전 개별 장면·매체·색·구도·타이포를 설계하고 같은 서가의 표지와 대조한다. 근거 부족이면 원문/소스 정보를 확인하며 제목만으로 내용을 지어내지 않는다.',
  }
}

export function reviewCover(request, review) {
  if (review.policy !== COVER_POLICY || review.id !== request.id || review.evidence_sha256 !== request.evidence_sha256) {
    throw new Error('표지 검수의 정책·도서·내용 근거가 현재 요청과 다릅니다.')
  }
  for (const key of ['prompt', 'medium', 'palette', 'composition', 'hook', 'review_note', 'image_sha256']) {
    if (typeof review[key] !== 'string' || review[key].trim().length < 6) throw new Error(`검수 필드 누락: ${key}`)
  }
  if (!/^[a-f0-9]{64}$/.test(review.image_sha256)) throw new Error('이미지 SHA-256이 필요합니다.')
  for (const criterion of REVIEW_CRITERIA) {
    if (review.checks?.[criterion] !== true) throw new Error(`시각 검수 미완료: ${criterion}`)
  }
  if (review.generator !== 'built-in image_gen') throw new Error('이번 표지는 내장 image_gen 결과여야 합니다.')
  return review
}

export function coverProgress(requests, assets) {
  const done = requests.filter(request => assets.some(asset => asset.id === request.id &&
    normalizeTitle(asset.title) === normalizeTitle(request.title) && asset.evidence_sha256 === request.evidence_sha256 && asset.policy === COVER_POLICY))
  const ids = new Set(done.map(row => row.id))
  return { total: requests.length, completed: done.length, pending: requests.filter(row => !ids.has(row.id)),
    media: assets.reduce((acc, asset) => ({ ...acc, [asset.medium]: (acc[asset.medium] ?? 0) + 1 }), {}) }
}

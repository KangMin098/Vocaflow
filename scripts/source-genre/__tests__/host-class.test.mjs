// scripts/source-genre/__tests__/host-class.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { classifyHost, isWholeFileUrl } from '../_host-class.mjs'
import { bookKey, LIMITS, longestRun, originRow, textProblem, planBookOrigins, urlBlock } from '../_seed.mjs'

test('책 종류 가드 — 대학 digilib 에 올린 교양서 전권 PDF 는 증거 종류와 무관하게 무단 사본', () => {
  const url = 'http://digilib.uinsa.ac.id/12345/1/Thinking%20Fast%20and%20Slow.pdf'
  // 가드 전에는 기관 서버(.ac.id 꼴)로 author_or_institution 이었다
  assert.equal(classifyHost(url, '').host_class, 'author_or_institution')
  const c = classifyHost(url, '', 'trade_nonfiction')
  assert.equal(c.host_class, 'unofficial_copy')
  assert.equal(c.rule, 'book_file_off_publisher:trade_nonfiction')
  assert.equal(classifyHost(url, 'publisher_excerpt', 'university_textbook').host_class, 'unofficial_copy')
})

test('학술 단행본 — 대학 저장소 사본은 확인 필요 · 캐시(citeseerx) · 그 밖 호스트는 막음', () => {
  const repo = classifyHost('http://digilib.uinsa.ac.id/12345/1/book.pdf', '', 'academic_monograph')
  assert.equal(repo.host_class, 'author_or_institution')
  assert.equal(repo.needs_review, true)
  assert.equal(repo.rule, 'book_file_repo_review:academic_monograph')
  assert.equal(classifyHost('https://kar.kent.ac.uk/1234/1/chapter.pdf', '', 'academic_monograph').needs_review, true)
  assert.equal(classifyHost('https://dspace.example.edu.in/bitstream/123/1/book.pdf', '', 'academic_monograph').needs_review, true)
  assert.equal(classifyHost('https://citeseerx.ist.psu.edu/document?repid=rep1&type=pdf&doi=1.pdf', '', 'academic_monograph').host_class, 'unofficial_copy')
  assert.equal(classifyHost('https://jetty.klnpa.org/files/book.pdf', '', 'academic_monograph').host_class, 'unofficial_copy')
  // 교양서 · 대학 교재는 대학 저장소라도 막음
  assert.equal(classifyHost('https://kar.kent.ac.uk/1234/1/book.pdf', '', 'trade_nonfiction').host_class, 'unofficial_copy')
})

test('책 종류 가드 — 확장자 없는 저장소 내려받기 경로 · epub', () => {
  assert.equal(classifyHost('https://repository.example.edu/bitstream/handle/123/456/book?sequence=1', '', 'trade_nonfiction').host_class, 'unofficial_copy')
  assert.equal(classifyHost('https://eprints.example.ac.uk/download/789', '', 'university_textbook').host_class, 'unofficial_copy')
  assert.equal(classifyHost('https://lib.example.edu/files/book.epub', '', 'university_textbook').host_class, 'unofficial_copy')
  assert.equal(isWholeFileUrl('https://example.edu/about/press'), false)
})

test('책 종류 가드 — 출판사 · 공인 OA 플랫폼(OAPEN · DOAB)은 허용 · 책 아닌 종류는 그대로', () => {
  assert.equal(classifyHost('https://library.oapen.org/bitstream/handle/20.500.12657/1/book.pdf', '', 'academic_monograph').host_class, 'official_preview')
  assert.equal(classifyHost('https://directory.doabooks.org/handle/20.500.12854/1', '', 'academic_monograph').host_class, 'official_preview')
  assert.equal(classifyHost('https://link.springer.com/content/pdf/10.1007/978-3-030-1.pdf', '', 'academic_monograph').host_class, 'official_preview')
  // 기관 보고서 · 저널은 책 가드 밖(기관이 스스로 낸 PDF)
  assert.equal(classifyHost('https://www.worldbank.org/content/dam/report.pdf', '', 'agency_report').host_class, 'author_or_institution')
  // 책이라도 전권 파일이 아닌 저자 · 기관 페이지는 그대로
  assert.equal(classifyHost('https://www.example.edu/~author/book.html', '', 'trade_nonfiction').host_class, 'author_or_institution')
})

test('책 모음 호스트 · DSpace 7 내려받기 · 개인 교수 페이지', () => {
  assert.equal(classifyHost('https://ndl.ethernet.edu.et/handle/123456789/1', '', 'academic_monograph').rule, 'book_dump_host:academic_monograph')
  assert.equal(classifyHost('https://ndl.ethernet.edu.et/bitstream/123/1/x.pdf', '', 'trade_nonfiction').host_class, 'unofficial_copy')
  assert.equal(classifyHost('https://ndl.ethernet.edu.et/bitstream/123/1/x.pdf', '', 'agency_report').host_class, 'author_or_institution')
  assert.equal(isWholeFileUrl('https://repo.example.org/bitstreams/0a1b-2c3d/download'), true)
  assert.equal(classifyHost('https://repo.example.org/bitstreams/0a1b-2c3d/download', '', 'university_textbook').host_class, 'unofficial_copy')
  const metu = 'https://users.metu.edu.tr/someone/Handbook%20of%20Psychology.pdf'
  assert.equal(classifyHost(metu, '', 'university_textbook').host_class, 'unofficial_copy')
  assert.equal(classifyHost(metu, '', 'trade_nonfiction').host_class, 'unofficial_copy')
  assert.equal(classifyHost(metu, '', 'academic_monograph').needs_review, true)
  assert.equal(classifyHost('https://www.example.com/~prof/book.pdf', '', 'academic_monograph').rule, 'book_file_personal_review:academic_monograph')
  assert.equal(classifyHost('https://www.example.com/people/prof/book.pdf', '', 'trade_nonfiction').host_class, 'unofficial_copy')
})

test('planBookOrigins — 기존 원천 잇기 · 새 원천 · 막힘 · 확인 필요 · 카드 0장 원천 제외', () => {
  const A = 'a'.repeat(64), B = 'b'.repeat(64), C = 'c'.repeat(64), D = 'd'.repeat(64)
  const ok = 'https://www.perlego.com/book/1/x'
  const cards = [
    { from_origin_id: A, source_url: ok }, { from_origin_id: A, source_url: ok },
    { from_origin_id: B, source_url: ok },
    { from_origin_id: C, source_url: 'http://digilib.uinsa.ac.id/1/1/x.pdf' },
    { from_origin_id: D, source_url: 'https://kar.kent.ac.uk/1/1/x.pdf' },
  ]
  const base = { title: 'T', closeness: 5, public_scope: 'publisher_preview', source_kind: 'trade_nonfiction' }
  const batch = [
    { ...base, from_origin_id: B, url: ok },
    { ...base, from_origin_id: C, url: 'http://digilib.uinsa.ac.id/1/1/x.pdf' },
    { ...base, from_origin_id: D, url: 'https://kar.kent.ac.uk/1/1/x.pdf', source_kind: 'academic_monograph' },
    { ...base, title: 'zero cards', from_origin_id: 'e'.repeat(64), url: ok },
  ]
  const p = planBookOrigins(cards, batch, [{ id: 'o1', from_origin_id: A, source_url: ok }], 'r')
  assert.equal(p.link.get(bookKey(A, ok)), 'o1')
  assert.deepEqual(p.insert.map((x) => x.key), [bookKey(B, ok)])
  assert.equal(p.skip[bookKey(C, 'http://digilib.uinsa.ac.id/1/1/x.pdf')], 'origin_unofficial_url:book_file_off_publisher:trade_nonfiction')
  assert.equal(p.skip[bookKey(D, 'https://kar.kent.ac.uk/1/1/x.pdf')], 'origin_needs_review')
})

test('원문 꼴 검사 — 라틴 낱말만 센다: 한국어 긴 구 통과 · 영어 8낱말 막힘', () => {
  assert.equal(textProblem('topic', '대가의 권위에 대한 지나친 숭배가 신진 연구자를 가로막는 문제', LIMITS.topic), null)
  assert.equal(textProblem('topic', 'the quick brown fox jumps over the lazy dog', LIMITS.topic), 'run8_topic')
  assert.equal(textProblem('topic', 'quick brown fox jumps over the lazy', LIMITS.topic), null)
  assert.equal(longestRun('one two three 그리고 four five six seven eight'), 5)
})

test('urlBlock · originRow — 책 종류가 넘어가 막힘 · public_scope unknown 은 건너뜀', () => {
  const url = 'http://digilib.uinsa.ac.id/12345/1/book.pdf'
  assert.equal(urlBlock(url).blocked, false)
  assert.equal(urlBlock(url, 'trade_nonfiction').blocked, true)
  const base = { title: 'A Book', url, closeness: 2, public_scope: 'author_open', source_kind: 'trade_nonfiction' }
  assert.equal(originRow(base, 'r').problem, 'unofficial_url:book_file_off_publisher:trade_nonfiction')
  assert.equal(originRow({ ...base, url: 'https://example.edu/~a/', public_scope: 'unknown' }, 'r').problem, 'public_scope_unknown')
  assert.ok(originRow({ ...base, url: 'https://example.edu/~a/' }, 'r').row)
})

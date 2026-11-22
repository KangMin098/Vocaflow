// scripts/source-genre/_host-class.mjs
//
// 기출 출처 증거 주소 → 호스트 갈래(19:40 지시판). 순수 함수만. 규칙은 위에서부터 처음 맞는 것 하나.
//   1) 증거 종류가 서지 · 목록 · 서평이면 metadata_only(어느 호스트든 본문을 본 것이 아님)
//   2) 비공식 사본 호스트 → unofficial_copy
//   3) 출판사 · 공식 미리보기 호스트 → official_preview
//   4) 대학 · 기관 · 공공 · 저자 · 공개 잡지 → author_or_institution
//      단 공공 기관(PMC · World Bank · UN · 정부)이 아닌 대학 · 개인 · 기관 서버에서 책 PDF 를 본문 대조한 것(전문 대조 종류 + .pdf 주소)은
//      unofficial_copy — 지시판 (다) 「출처가 불분명한 개인 · 기관 서버의 책 PDF」(19:40 리드)
//   5) 그 밖(출처 불분명 — 개인 블로그 · 파일 저장소 · 낯선 PDF) → unofficial_copy(보수적으로)
//   책 종류 가드(src-scout 보고 · 2026-11-22): 원천 종류가 책(교양서 trade_nonfiction · 대학 교재 university_textbook · 학술 단행본 academic_monograph)이면
//      출판사 · 공인 OA 책 플랫폼(OFFICIAL — OAPEN · DOAB 포함) 밖의 전권 파일 주소(.pdf · bitstream · download 꼴)는 어느 서버든 unofficial_copy
//      — 증거 종류(kind)가 full_text 꼴이 아니어도(대학 digilib 에 올린 교양서 PDF 가 FULL_TEXT_KIND 에 안 걸려 author_or_institution 으로 새던 구멍).

export const HOST_CLASSES = ['official_preview', 'author_or_institution', 'unofficial_copy', 'metadata_only']

const METADATA_KIND = /metadata|bibliograph|catalog|library_record|book_index|edition|review|attributed_quotation|secondary_quotation|candidate_attribution|report_index|publisher_catalog/

// 호스트 끝이 이 이름이면 맞음(점 경계).
const UNOFFICIAL = [
  'studylib.net', 'dokumen.pub', 'dokument.pub', 'pdfcoffee.com', 'fliphtml5.com', 'pubhtml5.com', 'scribd.com', 'everand.com',
  'brainmass.com', 'yourhomeworksolutions.com', 'biknotes.com', 'iranbroker.net', 'rarar.com', 'arisuchan.jp', 'manuals.plus',
  'drive.google.com', 's3.amazonaws.com', 'cloudfront.net', 'imagearchive.com', 'teachmint.storage.googleapis.com', 'peshare.com',
  'bilgiyonetimi.net', 'roofinggroup.com.au', 'stenzelclinical.com', 'rexresearch1.com', 'mutabit.com', 'exosomatic.net',
  'saveourenvironment.ca', 'eforenergy.org', 'cpcglobal.org', 'sehthehfoundation.org', 'wpmucdn.com', 'goodreads.com',
]
const OFFICIAL = [
  'pageplace.de', 'books.google.com', 'page-one.springer.com', 'link.springer.com', 'springerpub.com', 'catalogimages.wiley.com',
  'onlinelibrary.wiley.com', 'store.wiley.com', 'wiley-vch.de', 'academic.oup.com', 'cambridge.org', 'ted.com', 'wwnorton.com',
  'pup-assets.imgix.net', 'press.princeton.edu', 'mhmedical.com', 'oreilly.com', 'informit.com', 'perlego.com', 'journals.sagepub.com',
  'jstor.org', 'hbr.org', 'routledge.com', 'hachettebookgroup.com', 'penguinrandomhouse.com', 'harpercollins.com', 'macmillan.com',
  'bloomsbury.com', 'cup.columbia.edu', 'mitpress.mit.edu', 'yalebooks.yale.edu', 'batsfordbooks.com', 'bardpress.com', 'ascd.org',
  'leonardo.info', 'ibpa-online.org',
  // 공인 OA 책 플랫폼 — 책 종류 가드가 허용하는 전권 파일 호스트
  'oapen.org', 'doabooks.org',
]
const INSTITUTION_EXACT = [
  'pmc.ncbi.nlm.nih.gov', 'worldbank.org', 'un.org', 'fao.org', 'canada.ca', 'publications.gc.ca', 'crpf.gov.in', 'wikisource.org', 'wikipedia.org',
  'gutenberg.org', 'openlibrary.org', 'worldcat.org', 'crossref.org', 'researchgate.net', 'citeseerx.ist.psu.edu', 'pubpub.org',
  'theatlantic.com', 'bostonreview.net', 'thenewatlantis.com', 'resilience.org', 'miemagazine.com', 'transportgeography.org',
  'nancykress.com', 'jasoncollins.blog', 'santiagoramonycajal.org', 'humanscience.org', 'sociology.org.uk', 'navdanyainternational.org',
  'rhuthmos.eu', 'papers.harvie.cz', 'klnpa.org', 'lsms.ac', 'ndl.ethernet.edu.et', 'scielo.org.za', 'ci.nii.ac.jp', 'catalogue.bnf.fr',
  'bibliocommons.com', 'mylakelibrary.org', 'losgatosca.gov', 'obnb.uk', 'leadwithyourlife.com',
]
// 대학 · 공공 도메인 꼴(.edu · .ac.xx · .edu.xx · .gov · .gov.xx · 대학 저장소 이름).
const INSTITUTION_PATTERN = /(\.edu|\.ac\.[a-z]{2}|\.edu\.[a-z]{2}|\.gov|\.gov\.[a-z]{2}|\.ac)$|(^|\.)(eprints|repository|dspace|ora|kar|research-portal|digi-lib|lib)\./

// 공공 기관 — 자기 보고서 · 논문을 스스로 공개(책 PDF 규칙에서 뺀다).
const PUBLIC_AGENCY = ['pmc.ncbi.nlm.nih.gov', 'worldbank.org', 'un.org', 'fao.org', 'canada.ca', 'publications.gc.ca']
const PUBLIC_AGENCY_PATTERN = /.gov$|.gov.[a-z]{2}$/
// 본문을 대조한 증거 종류(서지 · 추정 · 인용은 아님).
const FULL_TEXT_KIND = /full_text|exact_text|full_context|direct_book_body/
const isPdf = (url) => /.pdf($|[?#])/i.test(url)
/** 책 종류 — 전권 파일이 출판사 · 공인 OA 플랫폼 밖에 있으면 무단 사본으로 본다. */
export const BOOK_KINDS = ['trade_nonfiction', 'university_textbook', 'academic_monograph']
/** 전권 파일 주소 꼴 — .pdf · .epub · 저장소 내려받기 경로(bitstream · download · files/… · getfile). */
export const isWholeFileUrl = (url) => isPdf(url) || /\.epub($|[?#])/i.test(url) || /\/(bitstream|bitstreams|download|downloads|getfile|files)\//i.test(new URL(url).pathname) || /\/download$/i.test(new URL(url).pathname)

// 남의 파일을 긁어 둔 캐시 사본 — 책이면 저장소로 보지 않는다.
const CACHE_COPY = ['citeseerx.ist.psu.edu']
// 책 전권을 모아 둔 도서관 · 모음 호스트 — 책이면 어느 주소든 막는다(기관 호스트 예외 없음).
const BOOK_DUMP = ['ndl.ethernet.edu.et']
// 개인 교수 · 저자 페이지 꼴(users.* 호스트 · ~user · /people/ 경로).
const isPersonalPage = (host, url) => /^users\./.test(host) || /\/(~[^/]+|people)\//i.test(new URL(url).pathname)
const endsWith = (host, list) => list.find((d) => host === d || host.endsWith(`.${d}`))

export const hostOf = (url) => {
  try { return new URL(url).hostname.toLowerCase() } catch { return null }
}

/** { host_class, rule } — url 을 못 읽으면 null. sourceKind = 원천 종류(_origins ORIGIN_VALUES.source_kind · 없으면 책 가드 없음). */
export function classifyHost(url, kind, sourceKind = null) {
  const host = hostOf(url)
  if (!host) return null
  const k = String(kind ?? '').toLowerCase()
  if (METADATA_KIND.test(k)) return { host, host_class: 'metadata_only', rule: `kind:${k}` }
  let d
  if ((d = endsWith(host, UNOFFICIAL))) return { host, host_class: 'unofficial_copy', rule: `host:${d}` }
  if ((d = endsWith(host, OFFICIAL))) return { host, host_class: 'official_preview', rule: `host:${d}` }
  if (BOOK_KINDS.includes(sourceKind) && endsWith(host, BOOK_DUMP)) return { host, host_class: 'unofficial_copy', rule: `book_dump_host:${sourceKind}` }
  if (BOOK_KINDS.includes(sourceKind) && isWholeFileUrl(url)) {
    // 개인 교수 페이지의 전권: 교양서 · 교재는 아래에서 막고 학술 단행본만 확인 필요
    if (sourceKind === 'academic_monograph' && isPersonalPage(host, url)) return { host, host_class: 'author_or_institution', needs_review: true, rule: 'book_file_personal_review:academic_monograph' }
    // 학술 단행본은 대학 저장소에 저자 원고(green OA · 장 단위)를 흔히 둔다 → 막지 않고 확인 필요. citeseerx(캐시 사본)는 저장소가 아니다.
    if (sourceKind === 'academic_monograph' && !endsWith(host, CACHE_COPY) && INSTITUTION_PATTERN.test(host)) {
      return { host, host_class: 'author_or_institution', needs_review: true, rule: 'book_file_repo_review:academic_monograph' }
    }
    return { host, host_class: 'unofficial_copy', rule: `book_file_off_publisher:${sourceKind}` }
  }
  const inst = endsWith(host, INSTITUTION_EXACT) ?? (INSTITUTION_PATTERN.test(host) ? 'pattern:institution' : null)
  if (inst) {
    const agency = endsWith(host, PUBLIC_AGENCY) || PUBLIC_AGENCY_PATTERN.test(host)
    if (!agency && FULL_TEXT_KIND.test(k) && isPdf(url)) return { host, host_class: 'unofficial_copy', rule: `book_pdf_on_server:${inst}` }
    return { host, host_class: 'author_or_institution', rule: inst.startsWith('pattern:') ? inst : `host:${inst}` }
  }
  return { host, host_class: 'unofficial_copy', rule: 'default:unknown_host' }
}

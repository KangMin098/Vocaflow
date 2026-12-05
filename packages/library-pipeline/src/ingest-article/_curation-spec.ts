// packages/library-pipeline/src/ingest-article/_curation-spec.ts
//
// LCP 대량 수집 — 소스/피드별 큐레이션 spec.
//
// 각 source 의 RSS 항목을 학습 친화도 score 로 순위화하기 위한 조건/가중치.
// listXxxFeed() 에서 import 해 적용.
//
// 설계 원칙:
//   1. 학습 친화도(LearningFit) — VOA L1 > L2 > L3 > 일반 뉴스
//   2. 신선도(Recency)        — feed 성격에 따라 cutoff 차등 (APOD ∞)
//   3. 길이 적합(LengthFit)   — description 길이가 학습용 본문 추정에 비례
//   4. 노이즈 제거(Filter)    — stub/placeholder/공지 type 제외
//
// 사용처: list*Feed() 직후 applyArticleCurationSpec() 호출 → score 부여 + 필터링.

// v06.69 — arxiv 제거 (사용자 명시: "플랫폼 전체에서 삭제"). 6종 가용.
export type SourceKey =
  | 'voa'
  | 'nasa'
  | 'nih'
  | 'wikinews'
  | 'the_conversation'
  | 'simple_wikipedia'
  | 'owid'
  | 'factbook'
  | 'elife'
  | 'wikipedia'
  | 'plos'
  | 'wikivoyage'
  | 'usgs'
  | 'noaa'
  // ACP — Futurity (대학 컨소시엄 연구 기사 · CC BY 4.0). 2026-08-21 추가.
  //   학술 소재 × 읽히는 문장. 기존 재고가 "쉬운데 학술 아님(VOA·NASA)" 과
  //   "학술인데 C1–C2(PLOS·위키)" 로 양극화돼 있어 그 사이를 메운다.
  | 'futurity'
  // 초·중 **이야기** 지문 (Pratham Books StoryWeaver). 2026-09-02 추가.
  //   초·중 창에 드는 글 154편의 register 를 세니 **narrative 0** 이었다 —
  //   재고 부족이 아니라 종류 부재라 편수를 늘려도 해결되지 않는다.
  // NASA Space Place — 두 관문(robots · 저작권 고지)을 다 통과한 유일한 후보. 2026-09-03 추가.
  | 'frym'
  | 'ocean_facts'
  | 'space_place'
  | 'storyweaver'
  // ACP §20 — 사실 재저작. 외부 본문을 가져오지 않으므로 수집 대상이 아니지만,
  // 발행 후에는 다른 소스와 같은 자리(정책·트랙·표시)에 서야 하므로 SourceKey 를 갖는다.
  // ⚠ SOURCE_RANKINGS_BY_LEVEL 에는 넣지 않는다 — 대량 GET 화면의 선택지가 아니다.
  // Europe PMC — CC BY 전문 XML. **라이선스가 질의 파라미터**라 혼재가 들어오지 않는다.
  //   실측 2026-09-13: CC BY×영어×전문보유 5,218,944편 · review 618,178편 · 서론 수확률 97.5%.
  //   변형 가능 논증문 공급선이 사실상 PLOS 하나였던 것을 푼다.
  | 'europe_pmc'
  // ── 내용 점검을 거쳐 확보한 원문 원천 4곳 (2026-09-23) ──────────────
  // 원문 117편을 받아 **전부 읽고** 판정해 94편을 확보했다(80.3%).
  // 넷 다 **전문 경로가 API 안에 이미 있었다** — 긁을 필요가 없다:
  //   olh       `galleys[]` 의 type=='xml' → JATS 전문
  //   econstor  OAI `didl` 에 PDF 비트스트림 URL 직접
  //   scielo    기사 객체의 `fulltexts.html.{lang}`
  //   openalex  `pdf_url` → 없으면 랜딩 페이지의 `citation_pdf_url` 발굴(성공분의 41%)
  //
  // ⚠ `SOURCE_RANKINGS_BY_LEVEL` 에는 넣지 않는다 — `europe_pmc` 와 같은 이유로
  //   대량 GET 화면의 선택지가 아니다. 학습자 추천이 아니라 교재 원문 공급선이다.
  // 근거: `docs/reports/source-doc-register.md`
  | 'olh'
  | 'econstor'
  | 'scielo'
  | 'openalex'
  // ── 소스GET 3차 (2026-09-25) — 20편 파일럿 실측 · docs/reports/sources-register.md §6 ──
  //   global_voices     WP REST `/wp-json/wp/v2/posts` · 글마다 푸터 `rel=license` CC BY 3.0
  //   global_storybooks GitHub `global-asp/asp-source/en` · 이야기 파일 끝줄 `License: [CC-BY]`(NC 섞임 3/20)
  //   gdl               WP REST `/wp-json/wp/v2/book` → EPUB · 책마다 license 필드(NC 섞임)
  | 'global_voices'
  | 'global_storybooks'
  | 'gdl'
  // ── 소스GET 4차 (2026-09-25) — 퍼블릭 도메인 연방 어린이·건강 글 ──
  //   eia_kids            eia.gov/kids 메뉴 BFS · 63편 · PD(연방)
  //   nih_news_in_health  원 사이트가 Cloudflare 챌린지 → Wayback 사본 · 800편 · 「not copyrighted」(사진 제외)
  | 'eia_kids'
  | 'nih_news_in_health'
  | 'original'

export interface FeedSpec {
  /** 신선도 컷오프 (일). null=무한 (APOD 등 timeless). */
  recencyDays: number | null
  /** description 최소 길이 (학습 본문 quality proxy) */
  minDescriptionLen: number
  /** title 최소 길이 (placeholder 제거) */
  minTitleLen: number
  /** 소스 가중치 (0~1) — 학습자 친화 정도. VOA > NASA > NIH */
  sourceWeight: number
  /** 레벨 보너스 — VOA L1 강조용 (-1 ~ +1) */
  levelBonus: number
  /** description 이상적 길이 (LengthFit 정점) */
  idealDescLen: number
  /** 노이즈 키워드 (제목에 포함시 차감) */
  noiseKeywords: ReadonlyArray<string>
  /** 최종 반환 max items (filter 후 score 정렬 → top N) */
  maxItems: number
  /** frozen archive (정지된 PD 소스). true 면 score 에서 recency 축 제거
   *  (source 0.45 / length 0.25 재분배) + 730일 stale cliff 면제. VOA 전용. */
  frozen?: boolean
}

/** feed 별 spec — feed_id 가 키, 없으면 source 기본값 사용. */
export const FEED_SPECS: Record<string, FeedSpec> = {
  // ─── VOA — 학습 친화도 최상 (CEFR 1-3 등급) ───────────────────
  'voa:lets-learn-english': {
    frozen: true,           // P1 — frozen archive: recency 축 제거 + 730일 cliff 면제
    recencyDays: 365,       // 학습 자료는 1년 stale OK
    minDescriptionLen: 50,
    minTitleLen: 15,
    sourceWeight: 1.00,     // 학습 최적 — VOA L1
    levelBonus: 0.30,       // A2 — 입문자 최강 친화
    idealDescLen: 200,
    noiseKeywords: ['archive', 'index'],
    maxItems: 15,
  },
  'voa:as-it-is': {
    frozen: true,           // P1 — frozen archive: recency 축 제거 + 730일 cliff 면제
    // v06.44 — recencyDays 180→365 (VOA 학습용 자료 stale 잘 안 됨, lets-learn/words 와 정합)
    //           minDescriptionLen 80→40 (VOA RSS 일부 항목 description 빈 패턴 흡수)
    recencyDays: 365,
    minDescriptionLen: 40,
    minTitleLen: 18,
    sourceWeight: 0.95,
    levelBonus: 0.15,       // B1
    idealDescLen: 250,
    noiseKeywords: ['archive', 'index'],
    maxItems: 15,
  },
  'voa:science-technology': {
    frozen: true,           // P1 — frozen archive: recency 축 제거 + 730일 cliff 면제
    recencyDays: 365,
    minDescriptionLen: 40,
    minTitleLen: 18,
    sourceWeight: 0.90,
    levelBonus: 0.10,
    idealDescLen: 250,
    noiseKeywords: ['archive'],
    maxItems: 15,
  },
  'voa:words-and-their-stories': {
    frozen: true,           // P1 — frozen archive: recency 축 제거 + 730일 cliff 면제
    recencyDays: 365,       // idiom 학습 자료 1년+ OK
    minDescriptionLen: 40,  // v06.44 — VOA RSS description 빈 항목 흡수
    minTitleLen: 15,
    sourceWeight: 0.92,
    levelBonus: 0.05,       // B2
    idealDescLen: 250,
    noiseKeywords: ['archive'],
    maxItems: 12,
  },

  // ─── VOA register gap 보강 (P2) — 서사 + 설명문. 둘 다 frozen archive ──
  'voa:american-stories': {
    frozen: true,           // P2 — frozen archive: recency 축 제거 + 730일 cliff 면제
    recencyDays: 365,
    minDescriptionLen: 40,
    minTitleLen: 15,
    sourceWeight: 0.90,
    levelBonus: 0.05,       // B2 — 고전 단편 서사 (어휘 풍부)
    idealDescLen: 250,
    noiseKeywords: ['archive', 'index'],
    maxItems: 15,
  },
  'voa:health-lifestyle': {
    frozen: true,           // P2 — frozen archive: recency 축 제거 + 730일 cliff 면제
    recencyDays: 365,
    minDescriptionLen: 40,
    minTitleLen: 18,
    sourceWeight: 0.90,
    levelBonus: 0.10,       // B1 — consumer-facing 건강·생활 설명문
    idealDescLen: 250,
    noiseKeywords: ['archive', 'index'],
    maxItems: 15,
  },

  // ─── NASA — 흥미 ↑ + PD ───────────────────────────────────────
  'nasa:news': {
    recencyDays: 30,        // 뉴스 신선도 중요
    minDescriptionLen: 120,
    minTitleLen: 20,
    sourceWeight: 0.85,
    levelBonus: 0,
    idealDescLen: 300,
    noiseKeywords: ['advisory', 'briefing', 'media call'],
    maxItems: 12,
  },
  'nasa:apod': {
    recencyDays: null,      // 천문 일사진 — timeless
    minDescriptionLen: 100,
    minTitleLen: 8,         // APOD 제목 짧음 (예: "Mars")
    sourceWeight: 0.90,     // 시각 매력 ↑ 학습자 흥미
    levelBonus: 0.05,
    idealDescLen: 350,
    noiseKeywords: [],
    maxItems: 15,
  },
  'nasa:iotd': {
    recencyDays: 60,
    minDescriptionLen: 80,
    minTitleLen: 12,
    sourceWeight: 0.82,
    levelBonus: 0,
    idealDescLen: 250,
    noiseKeywords: [],
    maxItems: 12,
  },

  // ─── NIH — 의학·건강 (전문도 ↑) ────────────────────────────────
  'nih:medlineplus': {
    recencyDays: 14,        // 건강 정보 신선도 중요
    minDescriptionLen: 120,
    minTitleLen: 20,
    sourceWeight: 0.80,
    levelBonus: 0.10,       // consumer-facing = 학습자 친화 ↑
    idealDescLen: 300,
    noiseKeywords: ['recall', 'alert'],
    maxItems: 12,
  },
  'nih:directors-blog': {
    recencyDays: 90,
    minDescriptionLen: 150,
    minTitleLen: 25,
    sourceWeight: 0.75,
    levelBonus: -0.05,      // 전문 - 학습자 약간 어려움
    idealDescLen: 400,
    noiseKeywords: [],
    maxItems: 10,
  },
  'nih:news': {
    recencyDays: 21,
    minDescriptionLen: 120,
    minTitleLen: 25,
    sourceWeight: 0.78,
    levelBonus: -0.05,
    idealDescLen: 300,
    noiseKeywords: ['advisory', 'recall'],
    maxItems: 10,
  },

  // ─── PLOS 논증 지면 — 유일한 CC BY 논증문 공급선 (실측 2026-08-21) ──
  // 소스 기본 spec 보다 **느슨하게** 잡는다. Essay·Perspective 는 abstract 가
  // 짧거나 아예 없는 경우가 연구논문보다 흔한데(논증문은 초록을 안 쓰는 지면이 있다),
  // 소스 기본값(minDescriptionLen 100)을 그대로 쓰면 논증문을 우선 걸러 내
  // **메우려는 구멍을 spec 이 도로 막는다.**
  'plos:essay': {
    recencyDays: 3650, // 논증은 연구보다 더 오래 유효하다
    minDescriptionLen: 40,
    minTitleLen: 20,
    sourceWeight: 0.80, // recent(0.75)보다 높다 — 교재에 더 쓸모 있는 결
    levelBonus: -0.05, // C1 — 연구논문(C2)보다는 읽힌다
    idealDescLen: 260,
    noiseKeywords: ['correction', 'retraction', 'erratum', 'in memoriam'],
    maxItems: 20,
  },

  // v06.69 — arXiv 관련 FEED_SPECS 6종 제거 (소스 자체가 플랫폼에서 삭제됨).
}

/** Source 기본 spec — feed 별 spec 미정 시 fallback */
export const SOURCE_DEFAULT_SPEC: Record<SourceKey, FeedSpec> = {
  voa: {
    frozen: true,           // P1 — frozen archive: recency 축 제거 + 730일 cliff 면제
    recencyDays: 180,
    minDescriptionLen: 80,
    minTitleLen: 18,
    sourceWeight: 0.90,
    levelBonus: 0.10,
    idealDescLen: 250,
    noiseKeywords: ['archive'],
    maxItems: 15,
  },
  nasa: {
    recencyDays: 30,
    minDescriptionLen: 100,
    minTitleLen: 20,
    sourceWeight: 0.85,
    levelBonus: 0,
    idealDescLen: 300,
    noiseKeywords: ['advisory'],
    maxItems: 12,
  },
  nih: {
    // v06.71 — MedlinePlus What's New 본문이 본질적으로 매우 짧음 (대부분 30-60자).
    //   가드 완화: minDescriptionLen 120→40, minTitleLen 25→15, recencyDays 21→365.
    //   실측: 54 parsed → 가드 완화 후 ~30+ pass.
    recencyDays: 365,
    minDescriptionLen: 40,
    minTitleLen: 15,
    sourceWeight: 0.78,
    levelBonus: 0,
    idealDescLen: 120,
    noiseKeywords: ['recall', 'advisory'],
    maxItems: 30,
  },
  // v06.66 — 신규 3종
  wikinews: {
    recencyDays: 30,
    minDescriptionLen: 80,
    minTitleLen: 20,
    sourceWeight: 0.70,
    levelBonus: 0,
    idealDescLen: 280,
    noiseKeywords: ['talk:', 'wikinews:'],
    maxItems: 24,
  },
  the_conversation: {
    recencyDays: 21,
    minDescriptionLen: 200,
    minTitleLen: 30,
    sourceWeight: 0.75,
    levelBonus: -0.05,
    idealDescLen: 400,
    noiseKeywords: ['retraction', 'correction'],
    maxItems: 20,
  },
  simple_wikipedia: {
    recencyDays: 9999,    // wikipedia 는 시간 무관 — recencyDays 사실상 비활성
    minDescriptionLen: 60, // v06.67 — extract 가 짧은 페이지도 통과 (Simple Wikipedia 특성)
    minTitleLen: 3,        // "Bird" 같은 짧은 제목 허용
    sourceWeight: 0.85,    // 학습 친화 ↑ (통제 어휘)
    levelBonus: 0.08,
    idealDescLen: 250,
    noiseKeywords: ['disambiguation', 'list of'],
    maxItems: 30,
  },
  // T-2 — Our World in Data: 데이터 논증문(B2-C1), CC-BY 4.0. atom feed(live).
  owid: {
    recencyDays: 365,      // 연구 기사 — stale 관대 (뉴스 아님)
    minDescriptionLen: 100,
    minTitleLen: 20,
    sourceWeight: 0.82,    // 고품질 데이터 산문 (the_conversation 0.75 < owid < simple 0.85)
    levelBonus: 0,         // B2-C1 (입문 아님)
    idealDescLen: 300,
    noiseKeywords: ['tool', 'chart', 'data page', 'grapher', 'explorer'], // 인터랙티브/데이터 전용 제외
    maxItems: 15,
  },
  // CIA World Factbook: 국가 개요(Background) reference 참고문(B1-B2), public_domain. 정적 국가 리스트.
  factbook: {
    recencyDays: 9999,     // 국가 개요 — 시간 무관 (timeless reference)
    minDescriptionLen: 40, // 정적 picker 설명(짧음) 통과
    minTitleLen: 3,        // "Iran" 등 짧은 국가명
    sourceWeight: 0.80,
    levelBonus: 0.05,      // B1-B2 접근성
    idealDescLen: 200,
    noiseKeywords: [],
    maxItems: 30,
  },
  // eLife digest: 편집자 저작 plain-language 과학 요약(B2-C1), CC-BY. API list(live).
  elife: {
    recencyDays: 3650,     // 연구 요약 — stale 관대 (뉴스 아님)
    minDescriptionLen: 20, // impactStatement 짧음 (한 문장)
    minTitleLen: 15,
    sourceWeight: 0.80,    // 인간저작 균질 산문 (품질 ↑)
    levelBonus: 0,         // B2-C1 (과학 어휘)
    idealDescLen: 150,
    noiseKeywords: ['correction', 'retraction', 'editorial'],
    maxItems: 20,
  },
  // English Wikipedia 정규: FA/GA 고급 백과(B2-C1), CC-BY-SA. MediaWiki categorymembers.
  wikipedia: {
    recencyDays: 9999,     // 백과 — 시간 무관
    minDescriptionLen: 60,
    minTitleLen: 3,
    sourceWeight: 0.82,    // 고급 백과 (품질 검수분)
    levelBonus: -0.05,     // C1 (고급 — 입문 아님)
    idealDescLen: 250,
    noiseKeywords: ['disambiguation', 'list of'],
    maxItems: 30,
  },
  // Futurity: 대학 공보가 자기 연구를 풀어 쓴 기사(B2). CC BY 4.0. 워드프레스 RSS.
  //   실측 평균 585단어·15문단(표본 6편) — VOA(881)보다도 짧다.
  //   한 편이 한 단원 크기라 조합기가 원글을 덜 쪼갠다.
  futurity: {
    recencyDays: 540,      // 연구 소개는 시의성이 약하다 — 1.5년까지 유효
    minDescriptionLen: 60, // RSS description 이 요약 한 문단
    minTitleLen: 18,
    sourceWeight: 0.88,    // 학술 소재 × 접근형 문체 — VOA 다음으로 높다
    levelBonus: 0.00,      // B2
    idealDescLen: 240,
    noiseKeywords: ['listen:', 'watch:', 'podcast'], // 오디오/영상 포스트는 본문이 짧다
    maxItems: 20,
  },
  frym: {
    // 학술지라 시의성이 약하다 — 2019년 글도 오늘 읽힌다.
    //   다만 Crossref 가 발행일을 주므로 recency 를 아주 길게 열어 둔다(끄지 않는다).
    recencyDays: 3650,
    minDescriptionLen: 100, // 초록이 곧 지문이라 짧으면 지문이 아니다
    minTitleLen: 12,
    sourceWeight: 0.9, // 중3 칸을 메우는 유일한 후보다
    levelBonus: -0.05, // FK 중앙 10.55 — 초·중 안에서는 위쪽
    idealDescLen: 300,
    // 사설·정오표는 지문이 아니다.
    noiseKeywords: ['editorial', 'correction', 'erratum', 'retraction'],
    maxItems: 24,
  },
  ocean_facts: {
    // 쪽에 발행일이 없다 — recency 를 켜 두면 전량이 0점이 되어 한 편도 안 들어온다.
    recencyDays: null,
    minDescriptionLen: 0, // 분류 쪽에서 링크만 긁는다 — 설명이 없다
    minTitleLen: 3,
    sourceWeight: 0.88,
    levelBonus: 0.03,
    idealDescLen: 120,
    // `oceanfacts-*` 는 분류 쪽이라 지문이 아니다.
    noiseKeywords: ['oceanfacts-', 'glossary'],
    maxItems: 24,
  },
  space_place: {
    // 우주 설명글은 시의성이 약하고 **발행일 자체가 쪽에 없다.**
    //   recency 를 켜 두면 전량이 0점이 되어 소스를 넣고도 한 편도 안 들어온다.
    recencyDays: null,
    minDescriptionLen: 0, // 주제 메뉴에서 링크만 긁는다 — 설명이 없다
    minTitleLen: 3,
    sourceWeight: 0.9, // 두 관문(robots·저작권 고지)을 다 통과한 드문 소스다
    levelBonus: 0.05, // FK 중앙 6.63 — 초·중 한가운데
    idealDescLen: 120,
    // 놀이·활동 쪽은 지문이 아니다.
    noiseKeywords: ['glossary', 'activity', 'game'],
    maxItems: 24,
  },
  storyweaver: {
    // 그림책은 시의성이 없다 — 1990년대 이야기도 오늘 읽힌다. 따라서 recency 를 끄다.
    //   게다가 발행일 자체가 없어(null) recency 를 켜 두면 전량이 0점이 된다.
    recencyDays: null,
    minDescriptionLen: 0, // 목록의 description 이 빈 책이 많다 — 없다고 버리면 재고가 날아간다
    minTitleLen: 3,       // "Too Big! Too Small!" 처럼 짧은 그림책 제목이 정상이다
    sourceWeight: 0.90,   // 유일한 narrative 공급선 — 대체가 없다
    levelBonus: 0.05,     // A1-A2 — 초·중 밴드에서는 가점
    idealDescLen: 120,
    // 번역본·음성판은 같은 이야기가 두 번 들어오는 길이다.
    noiseKeywords: ['(translated)', 'audio version'],
    maxItems: 24,         // 목록 한 쪽의 상한과 맞춘다
  },
  // PLOS: CC-BY 오픈 학술 논문(C1-C2), S4 킬러급. solr API list.
  europe_pmc: {
    recencyDays: 3650,     // 연구 — stale 관대 (오래된 리뷰도 지문이 된다)
    minDescriptionLen: 100,
    minTitleLen: 20,
    sourceWeight: 0.75,    // C1~C2 학술
    levelBonus: -0.10,     // C2 (매우 어려움)
    idealDescLen: 300,
    // 철회·정정은 교재에 실을 수 없다 — 제목 축에서 먼저 떨어뜨린다.
    noiseKeywords: ['correction', 'retraction', 'erratum', 'withdrawn'],
    maxItems: 20,
  },
  // ── 확보 원문 4곳 (2026-09-23) ──────────────────────────────────────
  // **피드가 없다.** 넷 다 목록 API 로 받아 본문을 따로 가져오므로 `recencyDays` 가
  // 뜻을 갖지 않는다(학술 원문은 오래돼도 지문이 된다). 그래도 이 표는
  // `Record<SourceKey, FeedSpec>` 이라 값을 채워야 하고, 채우지 않으면 TS 가 잡는다.
  // 값은 `europe_pmc`(같은 성격)를 본보기로 삼되 실측으로 어긋난 칸만 고쳤다.
  olh: {
    recencyDays: 3650,
    minDescriptionLen: 100,
    minTitleLen: 15,
    sourceWeight: 0.78,    // 인문 학술 — 편집 품질이 고르다(정제 후 산문 99.8% 잔존)
    levelBonus: -0.10,
    idealDescLen: 300,
    noiseKeywords: ['correction', 'retraction', 'erratum', 'editorial'],
    maxItems: 50,          // Janeway API 가 한 번에 50편을 준다
  },
  econstor: {
    recencyDays: 3650,
    minDescriptionLen: 100,
    minTitleLen: 15,
    sourceWeight: 0.74,    // 워킹페이퍼 — 방법·표 절이 길다(정제 후 90.6%)
    levelBonus: -0.10,
    idealDescLen: 300,
    noiseKeywords: ['correction', 'retraction', 'erratum'],
    maxItems: 100,         // OAI ListRecords 한 페이지
  },
  scielo: {
    recencyDays: 3650,
    minDescriptionLen: 80,
    minTitleLen: 15,
    sourceWeight: 0.76,
    levelBonus: -0.08,     // 남아공 인문사회 — 주제가 평이한 편이다
    idealDescLen: 250,
    noiseKeywords: ['correction', 'retraction', 'erratum'],
    maxItems: 50,
  },
  openalex: {
    recencyDays: 3650,
    minDescriptionLen: 100,
    minTitleLen: 15,
    sourceWeight: 0.68,    // 색인이라 품질이 고르지 않다 — 스팸 6%·본문 비영어 18~30%
    levelBonus: -0.10,
    idealDescLen: 300,
    noiseKeywords: ['correction', 'retraction', 'erratum', 'dumps', 'braindump', 'practice test'],
    maxItems: 200,         // API per_page 상한
  },
  // ── 소스GET 3차 (2026-09-25) ────────────────────────────────────────
  global_voices: {
    recencyDays: null,     // 국제 시민기자 기사 — 쟁점 해설이 오래 산다
    minDescriptionLen: 0,
    minTitleLen: 10,
    sourceWeight: 0.72,    // 파일럿 중앙 1,330어 — 절단 대상 · 캡션·연재 안내 줄 정제 필요(13/20)
    levelBonus: -0.05,
    idealDescLen: 200,
    noiseKeywords: ['podcast', 'newsletter', 'roundup'],
    maxItems: 20,          // WP REST per_page — 사이트가 ~90요청 뒤 응답을 끊었다(2026-09-25)
  },
  global_storybooks: {
    recencyDays: null,     // 그림책은 시의성이 없다(storyweaver 와 같다)
    minDescriptionLen: 0,
    minTitleLen: 3,
    sourceWeight: 0.88,
    levelBonus: 0.05,
    idealDescLen: 120,
    noiseKeywords: [],
    maxItems: 40,
  },
  gdl: {
    recencyDays: null,
    minDescriptionLen: 0,
    minTitleLen: 3,
    sourceWeight: 0.84,    // 후원사 문장이 끝에 붙는 책 ~4/20 — 정제 대상
    levelBonus: 0.05,
    idealDescLen: 120,
    noiseKeywords: [],
    maxItems: 20,
  },
  // ── 소스GET 4차 (2026-09-25) ────────────────────────────────────────
  eia_kids: {
    recencyDays: null,     // 에너지 원리 설명 — 시의성 없음(본문의 최신 통계 문장은 주의)
    minDescriptionLen: 0,
    minTitleLen: 3,
    sourceWeight: 0.80,
    levelBonus: 0.03,
    idealDescLen: 200,
    noiseKeywords: ['quiz', 'game', 'glossary', 'teacher'],
    maxItems: 70,
  },
  nih_news_in_health: {
    recencyDays: null,     // 2010~2026 월간 호 — 건강 설명문은 오래 산다
    minDescriptionLen: 0,
    minTitleLen: 5,
    sourceWeight: 0.82,
    levelBonus: 0.0,
    idealDescLen: 250,
    noiseKeywords: ['featured website'],
    maxItems: 100,
  },
  plos: {
    recencyDays: 3650,     // 연구 — stale 관대
    minDescriptionLen: 100,
    minTitleLen: 20,
    sourceWeight: 0.75,    // C2 학술 (좁음)
    levelBonus: -0.10,     // C2 (매우 어려움)
    idealDescLen: 300,
    noiseKeywords: ['correction', 'retraction', 'erratum'],
    maxItems: 15,
  },
  // Wikivoyage: 여행 가이드(B1-B2 접근형), CC-BY-SA. reference 밴드 보강. MediaWiki.
  wikivoyage: {
    recencyDays: 9999,     // 여행 가이드 — 시간 무관
    minDescriptionLen: 60,
    minTitleLen: 3,
    sourceWeight: 0.82,    // 실용·흥미 (학습자 친화)
    levelBonus: 0.05,      // B1-B2 접근성
    idealDescLen: 250,
    noiseKeywords: ['disambiguation', 'itinerary list'],
    maxItems: 30,
  },
  // USGS: 지구과학·자연재해 과학 저널리즘(B2), PD(US Gov → 발행 허용). expository. Drupal HTML.
  usgs: {
    recencyDays: 730,      // 과학 스토리 — stale 관대 (뉴스보다 timeless)
    minDescriptionLen: 60, // 카드 teaser ~145자
    minTitleLen: 12,
    sourceWeight: 0.84,    // PD + 흥미(재해·화산·광물) + 접근형 과학 문체
    levelBonus: 0,         // B2 (NASA 유사 난이도)
    idealDescLen: 200,
    noiseKeywords: ['media alert', 'advisory'],
    maxItems: 24,
  },
  // NOAA Climate.gov: 기후과학 explainer(B2-C1), PD(US Gov → 발행 허용). expository. Drupal HTML.
  //   리스트 teaser 부재 → description=title(짧음) → minDescriptionLen 낮춤.
  noaa: {
    recencyDays: 3650,     // 기후 explainer — timeless (뉴스 아님)
    minDescriptionLen: 12, // desc=title 대체 (teaser 없음)
    minTitleLen: 12,
    sourceWeight: 0.83,    // PD + CSAT 최빈출 주제(기후) + 접근형 과학 문체
    levelBonus: -0.05,     // B2-C1 (과학 어휘)
    idealDescLen: 60,      // title 길이 기준
    noiseKeywords: ['outlook', 'event tracker', 'interactive map'],
    maxItems: 24,
  },
  // ACP §20 재저작 — 외부 피드를 긁지 않으므로 이 spec 의 필터/점수는 쓰이지 않는다.
  //   (타입이 Record<SourceKey> 라 자리를 채운다. 발주 규격은 composed_spec 이 갖는다.)
  original: {
    recencyDays: 365,
    minDescriptionLen: 0,
    minTitleLen: 0,
    sourceWeight: 1.0,
    levelBonus: 0,
    idealDescLen: 200,
    noiseKeywords: [],
    maxItems: 0,           // 대량 GET 대상이 아니다
  },
}

/** RSS item 인터페이스 — listXxxFeed 의 반환 타입과 호환 */
interface ScorableItem {
  title: string
  published_at: string | null
  description: string
}

/** 학습 친화도 score 결과 (0~1) + breakdown */
export interface ArticleScore {
  /** 종합 score (0~1) — 정렬 키 */
  total: number
  /** 신선도 (0~1) */
  recency: number
  /** 소스 가중치 (spec 그대로) */
  source: number
  /** description 길이 적합 (0~1) */
  length: number
  /** 레벨 보너스 (spec 그대로, -0.3~+0.3) */
  level: number
}

/**
 * 단일 item 의 학습 친화도 score 계산.
 *
 * 가중치: recency(0.40) + sourceWeight(0.30) + lengthFit(0.20) + levelBonus(0.10)
 */
export function scoreArticleFit(item: ScorableItem, spec: FeedSpec): ArticleScore {
  // 1) Recency — published_at 가까울수록 1, recencyDays 초과 시 0
  let recency = 0.5 // 발행일 미상 default
  if (item.published_at) {
    const ageDays = (Date.now() - new Date(item.published_at).getTime()) / 86400_000
    if (spec.recencyDays === null) {
      recency = 0.7 // timeless feed (APOD) — 발행일 무관 약간 가산
    } else if (ageDays < 0) {
      recency = 1 // 미래 발행 (RSS 캐시 이상치) — 우대 X 도 아닌 1로
    } else {
      recency = Math.max(0, 1 - ageDays / spec.recencyDays)
    }
  }

  // 2) Source weight — spec 그대로
  const source = spec.sourceWeight

  // 3) Length fit — bell curve: idealDescLen 정점, 너무 짧/너무 길면 ↓
  const dlen = item.description.length
  let length = 0
  if (dlen < spec.minDescriptionLen) {
    length = 0 // 필터에서 걸러져야 정상 (안전망)
  } else {
    const ratio = dlen / spec.idealDescLen
    // ratio=1 정점 1, ratio<1 비례 감소, ratio>1.5 부드러운 감소
    if (ratio <= 1) length = ratio
    else length = Math.max(0.4, 1 - (ratio - 1) * 0.4)
  }

  // 4) Level bonus — spec 그대로 (-0.3 ~ +0.3 정상 범위)
  const level = spec.levelBonus

  // 합성 — 가중치 합 = 1.0 + level 보너스
  // frozen feed 는 recency 축(0.40)이 stale 로 사문화 → source/length 재분배
  const total = spec.frozen
    ? source * 0.45 + length * 0.25 + level
    : recency * 0.40 + source * 0.30 + length * 0.20 + level

  return {
    total: Math.max(0, Math.min(1, total)),
    recency,
    source,
    length,
    level,
  }
}

/** 필터: 노이즈 제거 + 길이 검증. 통과 시 true. */
export function passesArticleFilter(item: ScorableItem, spec: FeedSpec): boolean {
  // title placeholder
  if (item.title.length < spec.minTitleLen) return false
  if (/^\(?제목\s*(없음|미상)\)?$/i.test(item.title)) return false
  // 노이즈 키워드
  const titleLower = item.title.toLowerCase()
  for (const kw of spec.noiseKeywords) {
    if (titleLower.includes(kw)) return false
  }
  // description 최소 길이
  if (item.description.length < spec.minDescriptionLen) return false
  // recency cutoff (recencyDays != null 일 때만). frozen archive 는 cliff 면제.
  if (!spec.frozen && spec.recencyDays !== null && item.published_at) {
    const ageDays = (Date.now() - new Date(item.published_at).getTime()) / 86400_000
    // 2배 grace 까지는 통과 (score 에서 자연 감점). 그 이상은 stale.
    if (ageDays > spec.recencyDays * 2) return false
  }
  return true
}

/**
 * 통합 helper: source/feedId 에 맞는 spec 으로 필터링 + scoring + sort + top N.
 *
 * 반환: 각 item 에 `score` 필드 부여된 새 배열 (score 내림차순).
 */
export function applyArticleCurationSpec<T extends ScorableItem>(
  items: T[],
  source: SourceKey,
  feedId: string,
  /**
   * 대량 확보용 상한 덮어쓰기. 생략하면 spec 의 `maxItems` 그대로 — **기존 동작 무변경.**
   *
   * ⚠️ 왜 필요한가 (실측 2026-08-30): `maxItems` 는 **매일 도는 경로가 넘치지 않게** 두는
   *   정책이지 품질 규칙이 아니다. 그런데 그 상한이 대량 확보 경로에도 그대로 걸려,
   *   VOA RSS 를 `count=200` 으로 불러 200건을 받아 와도 여기서 15건으로 잘려 나갔다.
   *   위 소스들에서 반복해 본 것과 같은 **조용한 상한**이다 — 오류도 경고도 없이
   *   "이 피드는 15편이 전부" 처럼 보인다.
   */
  overrides?: { maxItems?: number },
): Array<T & { score: ArticleScore }> {
  const spec = FEED_SPECS[`${source}:${feedId}`] ?? SOURCE_DEFAULT_SPEC[source]

  const passed = items
    .filter((it) => passesArticleFilter(it, spec))
    .map((it) => ({ ...it, score: scoreArticleFit(it, spec) }))

  passed.sort((a, b) => b.score.total - a.score.total)

  return passed.slice(0, overrides?.maxItems ?? spec.maxItems)
}

/** Source/feedId 의 spec 가져오기 (UI에서 표시용) */
export function getFeedSpec(source: SourceKey, feedId: string): FeedSpec {
  return FEED_SPECS[`${source}:${feedId}`] ?? SOURCE_DEFAULT_SPEC[source]
}

// ═══════════════════════════════════════════════════════════════════
// SOURCE-LEVEL SPEC (v06.42)
// ─────────────────────────────────────────────────────────────────
// feed 레벨 spec 위에 적용되는 소스 레벨 거버넌스:
//   · 학습자 수준별 추천 순위 (beginner/intermediate/advanced)
//   · 소스당 배치 cap (한 소스가 결과 과점 방지)
//   · 소스 minScore floor (소스 본질적 품질 한계 정합)
//   · target CEFR 범위 (학습자 매칭)
//   · 라이선스 + attribution 의무
//   · 토픽 도메인 + 문체 (학습자에게 가시화)
//   · 소스내 feed 비중 (preferredFeedMix — 균등 X)
// ═══════════════════════════════════════════════════════════════════

export type LearnerLevel = 'beginner' | 'intermediate' | 'advanced'

export interface SourceSpec {
  /** 적합한 학습자 수준 (multi) */
  targetLevels: ReadonlyArray<LearnerLevel>
  /** target CEFR 범위 — 학습자 매칭 가이드 */
  targetCefr: { min: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'; max: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' }
  /** 한 batch 에서 이 소스로부터 최대 가져올 항목 수 (모든 feed 합산 후 cap) */
  maxItemsPerBatch: number
  /** 이 소스의 학습 적합도 minScore (이하 자동 제거) */
  minScore: number
  /** 기본 bulk 우선순위 (낮을수록 우선, 1=최우선) */
  bulkPriority: number
  /** 라이선스 — UI 표시 + analyze 단계 입력 */
  license: string
  /** attribution 의무 여부 (학술 인용 등) */
  attributionRequired: boolean
  /** 강점 토픽 도메인 */
  topicDomain: ReadonlyArray<string>
  /** 문체 특성 (학습자에게 가시화) */
  styleGuide: string
  /** 소스내 feed 비중 (균등 X — 학습 적합도 차이 반영) */
  preferredFeedMix: ReadonlyArray<{ feedId: string; weight: number }>
}

/**
 * 소스별 spec — 학습 친화도 · 라이선스 · 토픽 · 우선순위 종합.
 *
 * 설계 근거:
 *  · VOA = U.S. federal government Learning English → 학습 적합 최우선, PD
 *  · NASA = PD, 천문·우주 흥미 매력 ↑, APOD 시각 자료
 *  · NIH = PD 의학·건강, MedlinePlus consumer-facing
 *  · Simple Wikipedia = A2-B1 통제 어휘, CC-BY-SA
 *  · Wikinews = CC-BY 시사 (현재 거의 비활성)
 *  · The Conversation = CC-BY-ND 학자 논증문, display_only
 */
export const SOURCE_SPECS: Record<SourceKey, SourceSpec> = {
  voa: {
    targetLevels: ['beginner', 'intermediate'],
    targetCefr: { min: 'A2', max: 'B2' },
    maxItemsPerBatch: 30,        // 6 feeds × ~15 → 30 cap (P2: +american-stories +health-lifestyle)
    minScore: 0.40,
    bulkPriority: 1,             // 학습 친화 최우선
    license: 'PD-Government',
    attributionRequired: false,  // VOA = U.S. federal → 인용 자유
    topicDomain: ['news', 'idioms', 'science', 'culture', 'language-learning', 'narrative', 'health'],
    styleGuide: '학습자 친화 단순 문체 · CEFR 1-3 등급 명시 콘텐츠',
    // P2 — 6 feed 재분배 (합 1.00). register gap 보강 feed(american/health)에 실질 비중.
    preferredFeedMix: [
      { feedId: 'as-it-is', weight: 0.22 },
      { feedId: 'lets-learn-english', weight: 0.22 },      // L1 - 입문 강조
      { feedId: 'science-technology', weight: 0.16 },
      { feedId: 'american-stories', weight: 0.16 },        // 서사 register gap
      { feedId: 'words-and-their-stories', weight: 0.12 }, // idiom 학습
      { feedId: 'health-lifestyle', weight: 0.12 },        // 설명문 register gap
    ],
  },
  nasa: {
    targetLevels: ['intermediate'],
    targetCefr: { min: 'B1', max: 'C1' },
    maxItemsPerBatch: 24,        // 3 feeds × ~12-15 → 24 cap
    minScore: 0.45,
    bulkPriority: 2,             // 학습 친화 ↑ (시각 매력 + 흥미)
    license: 'PD-Government',
    attributionRequired: false,  // 권장이지만 법적 의무 X
    topicDomain: ['astronomy', 'space', 'science', 'engineering'],
    styleGuide: '뉴스 기사 + 천문 일사진 (시각 자료 풍부 · 학습자 호기심 자극)',
    preferredFeedMix: [
      { feedId: 'apod', weight: 0.50 },   // 천문 사진 - 학습자 흥미 최고
      { feedId: 'news', weight: 0.30 },
      { feedId: 'iotd', weight: 0.20 },
    ],
  },
  nih: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B2', max: 'C1' },
    maxItemsPerBatch: 18,        // 3 feeds × ~10-12 → 18 cap
    minScore: 0.45,
    bulkPriority: 3,
    license: 'PD-Government',
    attributionRequired: false,
    topicDomain: ['health', 'medical', 'biomedical-research', 'public-health'],
    styleGuide: '의학·건강 뉴스 (MedlinePlus = consumer-facing, 그 외 전문)',
    preferredFeedMix: [
      { feedId: 'medlineplus', weight: 0.60 },   // 환자친화 · 학습 적합 ↑
      { feedId: 'directors-blog', weight: 0.25 },
      { feedId: 'news', weight: 0.15 },           // 현재 403 차단 - 백업
    ],
  },
  // v06.69 — arXiv SOURCE_SPECS 제거 (소스 자체가 플랫폼에서 삭제됨).
  // v06.66 — Wikinews: 시사 뉴스, CC-BY-2.5, B1-B2 적합
  wikinews: {
    targetLevels: ['intermediate'],
    targetCefr: { min: 'B1', max: 'B2' },
    maxItemsPerBatch: 24,
    minScore: 0.40,
    bulkPriority: 5,
    license: 'CC-BY-2.5',
    attributionRequired: true,   // CC-BY — Wikinews contributors 인용
    topicDomain: ['news', 'politics', 'world', 'culture'],
    styleGuide: '시사 뉴스 (Wikipedia 자매 프로젝트, neutral POV)',
    preferredFeedMix: [
      { feedId: 'latest', weight: 1.00 },
    ],
  },
  // v06.66 — The Conversation: 학자 논증문, CC-BY-ND (display_only), B2-C1, CSAT 최난이도 유사
  the_conversation: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B2', max: 'C1' },
    maxItemsPerBatch: 20,
    minScore: 0.45,
    bulkPriority: 6,
    license: 'CC-BY-ND-4.0',
    attributionRequired: true,
    topicDomain: ['analysis', 'science', 'politics', 'economy', 'culture'],
    styleGuide: '학자 논증문 (CSAT 최난이도 지문과 최유사) · 본문 verbatim only',
    preferredFeedMix: [
      { feedId: 'all', weight: 1.00 },
    ],
  },
  // v06.66 — Simple Wikipedia: A2-B1 통제 어휘, CC-BY-SA, MediaWiki API categorymembers
  simple_wikipedia: {
    targetLevels: ['beginner', 'intermediate'],
    targetCefr: { min: 'A2', max: 'B1' },
    maxItemsPerBatch: 30,
    minScore: 0.40,
    bulkPriority: 7,
    license: 'CC-BY-SA-4.0',
    attributionRequired: true,
    topicDomain: ['reference', 'science', 'history', 'culture', 'biology'],
    styleGuide: 'Simple English 통제 어휘 (Basic English 850 단어 권장) · 학습 친화 ↑',
    preferredFeedMix: [
      { feedId: 'very-good', weight: 0.60 },     // Very good articles 카테고리
      { feedId: 'good', weight: 0.40 },          // Good articles 카테고리
    ],
  },
  // T-2 — Our World in Data: 데이터 기반 논증문, CC-BY 4.0 (파생 허용 → 단어세트 발행),
  //   B2-C1, CSAT 지문 유사. argumentative register 를 발행 가능 콘텐츠로 보강.
  owid: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B2', max: 'C1' },
    maxItemsPerBatch: 15,
    minScore: 0.42,
    bulkPriority: 6,
    license: 'CC-BY-4.0',
    attributionRequired: true,        // CC-BY — OWID 저자·출처 인용
    topicDomain: ['data', 'economics', 'global-development', 'health', 'environment', 'analysis'],
    styleGuide: '데이터 기반 논증문 (연구·글로벌 지표) · CSAT 지문 유사 · 파생 허용(CC-BY)',
    preferredFeedMix: [
      { feedId: 'all', weight: 1.00 },
    ],
  },
  // CIA World Factbook: 국가 개요 reference 참고문, PD(파생 자유 → 발행 허용), B1-B2.
  //   reference register 매트릭스 빈칸 보강.
  factbook: {
    targetLevels: ['intermediate'],
    targetCefr: { min: 'B1', max: 'B2' },
    maxItemsPerBatch: 30,
    minScore: 0.40,
    bulkPriority: 8,
    license: 'Public Domain (US Government)',
    attributionRequired: false,       // PD US Gov — 인용 자유
    topicDomain: ['reference', 'geography', 'countries', 'history', 'politics'],
    styleGuide: '국가 개요(배경) 참고문 · reference register · CSAT 설명/참고 지문 유형',
    preferredFeedMix: [
      { feedId: 'all', weight: 1.00 },
    ],
  },
  // eLife digest: 편집자 저작 plain-language 과학 요약, CC-BY(파생 허용), B2-C1. expository 과학.
  elife: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B2', max: 'C1' },
    maxItemsPerBatch: 20,
    minScore: 0.42,
    bulkPriority: 4,
    license: 'CC-BY-4.0',
    attributionRequired: true,        // CC-BY — eLife 저자·출처 인용
    topicDomain: ['science', 'biology', 'medicine', 'neuroscience', 'genetics', 'ecology'],
    styleGuide: '편집자 저작 plain-language 연구 요약 (인간저작 균질 산문) · 최신 생명과학',
    preferredFeedMix: [
      { feedId: 'all', weight: 1.00 },
    ],
  },
  // English Wikipedia 정규: FA/GA 고급 백과, CC-BY-SA(파생 허용), B2-C1. 광범위 주제.
  wikipedia: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B2', max: 'C1' },
    maxItemsPerBatch: 30,
    minScore: 0.40,
    bulkPriority: 7,
    license: 'CC-BY-SA-4.0',
    attributionRequired: true,
    topicDomain: ['reference', 'science', 'history', 'culture', 'biography', 'geography'],
    styleGuide: '정규 백과 (FA/GA 검수분) · 광범위 주제 · B2-C1 고급 다독 (Simple 대비 심화)',
    preferredFeedMix: [
      { feedId: 'featured', weight: 0.55 },
      { feedId: 'good', weight: 0.45 },
    ],
  },
  // Futurity: 대학 컨소시엄이 CC BY 4.0 으로 개방하는 연구 기사. 원문이 논문인 소재를
  //   대학 공보가 기자용으로 풀어 쓴 것 — 수능 지문의 소재-문체 조합에 가장 가깝다.
  //   ⚠️ 라이선스 근거는 **기사 페이지**에 있다. about 페이지에는 "All rights reserved"(사이트 크롬).
  futurity: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B1', max: 'B2' },
    maxItemsPerBatch: 20,
    minScore: 0.40,
    bulkPriority: 3,
    license: 'CC-BY-4.0',
    attributionRequired: true,
    topicDomain: ['science', 'health', 'psychology', 'society', 'technology', 'research'],
    styleGuide: '대학 공보의 연구 소개 기사 (B1-B2) · 학술 소재를 일반 독자용으로 재서술',
    preferredFeedMix: [{ feedId: 'all', weight: 1.00 }],
  },
  // Frontiers for Young Minds: 8~15세 심사 과학지. **중3 칸을 메우는 유일한 후보**다 —
  //   실측 FK 중앙 10.55 · 초록 89~158어로 창 적중 100% · 초록이 곧 완결된 한 편이라 발췌가 없다.
  frym: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B1', max: 'B2' },
    maxItemsPerBatch: 24,
    minScore: 0.35,
    bulkPriority: 2,
    // ⚠️ 표기는 다수값이고 **정본은 글마다의 Crossref `license[].URL`** 이다.
    //   어댑터가 글에서 못 읽으면 넣지 않는다 — 학술지 단위로 뭉뚱그리면 예외를 못 본다.
    license: 'CC-BY-4.0',
    attributionRequired: true,
    topicDomain: ['science', 'biology', 'earth', 'astronomy', 'health', 'technology'],
    styleGuide: '어린이 심사위원이 읽은 논문 요약 (B1-B2) · 물음으로 시작해 답으로 끝난다',
    preferredFeedMix: [
      { feedId: 'recent', weight: 0.6 },
      { feedId: 'cited', weight: 0.4 },
    ],
  },
  // NOAA Ocean Facts: 한 물음에 한 편. **실측 213~753어 · FK 중앙 11.4 로 중3 이상**이다.
  ocean_facts: {
    // ⚠️ 처음엔 A2-B1·beginner 로 적었다 — tsunami 한 쪽(112어)만 보고 정한 값이었다.
    //   8쪽을 재 보니 213~753어 · FK 9.5~13.9(중앙 11.4) · 교육과정 밖 32~54% 로
    //   **중3 이상**이었다. 표본 하나로 소스를 판정하면 이렇게 틀린다.
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B1', max: 'B2' },
    maxItemsPerBatch: 24,
    minScore: 0.3,
    bulkPriority: 2,
    license: 'PD-Government',
    attributionRequired: true,
    topicDomain: ['ocean', 'weather', 'earth', 'science'],
    styleGuide: '한 물음에 한 편인 바다·날씨 설명글 (B1-B2 · 실측 FK 중앙 11.4)',
    preferredFeedMix: [{ feedId: 'all', weight: 1.0 }],
  },
  // NASA Space Place: 난이도가 초·중 한가운데인 PD 설명글. 길이만 발췌하면 된다.
  space_place: {
    targetLevels: ['beginner', 'intermediate'],
    targetCefr: { min: 'A2', max: 'B1' },
    maxItemsPerBatch: 24,
    minScore: 0.3,
    bulkPriority: 2,
    license: 'PD-Government',
    attributionRequired: true, // PD 라 의무는 아니지만 출처를 밝힌다(원문 축 B1)
    topicDomain: ['space', 'earth', 'science', 'astronomy'],
    styleGuide: '어린이·청소년용 우주 설명글 (A2-B1) · 문장 13어로 시중 쥅1 교재와 같다',
    preferredFeedMix: [{ feedId: 'all', weight: 1.0 }],
  },
  // StoryWeaver: 초·중 이야기. **register 구멍을 메우려고 넣는다.**
  storyweaver: {
    targetLevels: ['beginner'],
    targetCefr: { min: 'A1', max: 'A2' },
    maxItemsPerBatch: 24,
    minScore: 0.30, // 발행일도 설명도 없는 그림책이라 점수가 구조적으로 낮다
    bulkPriority: 2,
    // 책마다 다르다 — 여기 적힌 것은 다수이고, 정본은 **책 뒷장의 표시**다.
    //   어댑터가 못 읽으면 restricted 로 떨어뜨린다.
    license: 'CC-BY-4.0',
    attributionRequired: true,
    topicDomain: ['story', 'family', 'school', 'animals', 'everyday'],
    styleGuide: '그림책 서사 (A1-A2) · 영어가 제2언어인 독자를 상정하고 쓰였다',
    preferredFeedMix: [
      { feedId: 'level-1', weight: 0.75 }, // 적중 초창 49% · 중창 69%
      { feedId: 'level-2', weight: 0.25 }, // 적중 중창 14% — 적지만 0은 아니다
    ],
  },
  // PLOS: CC-BY 오픈 학술 논문, C1-C2 심화(S4 킬러급). abstract+본문 산문(methods/refs 스트립).
  // Europe PMC — **라이선스가 질의 파라미터인 유일한 공급선.**
  //   `LICENSE:"cc by" AND LANG:"eng" AND IN_EPMC:y` 로 서버가 걸러 주므로 DOAB 처럼
  //   편당 판정을 만들 필요가 없고, 본문도 /{PMCID}/fullTextXML 로 바로 나온다.
  //   실측 2026-09-13: CC BY×영어×전문보유 5,218,944편 · review 618,178편 · 수확률 97.5%.
  //   피드가 소재축으로 갈려 있다 — 하나로 두면 생의학이 전부 차지한다(모집단이 그렇다).
  europe_pmc: {
    targetLevels: ['advanced'],
    targetCefr: { min: 'C1', max: 'C2' },
    maxItemsPerBatch: 20,
    minScore: 0.40,
    bulkPriority: 3,        // 변형 가능 논증 공급선 — PLOS 단일 의존을 푸는 자리
    license: 'CC-BY-4.0',
    attributionRequired: true,
    topicDomain: ['science', 'psychology', 'education', 'environment', 'society', 'medicine'],
    styleGuide: 'CC BY 리뷰 논문 서론 (주장 + 근거 + 반론) · 기출 논증문과 구조가 가장 가깝다',
    preferredFeedMix: [
      { feedId: 'review', weight: 0.36 },
      { feedId: 'psychology', weight: 0.20 },   // 수능 최빈출 소재
      { feedId: 'education', weight: 0.18 },
      { feedId: 'society', weight: 0.14 },
      { feedId: 'environment', weight: 0.12 },
    ],
  },
  // ── 확보 원문 4곳 (2026-09-23) ──────────────────────────────────────
  // 소재 분포는 **확보 94편의 실측**이다(추정이 아니다):
  //   경제 20 · 사회 18 · 교육 13 · 문화 8 · 철학 8 · 심리 7 · 역사 6 ·
  //   과학 4 · 예술 3 · 기술 3 · 환경 3 · 인류 1
  // `preferredFeedMix` 는 비운다 — 넷 다 **피드가 없고** 목록 API 로 받는다.
  olh: {
    targetLevels: ['advanced'],
    targetCefr: { min: 'C1', max: 'C2' },
    maxItemsPerBatch: 50,
    minScore: 0.40,
    bulkPriority: 3,
    license: 'CC BY 4.0',
    attributionRequired: true,
    topicDomain: ['humanities', 'culture', 'philosophy', 'history', 'art', 'society'],
    styleGuide: '인문 학술 본문 · 정제 후 산문 99.8% 잔존(넷 중 최고) · 장문 토막 편당 28',
    // ⚠ **전권보유 8.3% 가 섞여 있다.** 편당 필터가 필수다. 그리고 `short_name` 이
    //   `censes/by/4.0/` 로 잘린 편이 30편 중 6편이고 그중 하나는 `name` 마저
    //   "Imported License" 다 — **`url` 을 함께 보지 않으면 CC BY 를 놓친다.**
    preferredFeedMix: [],
  },
  econstor: {
    targetLevels: ['advanced'],
    targetCefr: { min: 'C1', max: 'C2' },
    maxItemsPerBatch: 100,
    minScore: 0.40,
    bulkPriority: 4,
    // ⚠ **CC 전용 문서가 0편이다**(표본 30편 전수 확인). EconStor 표준 이용약관이
    //   **항상 병기**되고 CC 는 그 위에 더 붙는 것이다(30편 중 17편). 재배포형
    //   활용은 그 병기분에 한정해 봐야 한다 — 「CC 25.9%」를 그대로 쓰면 안 된다.
    //
    // 그래서 여기 적는 값은 **우리가 실제로 적재하는 것**의 라이선스다 —
    // 처음엔 `'EconStor Terms of Use'` 로 적었고 `source-policy.test.ts` 의
    // 「SOURCE_SPECS 에 restricted 등급 소스가 없다」가 그것을 잡았다. **테스트가 옳았다.**
    // 고친 것은 테스트가 아니라 적재 범위다 — `source-doc-import.mjs` 가 행마다
    // 개작 허용 라이선스를 확인하고 NC·ND·라이선스 없음을 넣지 않는다
    // (확보 27편 중 **13편이 그렇게 빠진다**). 그 나머지가 CC BY 다.
    license: 'CC BY 4.0',
    attributionRequired: true,
    topicDomain: ['economy', 'society', 'education', 'psychology', 'environment'],
    styleGuide: '경제·사회 워킹페이퍼 본문 · 장문 토막 편당 21 · 방법·표 절은 정제 대상',
    preferredFeedMix: [],
  },
  scielo: {
    targetLevels: ['advanced'],
    targetCefr: { min: 'B2', max: 'C1' },
    maxItemsPerBatch: 50,
    minScore: 0.42,
    bulkPriority: 3,
    // ⚠ **편당 라이선스 필드가 없다** — 기사 객체에 없고 저널 객체(`title.v541`)에만
    //   있다(기사 30편 0/30 확인). 저널 350개 중 **41개가 BY-NC-ND**(개작 금지)라
    //   문장 절단·재조합을 쓰려면 `v541` 로 **저널 단위 제외**가 필요하다.
    license: 'CC BY 4.0',
    attributionRequired: true,
    topicDomain: ['society', 'education', 'economy', 'culture', 'history', 'environment'],
    styleGuide: '남아공 인문사회 학술 본문 · 확보율 100%(30/30) · 장문 토막 편당 16',
    preferredFeedMix: [],
  },
  openalex: {
    targetLevels: ['advanced'],
    targetCefr: { min: 'C1', max: 'C2' },
    maxItemsPerBatch: 200,
    minScore: 0.44,        // 넷 중 확보율 최저(59%) — 문턱을 높인다
    bulkPriority: 5,
    license: 'CC BY 4.0',  // 질의 필터가 곧 라이선스다(`best_oa_location.license:cc-by`)
    attributionRequired: true,
    topicDomain: ['art', 'humanities', 'culture', 'history', 'philosophy', 'society'],
    styleGuide: '예술·인문 OA 본문 · 막힌 예술 칸을 겨냥한다 · 장문 토막 편당 16',
    // ⚠ **적재 전 게이트가 셋 필요하다** — 전부 실측이다:
    //   ① 스팸 6.0% — IT 자격시험 덤프 판매글이 CC-BY `article` 로 색인돼 있다
    //   ② 본문 비영어 18~30% — 제목·초록만 영어인 논문이 많다. 초록 기준(0.5%)의
    //      40~60배다. 라틴문자 비율로는 독일어·폴란드어를 못 거른다 → 기능어 비율
    //   ③ 초록 null·10어 미만 10.8%
    preferredFeedMix: [],
  },
  // ── 소스GET 3차 (2026-09-25) ────────────────────────────────────────
  // 라이선스는 **행마다** 읽는다 — 여기 적힌 것은 다수값이다. NC 로 읽힌 행은
  // 적재기(scripts/csat/source-get/import.mjs)가 그 표기를 그대로 남겨 restricted 로 떨어진다.
  global_voices: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B2', max: 'C1' },
    maxItemsPerBatch: 20,
    minScore: 0.40,
    bulkPriority: 4,
    license: 'CC BY 3.0',  // 글마다 푸터 `rel=license` 실측 20/20
    attributionRequired: true,
    topicDomain: ['society', 'culture', 'economy', 'environment', 'technology'],
    styleGuide: '세계 시민기자 국제·사회 기사 · 중앙 1,330어(절단 대상) · 맥락 의존 44% 주의',
    preferredFeedMix: [],
  },
  global_storybooks: {
    targetLevels: ['beginner'],
    targetCefr: { min: 'A1', max: 'A2' },
    maxItemsPerBatch: 40,
    minScore: 0.30,
    bulkPriority: 2,
    license: 'CC BY 4.0',  // African Storybook 원작 표기를 따른다 · NC 3/20
    attributionRequired: true,
    topicDomain: ['story', 'family', 'animals', 'everyday'],
    styleGuide: '초등 그림책 서사 · 중앙 123어 · 레벨 필드 없음(African Storybook 과 본문 겹침)',
    preferredFeedMix: [],
  },
  gdl: {
    targetLevels: ['beginner'],
    targetCefr: { min: 'A1', max: 'A2' },
    maxItemsPerBatch: 20,
    minScore: 0.30,
    bulkPriority: 3,
    license: 'CC BY 4.0',  // 책마다 cc-by-4-0 · cc-by-nc-4-0 · cc-by-sa-4-0
    attributionRequired: true,
    topicDomain: ['story', 'school', 'animals', 'everyday'],
    styleGuide: '초등 그림책 · 중앙 460어 · 토픽 태그에 읽기 수준(level-1~4·emergent) · StoryWeaver·Let\'s Read 와 중복',
    preferredFeedMix: [],
  },
  // ── 소스GET 4차 (2026-09-25) ────────────────────────────────────────
  eia_kids: {
    targetLevels: ['beginner', 'intermediate'],
    targetCefr: { min: 'A2', max: 'B1' },
    maxItemsPerBatch: 70,
    minScore: 0.35,
    bulkPriority: 3,
    license: 'Public Domain',  // eia.gov/about/copyrights_reuse.php
    attributionRequired: false,
    topicDomain: ['science', 'environment', 'technology', 'history'],
    styleGuide: '어린이용 에너지 설명문 · 중앙 345어 · 과학자 전기 ~30편',
    preferredFeedMix: [],
  },
  nih_news_in_health: {
    targetLevels: ['intermediate'],
    targetCefr: { min: 'B1', max: 'B2' },
    maxItemsPerBatch: 100,
    minScore: 0.38,
    bulkPriority: 3,
    license: 'Public Domain',  // 기사 바닥글 「Our material is not copyrighted」 — 사진은 제외
    attributionRequired: true,  // 출처 표기 요청
    topicDomain: ['health', 'science', 'psychology', 'everyday'],
    styleGuide: '일반인용 건강 설명문(NIH 월간) · 중앙 531어 · Wise Choices 상자 373편',
    preferredFeedMix: [],
  },
  plos: {
    targetLevels: ['advanced'],
    targetCefr: { min: 'C1', max: 'C2' },
    maxItemsPerBatch: 15,
    minScore: 0.40,
    bulkPriority: 9,
    license: 'CC-BY-4.0',
    attributionRequired: true,
    topicDomain: ['science', 'biology', 'medicine', 'research', 'genetics'],
    styleGuide: 'CC-BY 오픈 학술 논문 산문 (C1-C2) · S4 킬러급 심화 다독 (methods/refs 제외)',
    // essay 쪽에 무게를 더 준다 — 논증문은 이 소스 말고 CC BY 공급선이 없고,
    // 연구논문(recent)은 이미 재고가 쌓여 있다(실측 2026-08-21: plos 15편 → 546문항).
    preferredFeedMix: [
      { feedId: 'essay', weight: 0.60 },
      { feedId: 'recent', weight: 0.40 },
    ],
  },
  // Wikivoyage: 여행 목적지 가이드, CC-BY-SA(파생 허용), B1-B2. reference 밴드 보강(흥미↑).
  wikivoyage: {
    targetLevels: ['beginner', 'intermediate'],
    targetCefr: { min: 'B1', max: 'B2' },
    maxItemsPerBatch: 30,
    minScore: 0.40,
    bulkPriority: 8,
    license: 'CC-BY-SA-4.0',
    attributionRequired: true,
    topicDomain: ['travel', 'geography', 'culture', 'reference', 'cities'],
    styleGuide: '여행 목적지 가이드 (Star/Guide 검수분) · B1-B2 실용 산문 · reference (흥미·실용)',
    preferredFeedMix: [
      { feedId: 'star', weight: 0.5 },
      { feedId: 'guide', weight: 0.5 },
    ],
  },
  // USGS: 지구과학·자연재해 과학 저널리즘, PD(US Gov → 발행 허용 · 인용 자유), B2.
  //   신규 도메인(지진·화산·허리케인·광물) — NASA(우주)·NIH(건강)과 구별. expository 보강.
  usgs: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B2', max: 'C1' },
    maxItemsPerBatch: 24,
    minScore: 0.42,
    bulkPriority: 5,
    license: 'Public Domain (US Government)',
    attributionRequired: false,       // PD US Gov — 인용 자유
    topicDomain: ['earth-science', 'natural-hazards', 'geology', 'environment', 'science'],
    styleGuide: '지구과학·자연재해 과학 저널리즘 (접근형 설명문) · 지진·화산·허리케인·광물 · PD',
    preferredFeedMix: [
      { feedId: 'featured', weight: 0.65 },   // 장문 featured stories
      { feedId: 'snippets', weight: 0.35 },   // 단문 science snippets
    ],
  },
  // NOAA Climate.gov: 기후과학 explainer, PD(US Gov → 발행 허용 · 인용 자유), B2-C1.
  //   신규 도메인 climate-science(대기 CO₂·해양 열용량·온난화·빙하) — CSAT 최빈출 주제.
  //   USGS(지질·재해)·NASA(우주)와 구별. expository 보강.
  noaa: {
    targetLevels: ['intermediate', 'advanced'],
    targetCefr: { min: 'B2', max: 'C1' },
    maxItemsPerBatch: 24,
    minScore: 0.40,
    bulkPriority: 5,
    license: 'Public Domain (US Government)',
    attributionRequired: false,       // PD US Gov — 인용 자유
    topicDomain: ['climate-science', 'environment', 'atmosphere', 'ocean', 'science'],
    styleGuide: '기후과학 explainer (접근형 설명문) · 대기 CO₂·해양·온난화·빙하 · CSAT 최빈출 · PD',
    // ⚠️ `applySourceLevelCap` 은 **여기 없는 feed 에 quota 0 을 준다** — 목록에 빠지면
    //   `NOAA_FEEDS` 에 배선해도 대량 GET 에서 한 편도 안 뽑힌다(오류 없이 사라진다).
    //   2026-09-07 에 피드가 2 → 8 이 됐으므로 여기도 8개다. floor(24×weight) 가 전부 ≥1 이도록 배분.
    preferredFeedMix: [
      { feedId: 'understanding-climate', weight: 0.22 }, // 기후 explainer (285편)
      { feedId: 'event-tracker', weight: 0.17 },         // 개별 기후사건 해설 (222편)
      { feedId: 'features', weight: 0.13 },              // 기후 피처 기사 (124편)
      { feedId: 'blogs-enso', weight: 0.13 },            // ENSO 블로그 — 엘니뇨/라니냐 정기 해설
      { feedId: 'blogs-beyond-data', weight: 0.09 },     // Beyond the Data — 관측 데이터 읽는 법
      { feedId: 'blogs-polar-vortex', weight: 0.09 },    // Polar Vortex 블로그 — 겨울 극와류
      { feedId: 'climate-qa', weight: 0.09 },            // 독자 질문 1문 1답 (47편)
      { feedId: 'climate-case-studies', weight: 0.08 },  // 지역 기후적응 사례 (28편)
    ],
  },
  // ACP §20 — 사실 재저작. 남의 본문이 아니라 우리가 쓴 글이다.
  //   license 문자열이 'CC0' 로 시작해야 acp_classify_license·licenseClassOf 가 둘 다 cc0 로
  //   판정하고, 그 결과 copyright_safe_in_kr=true · display_only=false 가 자동으로 찍힌다.
  //   attribution 은 면제 — 원저작자가 없다. 다만 **사실 출처 목록은 화면에 남긴다**
  //   (법적 의무가 아니라 학습자의 검증 수단이다).
  original: {
    targetLevels: ['beginner', 'intermediate'],
    targetCefr: { min: 'A2', max: 'B2' },   // 같은 취재로 A2판·B1판을 뽑는다
    maxItemsPerBatch: 0,                    // 대량 GET 대상 아님 (발주 단위로 만든다)
    minScore: 0,
    bulkPriority: 99,
    license: 'CC0-1.0 (Vocaflow Original)',
    attributionRequired: false,
    topicDomain: ['news', 'society', 'science', 'health', 'environment', 'education', 'work'],
    styleGuide: '사실 기반 자체 저작 — 발주 셀(register×CEFR) 규격에 맞춰 새로 쓴 글 · 원문 표현 미사용',
    preferredFeedMix: [{ feedId: 'compose', weight: 1.0 }],
  },
}

/**
 * 학습자 수준별 소스 추천 순위.
 *
 *  · beginner    (A1-A2): VOA 압도적 + Simple Wikipedia, NASA 일부 가능
 *  · intermediate(B1-B2): VOA + Simple Wikipedia + NASA + Wikinews + NIH
 *  · advanced    (C1+):    The Conversation 우선, NIH/NASA 보조, VOA 너무 쉬움
 *
 * BulkArticlesTab 에서 학습자 수준 선택 시 이 순서로 소스 자동 재정렬.
 */
export const SOURCE_RANKINGS_BY_LEVEL: Record<LearnerLevel, ReadonlyArray<SourceKey>> = {
  beginner:     ['storyweaver', 'space_place', 'voa', 'simple_wikipedia', 'wikivoyage', 'nasa', 'wikinews', 'factbook', 'nih', 'the_conversation'],
  intermediate: ['frym', 'ocean_facts', 'voa', 'simple_wikipedia', 'futurity', 'wikivoyage', 'factbook', 'nasa', 'usgs', 'noaa', 'wikinews', 'nih', 'elife', 'wikipedia', 'owid', 'the_conversation'],
  advanced:     ['the_conversation', 'owid', 'elife', 'plos', 'wikipedia', 'futurity', 'nih', 'nasa', 'usgs', 'noaa', 'wikinews', 'factbook', 'voa', 'simple_wikipedia'],
}

/**
 * 소스 spec 가져오기 — UI 표시용
 */
export function getSourceSpec(source: SourceKey): SourceSpec {
  return SOURCE_SPECS[source]
}

// ═══════════════════════════════════════════════════════════════════
// ARTICLE REGISTER (글 유형) — feed-level 우선, source 기본값 폴백.
// ─────────────────────────────────────────────────────────────────
// dev-process 의 register 태깅 단일 출처. 소스 단위 오분류 교정:
//   VOA 는 피드마다 글 유형이 달라(news/narrative/expository) 소스 단위 'news' 는 틀림.
//   american-stories·lets-learn-english = narrative(서사 register 공백 보강),
//   science-technology·health-lifestyle·words-and-their-stories = expository.
// ═══════════════════════════════════════════════════════════════════

/** feed(`source:feedId`) → register override. 없는 feed 는 SOURCE_REGISTER_DEFAULT 폴백. */
export const FEED_REGISTER: Record<string, string> = {
  // ⚠️ 2026-08-20 정정 — 'narrative' 가 아니다. z/952 를 Anna 연속 드라마로 알았으나
  //   실제 내용은 일반 피처다(Ice Ages · Goodyear Blimp · Golden Gate Bridge).
  //   서사로 두면 학습자에게 이야기글로 안내되는데 설명문이 나온다.
  'voa:lets-learn-english': 'expository', // Lessons of the Day — 종합 피처 (z/952)
  'voa:american-stories': 'narrative', // 고전 단편 각색 (서사)
  'voa:words-and-their-stories': 'expository', // 관용구 어원 설명
  'voa:science-technology': 'expository', // 과학·기술 설명
  'voa:health-lifestyle': 'expository', // 건강·생활 설명
  'voa:education': 'expository', // 교육 뉴스·유학 피처 (2026-08-19 추가)
  'voa:arts-culture': 'expository', // 음악·대중문화 주간 (2026-08-19 추가)
  // /radio/programs 인덱스 발굴분 (2026-08-20). 본문 어수까지 재고 넣은 5개.
  'voa:everyday-grammar': 'expository', // 문법 설명
  'voa:ask-a-teacher': 'expository', // 학습자 질문 답변
  'voa:education-tips': 'expository', // 학습법 안내
  'voa:all-about-america': 'expository', // 미국 생활·문화 설명
  'voa:us-history': 'narrative', // 역사 서사 — 사건을 이야기로 푼다
  // voa:as-it-is = 시사 → source 기본값('news')

  // ── 사이트맵 수확분의 옛 코너 (2026-09-07) ──────────────────────────
  // RSS 는 아카이브의 1.4% 만 보여 줬고, 나머지 98.6% 에는 **지금 없어진 코너**가 산다.
  //   여기 없으면 전부 소스 기본값 `news` 로 떨어진다 — 인물 전기가 시사로 안내된다.
  // 코너명은 JSON-LD `articleSection`, 그게 비면 제목 앞머리(`THIS IS AMERICA - …`)에서 온다.
  'voa:explorations': 'expository', // 과학·탐사 특집 (Space Digest 등)
  'voa:education-report': 'expository', // 옛 Education Report
  'voa:health-report': 'expository', // 옛 Health Report
  'voa:economics-report': 'expository', // 옛 Economics Report
  'voa:agriculture-report': 'expository', // 옛 Agriculture Report
  'voa:development-report': 'expository', // 옛 Development Report
  'voa:science-in-the-news': 'expository', // 옛 Science in the News
  'voa:environment-and-science': 'expository', // Environment & Science
  'voa:this-is-america': 'expository', // 미국 사회·문화 해설
  'voa:people-in-america': 'narrative', // 인물 전기 — **서사다**(news 로 떨어지면 안 된다)
  'voa:american-mosaic': 'expository', // 대중문화 주간지
  'voa:what-s-trending-today': 'news', // 화제 뉴스 — 소스 기본값과 같지만 명시해 둔다
  // 'voa:in-the-news' 는 이름 그대로 시사다 → 소스 기본값('news')
  // 'voa:voa-unsectioned' 는 코너를 못 읽은 자리다 → 기본값. **코너를 늘려 이 칸을 줄인다.**

  // PLOS 논증 지면 (2026-08-21). 소스 기본값은 'expository'(연구논문)지만
  // Essay·Perspective·Opinion 은 주장하는 글이다. 이 한 줄이 논증문 재고 0 을 푼다 —
  // 나머지 논증 후보는 전부 ND/NC 라 붙여도 display_only 로 죽는다.
  'plos:essay': 'argumentative',
}

/** source → register 기본값 (feed override 없을 때). */
export const SOURCE_REGISTER_DEFAULT: Record<string, string> = {
  // ⚠️ **선언값이다.** register 는 본문을 보지 않는다 — 실제 논증 밀도는
  //   `textbook/register-signal.ts` 가 재고, 기출 중앙 5.33/1,000어 를 눈금으로 쓴다.
  //   리뷰 논문은 주장·근거·반론 구조라 기본값을 argumentative 로 둔다.
  europe_pmc: 'argumentative',
  // ── 확보 원문 4곳 (2026-09-23) ──────────────────────────────────────
  // ⚠ **이 표를 빠뜨리면 조용히 `?? 'expository'` 로 떨어진다.** `Record<string, string>`
  //   이라 TS 가 안 잡는다 — gutenberg 23,618편이 그렇게 빠져 narrative 50% 를
  //   expository 로 세고 있었다. 그래서 새 원천은 **여기부터** 적는다.
  // 값은 읽기 판정의 실측 근거다: 확보 94편 중 74편(79%)이 장문 창을 내고,
  // 판정자들이 「논증 대목이 있다」를 keep 의 주 근거로 썼다.
  olh: 'argumentative',
  econstor: 'argumentative',
  scielo: 'argumentative',
  openalex: 'argumentative',
  global_voices: 'news',
  global_storybooks: 'narrative',
  gdl: 'narrative',
  eia_kids: 'expository',
  nih_news_in_health: 'expository',
  voa: 'news',
  nasa: 'expository',
  nih: 'expository',
  medlineplus: 'expository',
  simple_wikipedia: 'expository',
  the_conversation: 'argumentative',
  wikinews: 'news',
  owid: 'argumentative',
  factbook: 'reference',
  elife: 'expository', // 편집자 저작 과학 요약 (설명문)
  wikipedia: 'expository', // 정규 백과 (설명문)
  plos: 'expository', // 학술 논문 산문 (설명문)
  wikivoyage: 'reference', // 여행 목적지 가이드 (참고 — Factbook 동류)
  usgs: 'expository', // 지구과학·자연재해 과학 저널리즘 (설명문)
  noaa: 'expository', // 기후과학 explainer (설명문)
  futurity: 'expository', // 대학 연구 소개 — 주장이 아니라 설명이다
  frym: 'expository', // 심사받은 과학 설명글
  ocean_facts: 'expository', // 바다·날씨 현상 설명글
  space_place: 'expository', // 우주 현상 설명글
  storyweaver: 'narrative', // 그림책 이야기 — 이 자리가 비어 있었다
  scp_wiki: 'narrative', // LCP 소싱 기사형(2026-12-05) — SCP 괴담은 허구 서사다(설명문 기본값이면 학습자에게 설명글로 안내된다)
  // ACP §20 — 재저작 기본은 시사. 발주가 다른 register 를 지정하면 dev-process 가 아니라
  //   composed_spec 이 권위이므로, 이 값은 발주 없이 들어온 경우의 안전 기본값이다.
  original: 'news',
}

/** (source, feedId) → register. feed override 우선 → source 기본값 → 'expository'. */
export function resolveArticleRegister(source: string, feedId?: string | null): string {
  if (feedId) {
    const r = FEED_REGISTER[`${source}:${feedId}`]
    if (r) return r
  }
  return SOURCE_REGISTER_DEFAULT[source] ?? 'expository'
}

/**
 * 학습자 수준에 맞는 소스 순서 반환 (BulkArticlesTab 자동 정렬용).
 *
 * 동시에 각 소스가 해당 학습자 수준에 fit 한지 (targetLevels 포함 여부) 도 표시.
 */
export function getSourceOrderForLevel(level: LearnerLevel): Array<{
  source: SourceKey
  isRecommended: boolean
  priority: number
}> {
  return SOURCE_RANKINGS_BY_LEVEL[level].map((source, i) => ({
    source,
    isRecommended: SOURCE_SPECS[source].targetLevels.includes(level),
    priority: i + 1,
  }))
}

/**
 * 소스 레벨 cap 적용 — bulk merge 후 같은 소스 그룹별로 호출.
 *
 *  1. 학습 적합도 score 내림차순 정렬
 *  2. 소스 minScore 이하 제거
 *  3. 소스 maxItemsPerBatch 까지만 유지
 *  4. 소스내 feed mix 비중에 따라 균등 분포 보장 (특정 feed 가 과점 방지)
 */
export function applySourceLevelCap<T extends { feed_id: string; score?: ArticleScore }>(
  items: T[],
  source: SourceKey,
): T[] {
  const spec = SOURCE_SPECS[source]

  // 1+2: minScore 필터 + score 내림차순
  const sorted = items
    .filter((it) => (it.score?.total ?? 0) >= spec.minScore)
    .sort((a, b) => (b.score?.total ?? 0) - (a.score?.total ?? 0))

  if (sorted.length <= spec.maxItemsPerBatch) {
    return sorted
  }

  // 4: feed mix 균등 분포 — preferredFeedMix 비중에 따라 각 feed 가 받을 quota 계산
  const feedQuotas = new Map<string, number>()
  let allocatedTotal = 0
  for (const m of spec.preferredFeedMix) {
    const q = Math.floor(spec.maxItemsPerBatch * m.weight)
    feedQuotas.set(m.feedId, q)
    allocatedTotal += q
  }
  // 남은 quota 는 첫 feed (최고 priority) 에 추가
  if (allocatedTotal < spec.maxItemsPerBatch && spec.preferredFeedMix.length > 0) {
    const first = spec.preferredFeedMix[0]!.feedId
    feedQuotas.set(first, (feedQuotas.get(first) ?? 0) + (spec.maxItemsPerBatch - allocatedTotal))
  }

  // greedy pick — 각 feed quota 채우며 score 내림차순으로 선택
  const taken = new Map<string, number>()
  const picked: T[] = []
  for (const it of sorted) {
    const usedInFeed = taken.get(it.feed_id) ?? 0
    const quota = feedQuotas.get(it.feed_id) ?? 0
    if (usedInFeed < quota) {
      picked.push(it)
      taken.set(it.feed_id, usedInFeed + 1)
    }
    if (picked.length >= spec.maxItemsPerBatch) break
  }

  // quota 가 못 채워서 부족하면 score 순으로 추가 (예: 한 feed 가 spec quota 보다 적은 항목 보유)
  if (picked.length < spec.maxItemsPerBatch) {
    const pickedKeys = new Set(picked)
    for (const it of sorted) {
      if (pickedKeys.has(it)) continue
      picked.push(it)
      if (picked.length >= spec.maxItemsPerBatch) break
    }
  }

  return picked
}

// ═══════════════════════════════════════════════════════════════════
// SOURCE POLICY (ACP §18 — 큐레이션 화면 + 학습자 화면 공유 분기 출처)
// ─────────────────────────────────────────────────────────────────
// VOA·The Conversation 등 소스별 차이를 "별도 화면 / if(source==='voa') 하드코딩"
// 대신 4개 정책 축으로 환원한다. 화면(admin 큐레이션 · 학습자 진입)은 이 정책만
// 읽어 분기하며, source 문자열로 직접 분기하지 않는다 (설계 위반).
//
// ⚠ 이 파일은 정책 "정의" 계층이다. 값은 가능한 한 위 기존 SSoT 에서 파생한다(drift 차단):
//     · supply       ← SOURCE_DEFAULT_SPEC[source].frozen   (frozen archive = recency 미적용)
//     · attribution  ← SOURCE_SPECS[source].attributionRequired
//     · derivation   ← license_class (cc_by_nd → display_only; DB 트리거와 동일 규칙)
//     · media        ← AUDIO_SOURCES (VOA 학습 정체성 = 100% audio; 유일한 신규 축)
//
// 소비 계층(컴포넌트)은 policy.* 만 읽는다. AUDIO_SOURCES 등 source 열거는 이 "정의"
// 계층에만 허용 — 컴포넌트가 source 문자열로 분기하면 중단.
//
// ⚠ 권위 분리: 정책은 "어떤 게이트를 보일지"(form)를 정한다. 실제 "통과/차단"(value)은
//   per-article row(display_only · audio_url · lexical_noise · attribution 4종)가 권위이며,
//   최종 권위는 DB 트리거다 (P4 — UI 는 표시만). 정책으로 게이트 유무를, row 로 결과를.
// ═══════════════════════════════════════════════════════════════════

/** 공급 모드 — static: frozen archive(recency 미적용, score 가 source·length 로 재분배).
 *  live: recency 반영. (값은 scoreArticleFit 의 frozen 분기가 이미 구현) */
export type SupplyMode = 'static' | 'live'
/** 매체 모드 — audio: 듣기 정체성(검수 audio_url 게이트 ON). text: audio 게이트 OFF. */
export type MediaMode = 'audio' | 'text'
/** 파생 모드 — full: 단어세트 발행. display_only: ND 파생금지(미발행 · 본문 verbatim). */
export type DerivationMode = 'full' | 'display_only'
/** 출처표기 모드 — required: 4종(source_url·author·license·link) 게이트. none: 면제. */
export type AttributionMode = 'required' | 'none'
/** 정규화 라이선스 등급 — DB library_articles.license_class 와 동일 어휘. */
export type LicenseClass =
  | 'public_domain'
  | 'cc0'
  | 'cc_by'
  | 'cc_by_sa'
  | 'cc_by_nd'
  | 'restricted'

export interface SourcePolicy {
  /** 소스 키 (정보용 — 분기는 아래 4축으로만). */
  source: string
  supply: SupplyMode
  media: MediaMode
  derivation: DerivationMode
  attribution: AttributionMode
  /** 라이선스 원문 (SOURCE_SPECS.license 그대로). */
  license: string
  licenseClass: LicenseClass
}

/** 듣기 정체성 소스 — 검수 audio 게이트 ON. 현재 VOA 전용
 *  (types-article.ts: "VOA Learning English = 학습 정체성으로 100% audio"). */
const AUDIO_SOURCES: ReadonlySet<SourceKey> = new Set<SourceKey>(['voa'])

/** 라이선스 문자열 → 정규화 등급. DB license_class 규칙과 동일 (NC > ND > SA > BY 순서 중요).
 *
 * ⚠ NC(NonCommercial)를 **가장 먼저** 판정한다 — `CC-BY-NC-SA` 는 SA 도 포함하므로
 *   순서를 바꾸면 NC 가 `cc_by_sa`(파생·상업 허용)로 조용히 승격된다. DB
 *   `acp_classify_license` 는 이미 NC 를 첫 분기에서 restricted 로 떨어뜨리는데
 *   이쪽만 빠져 있었다: 정책층(UI 게이트 표시)과 권위층(DB)이 갈라져,
 *   NC 소스를 추가하면 화면은 "단어세트 발행 가능"이라 말하고 DB 는 차단한다.
 *   Vocaflow 는 유료화를 전제하므로 NC 는 발행 불가가 정답이다. */
/**
 * 등급 슬러그 → **`license` 칸에 쓸 정본 문자열**.
 *
 * ⚠️ **`license` 는 사람이 읽는 원문 표기이고 `license_class` 가 파생 등급이다.**
 * 두 칸에 같은 값을 쓰면 안 된다 — DB 트리거 `acp_classify_license` 가 `license`
 * **문자열을 다시 파싱해** 등급을 덮어쓰기 때문이다.
 *
 * 실측 2026-09-23: 각색 경로 두 곳(`adapt-drain-import.mjs`·`drain-adapt.mjs`)이
 * `license` 칸에 슬러그를 써서 재고 **80편**이 `restricted` 로 떨어졌다(부모는 전부
 * PD/CC-BY 라 오탐 0). 슬러그 중 `public_domain` 하나만 깨진 것이 발견을 늦췄다 —
 * `'PUBLIC_DOMAIN'` 에는 **공백이 없어** `'PUBLIC DOMAIN'` 검사를 빗나가고, `PD`·`ND`·
 * `SA`·`BY` 어느 것도 안 걸려 마지막 `restricted` 로 떨어진다. 나머지 슬러그는
 * `CC_BY`→`BY` · `CC_BY_SA`→`SA` 처럼 **우연히** 맞아서 조용했다.
 *
 * 그래서 이 표를 두고 `licenseClassOf` 의 **왕복**을 회귀가 지킨다 —
 * `licenseClassOf(LICENSE_TEXT_BY_CLASS[c]) === c`.
 */
export const LICENSE_TEXT_BY_CLASS: Record<LicenseClass, string> = {
  public_domain: 'Public Domain',
  cc0: 'CC0 1.0',
  cc_by: 'CC BY 4.0',
  cc_by_sa: 'CC BY-SA 4.0',
  cc_by_nd: 'CC BY-ND 4.0',
  restricted: 'All Rights Reserved',
}

/** 이 문자열이 등급 슬러그 그대로인가 — `license` 칸에 들어가면 안 되는 값이다. */
export function isLicenseClassSlug(value: string): value is LicenseClass {
  return Object.prototype.hasOwnProperty.call(LICENSE_TEXT_BY_CLASS, value)
}

/**
 * 등급이든 원문 표기든 받아 **`license` 칸에 쓸 문자열**로 정규화한다.
 * 슬러그면 정본 표기로 바꾸고, 이미 사람이 읽는 표기면 그대로 둔다.
 */
export function licenseTextOf(value: string | null | undefined): string {
  const v = (value ?? '').trim()
  if (!v) return LICENSE_TEXT_BY_CLASS.public_domain
  return isLicenseClassSlug(v) ? LICENSE_TEXT_BY_CLASS[v] : v
}

export function licenseClassOf(license: string): LicenseClass {
  const l = license.toUpperCase()
  // NC — 상업적 이용 불가. SA/BY 판정보다 먼저 (DB acp_classify_license 와 동일 순서).
  if (l.includes('-NC') || l.includes('NONCOMMERCIAL') || l.includes('NON-COMMERCIAL')) {
    return 'restricted'
  }
  if (l.includes('CC0')) return 'cc0'
  if (l.includes('PD') || l.includes('PUBLIC DOMAIN') || l.includes('GOVERNMENT')) return 'public_domain'
  if (l.includes('ND')) return 'cc_by_nd' // No Derivatives — SA/BY 보다 먼저 판정
  if (l.includes('SA')) return 'cc_by_sa'
  if (l.includes('BY')) return 'cc_by'
  return 'restricted'
}

/** source 문자열이 활성 SourceKey 인지 (SOURCE_SPECS 보유 여부). */
export function isSourceKey(source: string): source is SourceKey {
  return Object.prototype.hasOwnProperty.call(SOURCE_SPECS, source)
}

/** 활성 소스의 정책 — 기존 spec 에서 파생 (하드코딩 X). */
export function getSourcePolicy(source: SourceKey): SourcePolicy {
  const spec = SOURCE_SPECS[source]
  const licenseClass = licenseClassOf(spec.license)
  return {
    source,
    supply: SOURCE_DEFAULT_SPEC[source].frozen ? 'static' : 'live',
    media: AUDIO_SOURCES.has(source) ? 'audio' : 'text',
    derivation: licenseClass === 'cc_by_nd' ? 'display_only' : 'full',
    attribution: spec.attributionRequired ? 'required' : 'none',
    license: spec.license,
    licenseClass,
  }
}

/**
 * 임의 source 문자열(legacy manual/cdc/medlineplus 포함) → 정책.
 * 활성 소스가 아니면 보수적 안전 기본값(restricted → display_only + attribution required)으로
 * 처리. UI 는 이 값으로 게이트를 보이되, 실제 통과/차단은 per-article row 가 권위.
 */
export function resolveSourcePolicy(source: string): SourcePolicy {
  if (isSourceKey(source)) return getSourcePolicy(source)
  return {
    source,
    supply: 'live',
    media: 'text',
    derivation: 'display_only', // 미상 라이선스 — 파생 차단(보수적)
    attribution: 'required',
    license: 'unknown',
    licenseClass: 'restricted',
  }
}

/** 전 활성 소스 정책 맵 (UI 표·일괄 표시·테스트용). */
export const SOURCE_POLICIES: Record<SourceKey, SourcePolicy> = {
  voa: getSourcePolicy('voa'),
  nasa: getSourcePolicy('nasa'),
  nih: getSourcePolicy('nih'),
  wikinews: getSourcePolicy('wikinews'),
  the_conversation: getSourcePolicy('the_conversation'),
  simple_wikipedia: getSourcePolicy('simple_wikipedia'),
  owid: getSourcePolicy('owid'),
  factbook: getSourcePolicy('factbook'),
  elife: getSourcePolicy('elife'),
  wikipedia: getSourcePolicy('wikipedia'),
  futurity: getSourcePolicy('futurity'),
  europe_pmc: getSourcePolicy('europe_pmc'),
  plos: getSourcePolicy('plos'),
  wikivoyage: getSourcePolicy('wikivoyage'),
  usgs: getSourcePolicy('usgs'),
  noaa: getSourcePolicy('noaa'),
  // ⚠️ 여기 적힌 `CC-BY-4.0` 은 **다수값**이지 그 책의 값이 아니다. StoryWeaver 는
  //   책마다 라이선스가 다르고 정본은 **책 뒷장의 표시**다 — 어댑터가 거기서 읽고,
  //   못 읽으면 `restricted` 로 떨어뜨린다. 이 표는 화면에 보여 줄 기본값일 뿐이다.
  frym: getSourcePolicy('frym'),
  ocean_facts: getSourcePolicy('ocean_facts'),
  space_place: getSourcePolicy('space_place'),
  storyweaver: getSourcePolicy('storyweaver'),
  original: getSourcePolicy('original'),
  // 확보 원문 4곳 (2026-09-23) — 정책은 SOURCE_SPECS 에서 파생된다(하드코딩 없음).
  olh: getSourcePolicy('olh'),
  econstor: getSourcePolicy('econstor'),
  scielo: getSourcePolicy('scielo'),
  openalex: getSourcePolicy('openalex'),
  // 소스GET 3차 (2026-09-25)
  global_voices: getSourcePolicy('global_voices'),
  global_storybooks: getSourcePolicy('global_storybooks'),
  gdl: getSourcePolicy('gdl'),
  // 소스GET 4차 (2026-09-25)
  eia_kids: getSourcePolicy('eia_kids'),
  nih_news_in_health: getSourcePolicy('nih_news_in_health'),
}

// ── 분기 라벨 — UI 가 공유하는 정책 표시 카피 (컴포넌트별 재작성 금지) ──
export const SUPPLY_LABEL: Record<SupplyMode, string> = {
  static: 'recency 미적용',
  live: 'recency 반영',
}
export const MEDIA_LABEL: Record<MediaMode, string> = {
  audio: '듣기',
  text: '읽기',
}
export const DERIVATION_LABEL: Record<DerivationMode, string> = {
  full: '단어세트 발행',
  display_only: '미발행(ND)',
}
export const ATTRIBUTION_LABEL: Record<AttributionMode, string> = {
  required: '출처 4종 필수',
  none: '면제',
}

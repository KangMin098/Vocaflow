// packages/library-pipeline/src/index.ts
// LCP v2.0 — Public API

export * from './types'
export { loadEnv, type Env } from './env'
export { getServiceClient } from './client'

// 번역 저작물 권리 분류 (J08 2026-11-12 — 저자 사망연도만으로 번역본 KR 안전 판정 금지)
export * from './rights/translation-rights'

// S2 INGEST — Books (LCP)
export { ingestFromGutenberg } from './ingest/gutenberg'
export { ingestFromFadedPage, parseFadedPageText } from './ingest/faded-page'
export { ingestFromStandardEbooks } from './ingest/standard-ebooks'
export { ingestFromStandardEbooksGit } from './ingest/standard-ebooks-git'
export { ingestFromStandardEbooksResilient } from './ingest/standard-ebooks-resilient'
export { ingestFromWikibooks } from './ingest/wikibooks'
export { ingestFromWikisource } from './ingest/wikisource'
export { ingestFromLibriVox } from './ingest/librivox'
export { ingestFromOpenStax } from './ingest/openstax'
export { ingestFromSimpleWikipedia } from './ingest/simple-wikipedia'
export { ingestFromStoryWeaver, storyweaverApiError, storyweaverAttribution } from './ingest/storyweaver'
export { archiveBookImages, type ImageUploader, type ArchivedBookImages } from './ingest/archive-images'
// LCP T-2 (α) — Pressbooks OA book (OBP 동결 해제 retarget · CC-BY 서버렌더 HTML)
export { ingestFromPressbooks } from './ingest/pressbooks'
// 그림책 소스(2026-12-04) — CC BY·CC0 만 적재 · 표기는 curation_metadata.attribution
export { ingestFromGdl } from './ingest/gdl'
export { ingestFromBookDash } from './ingest/book-dash'
export { ingestFromBloom } from './ingest/bloom'
// 그림책 쪽 그림 입고기(2026-12-13) — Let's Read API · African Storybook 리더 HTML
export { ingestFromLetsRead } from './ingest/lets-read'
export { ingestFromAfricanStorybook } from './ingest/african-storybook'
export { mergeAttributionMetadata } from './ingest/_picture-book'
export { prepareReviewedLocalBook, type ReviewedLocalBookInput } from './ingest/reviewed-local'

// S2 INGEST — Articles (ACP — VOA / NASA / NIH + v06.66 wikinews/the_conversation/simple_wikipedia.
// v06.69 arXiv 제거 — 사용자 명시 플랫폼 전체 삭제)
export {
  listVoaFeed,
  voaFeedUrlWithCount,
  ingestVoaArticle,
  VOA_FEEDS,
  // 사이트맵 경로 — RSS 창(1.4%) 밖의 아카이브로 가는 유일한 문. `voa.ts` §사이트맵 참조.
  fetchVoaArticle,
  parseVoaArticle,
  parseVoaSitemapXml,
  voaJsonLd,
  voaAuthorName,
  voaFeedIdForSection,
  voaFeedIdFor,
  isVoaReferencePiece,
  VOA_REFERENCE_TITLE_PREFIXES,
  VOA_REFERENCE_TITLE_MARKERS,
  VOA_ARTICLE_SITEMAPS,
  VOA_SECTION_TO_FEED,
  VOA_REFERENCE_SECTIONS,
} from './ingest-article/voa'
export type { VoaListItem, VoaParsedArticle, VoaSitemapEntry } from './ingest-article/voa'
export {
  listNasaFeed,
  nasaFeedUrlPaged,
  ingestNasaArticle,
  NASA_FEEDS,
} from './ingest-article/nasa'
export type { NasaListItem } from './ingest-article/nasa'
export { listNihFeed, ingestNihArticle, NIH_FEEDS } from './ingest-article/nih'
export type { NihListItem } from './ingest-article/nih'
// ACP §18 — Simple English Wikipedia (MediaWiki API · A2~B1 설명문). v06.66 listFeed.
export {
  ingestSimpleWikipediaArticle,
  listSimpleWikipediaFeed,
  SIMPLE_WIKIPEDIA_FEEDS,
} from './ingest-article/simple-wikipedia'
export type { SimpleWikipediaListItem } from './ingest-article/simple-wikipedia'
// ACP §18 — The Conversation (CC-BY-ND 논증문 · display_only). v06.66 listFeed.
export {
  ingestTheConversationArticle,
  listTheConversationFeed,
  THE_CONVERSATION_FEEDS,
} from './ingest-article/the-conversation'
export type { TheConversationListItem } from './ingest-article/the-conversation'
// ACP §18 — Wikinews (CC-BY 시사). v06.66 listFeed.
export { ingestWikinewsArticle, listWikinewsFeed, WIKINEWS_FEEDS } from './ingest-article/wikinews'
export type { WikinewsListItem } from './ingest-article/wikinews'
// ACP §18 T-2 — Our World in Data (CC-BY 데이터 논증문 · 발행 허용).
export { ingestOwidArticle, listOwidFeed, OWID_FEEDS } from './ingest-article/owid'
export type { OwidListItem } from './ingest-article/owid'
// ACP §18 — CIA World Factbook (PD 국가 개요 참고문 · reference gap 보강 · 발행 허용).
export {
  ingestFactbookArticle,
  listFactbookFeed,
  factbookUrl,
  FACTBOOK_COUNTRIES,
} from './ingest-article/factbook'
export type { FactbookListItem, FactbookCountry } from './ingest-article/factbook'
// ACP §18 — eLife digest (편집자 저작 과학 요약 · CC-BY · 발행 허용).
export {
  ingestElifeArticle,
  listElifeFeed,
  listElifeFeedPage,
  buildElifeListUrl,
} from './ingest-article/elife'
export type { ElifeListItem } from './ingest-article/elife'
// ACP §18 — English Wikipedia 정규 (FA/GA 고급 백과 · CC-BY-SA · 발행 허용).
export {
  ingestWikipediaArticle,
  listWikipediaFeed,
  listWikipediaFeedPage,
  buildWikipediaFeedUrl,
  WIKIPEDIA_FEEDS,
} from './ingest-article/wikipedia'
export type { WikipediaListItem } from './ingest-article/wikipedia'
// ACP §18 — PLOS (CC-BY 오픈 학술 논문 · C1-C2 심화 · 발행 허용).
export {
  ingestPlosArticle,
  listPlosFeed,
  listPlosFeedPage,
  PLOS_FEEDS,
} from './ingest-article/plos'
export type { PlosListItem } from './ingest-article/plos'
// World Bank OKR — 개발경제·사회과학 (CC BY 3.0 IGO · PDF 옆 `.txt` 형제 파일).
//   ⚠️ 평문이 선형 읽기 순서가 아니다 — 추출 단위가 **연속 산문 런**이다(파일 머리 주석).
export {
  WORLD_BANK_FEEDS,
  buildWorldBankListUrl,
  classifyLine,
  fetchWorldBankText,
  isEnglish,
  listWorldBankFeed,
  listWorldBankFeedPage,
  originalTextBitstream,
  proseRuns,
  runSourceKey,
  toRestContentUrl,
  trimToSentences,
  worldBankLicense,
} from './ingest-article/world-bank-okr'
export type { WorldBankListItem, WorldBankPage, ProseRun, LineKind } from './ingest-article/world-bank-okr'
// ACP §18 — Wikivoyage (여행 가이드 · B1-B2 · CC-BY-SA · reference 밴드 보강).
export {
  ingestWikivoyageArticle,
  listWikivoyageFeed,
  WIKIVOYAGE_FEEDS,
} from './ingest-article/wikivoyage'
export type { WikivoyageListItem } from './ingest-article/wikivoyage'
// ACP §18 — USGS (지구과학·자연재해 과학 저널리즘 · B2 · PD US Gov · 신규 도메인 · 발행 허용).
export {
  ingestUsgsArticle,
  listUsgsFeed,
  listUsgsFeedPage,
  buildUsgsListUrl,
  USGS_FEEDS,
} from './ingest-article/usgs'
export type { UsgsListItem } from './ingest-article/usgs'
// ACP §18 — NOAA Climate.gov (기후과학 explainer · B2-C1 · PD US Gov · climate 신규 도메인 · CSAT 최빈출).
export {
  ingestNoaaArticle,
  listNoaaFeed,
  listNoaaFeedPage,
  buildNoaaListUrl,
  NOAA_FEEDS,
} from './ingest-article/noaa'
// ACP — Futurity (대학 컨소시엄 연구 기사 · CC BY 4.0 · B1-B2 · 학술 소재 × 접근형 문체).
export {
  ingestFuturityArticle,
  listFuturityFeed,
  futurityFeedUrlPaged,
  stripFuturityChrome,
  FUTURITY_FEEDS,
} from './ingest-article/futurity'
export type { FuturityListItem } from './ingest-article/futurity'
// StoryWeaver (Pratham Books · 초·중 이야기 · 책마다 CC — 책 안에서 읽는다).
//   초·중 창의 narrative 재고가 **0편**이라 넣는다. 자세한 근거는 어댑터 머리말에.
export {
  ingestStoryweaverArticle,
  listStoryweaverFeed,
  storyweaverBookUrl,
  storyweaverLicense,
  storyweaverAuthor,
  storyweaverPageText,
  stripPageNumbers,
  STORYWEAVER_FEEDS,
} from './ingest-article/storyweaver'
export type { StoryweaverListItem } from './ingest-article/storyweaver'
// NASA Space Place — 비PD 후보까지 12곳을 훑어 **두 관문을 다 통과한 유일한 곳**이다.
export {
  ingestSpacePlaceArticle,
  listSpacePlaceFeed,
  spacePlaceUrl,
  spacePlaceSlugsIn,
  spacePlaceParagraphs,
  spacePlaceTitle,
  SPACE_PLACE_FEEDS,
} from './ingest-article/space-place'
export type { SpacePlaceListItem } from './ingest-article/space-place'
// NOAA Ocean Facts — PD. 실측 213~753어 · FK 중앙 11.4 로 **중3 이상**이다(표본 8).
export {
  ingestOceanFactsArticle,
  listOceanFactsFeed,
  oceanFactsUrl,
  oceanFactsSlugsIn,
  oceanFactsParagraphs,
  oceanFactsTitle,
  OCEAN_FACTS_FEEDS,
} from './ingest-article/ocean-facts'
export type { OceanFactsListItem } from './ingest-article/ocean-facts'
// Frontiers for Young Minds — **중당쀰3 칸을 메우는 유일한 후보**(FK 중앙 10.55 · 적중 100%).
export {
  ingestFrymArticle,
  listFrymFeed,
  listFrymFeedPage,
  buildFrymListUrl,
  frymAbstractText,
  frymLicenseUrl,
  frymLicenseCode,
  frymPublishedAt,
  FRYM_FEEDS,
} from './ingest-article/frontiers-young-minds'
export type { FrymListItem } from './ingest-article/frontiers-young-minds'
// Frontiers 성인 학술지 (비-PMC 18종) — **교육·언어 칸**(배율 0.57 · 부족 1,464편)을 겨눈다.
//   ⚠️ 위 FrYM 과 다른 소스다(호스트·본문 형식·열쇠 접두어 전부 다름).
export {
  ingestFrontiersArticle,
  fetchFrontiersArticle,
  listFrontiersFeed,
  listFrontiersFeedPage,
  buildFrontiersListUrl,
  resolveFrontiersSlug,
  primeFrontiersSlug,
  frontiersXmlUrl,
  frontiersAbbrev,
  frontiersJournal,
  frontiersBodyXml,
  dropBackMatterSecs,
  frontiersBodyText,
  frontiersJatsLicenseUrl,
  frontiersJatsTitle,
  frontiersLicenseUrl,
  frontiersLicenseCode,
  frontiersLicenseAllowed,
  frontiersPublishedAt,
  frontiersIsResearchTitle,
  stripJatsCitations,
  decodeXmlEntities,
  FRONTIERS_JOURNALS,
  FRONTIERS_FEEDS,
  FRONTIERS_MIN_WORDS,
  FRONTIERS_MAX_NON_ASCII,
} from './ingest-article/frontiers'
export type {
  FrontiersListItem,
  FrontiersJournal,
  FrontiersBodyResult,
  FrontiersFetched,
  CitationStripResult,
} from './ingest-article/frontiers'
export type { NoaaListItem } from './ingest-article/noaa'
// CTP DCP T2 — 결정론 order/insert 문항 생성 (LLM 0)
export { generateDcpItems, explainDcpEligibility } from './dcp/generate-items'
// 교재 — 중등 내신 단답 2종 (빈칸에 낱말 쓰기 · 어법 틀린 것 고쳐 쓰기). 결정론·자동채점.
export {
  buildBlankWord,
  buildGrammarFix,
  BLANK_WORD_LEN,
  MIDDLE_SENTENCE_WORDS,
} from './textbook/middle-short'
export type { MiddleShortItem } from './textbook/middle-short'
// 교재 — 중등 내신 객관식 2종 (본문 어휘 뜻 · 단원 문법). 4지선다 · 40~120어 규격.
export {
  buildUnitVocab,
  buildUnitGrammar,
  MIDDLE_CHOICES,
  MIDDLE_ITEM_WORDS,
  MIDDLE_GRAMMAR_UNDERLINES,
} from './textbook/middle-choice'
export type { MiddleChoiceItem, MiddleVocabItem, MiddleGrammarItem } from './textbook/middle-choice'
// 교재 — 초등 듣고 고르기 (Commons 발음 파일 · 출처 표기 필수).
export { buildListenChoose, commonsAudioTitle } from './textbook/listen-choose'
export type { ListenChooseItem, WordAudio } from './textbook/listen-choose'
export type { DcpParagraphDiagnosis } from './dcp/generate-items'
export type { DcpItem, DcpItemType } from './dcp/generate-items'
// ACP §18 §4-C — 텍스트 청결(어휘 노이즈) 산출
export { computeLexicalNoise } from './ingest-article/_helpers'
// v06.41 feed-level + v06.42 source-level curation spec
export {
  FEED_SPECS,
  SOURCE_DEFAULT_SPEC,
  SOURCE_SPECS,
  SOURCE_RANKINGS_BY_LEVEL,
  applyArticleCurationSpec,
  applySourceLevelCap,
  scoreArticleFit,
  passesArticleFilter,
  getFeedSpec,
  getSourceSpec,
  getSourceOrderForLevel,
  resolveArticleRegister,
  FEED_REGISTER,
  SOURCE_REGISTER_DEFAULT,
} from './ingest-article/_curation-spec'
export type {
  SourceKey,
  FeedSpec,
  SourceSpec,
  LearnerLevel,
  ArticleScore,
} from './ingest-article/_curation-spec'
// 적재 전 본문 게이트 — 수집기 공통(G-b·G-e·G-i·G-j·G-k·G-o·G-p·G-q).
// 임계값은 전부 실측이고 근거는 모듈 머리에 적혀 있다.
export {
  screenBody,
  judgeEnglishBody,
  latinRatio,
  englishFunctionWordRatio,
  unglueSentencePunctuation,
  expandLigatures,
  joinLineBreakHyphens,
  joinColumnBlocks,
  looksLikeShreddedProse,
  LATIN_RATIO_MIN,
  ENGLISH_FUNCTION_RATIO_MIN,
  ENGLISH_JUDGEABLE_TOKENS,
} from './ingest-article/prose-gates'
export type { BodyScreen, EnglishVerdict } from './ingest-article/prose-gates'

// ACP §18 — SourcePolicy (큐레이션/학습자 화면 공유 분기 출처). client 는 /curation-spec 서브패스로.
export {
  getSourcePolicy,
  resolveSourcePolicy,
  isSourceKey,
  licenseClassOf,
  // `license`(원문 표기) 칸에 등급 슬러그를 쓰는 사고를 막는 한 벌 — 재고 80편 사고(2026-09-23).
  licenseTextOf,
  isLicenseClassSlug,
  LICENSE_TEXT_BY_CLASS,
  SOURCE_POLICIES,
  SUPPLY_LABEL,
  MEDIA_LABEL,
  DERIVATION_LABEL,
  ATTRIBUTION_LABEL,
} from './ingest-article/_curation-spec'
export type {
  SourcePolicy,
  SupplyMode,
  MediaMode,
  DerivationMode,
  AttributionMode,
  LicenseClass,
} from './ingest-article/_curation-spec'
export * from './types-article'
// 조용한 저하를 막는 판단 — 분석 전에 묻는다.
export { DEGRADED_CEFR_CONFIDENCE, checkAnalysisReadiness } from './analyze/readiness'
export type { AnalysisReadiness } from './analyze/readiness'
export { ACCEPTED_WORDS_P90, ARTICLE_WPM, assessReadingLoad } from './analyze/reading-load'
export type { ReadingLoad } from './analyze/reading-load'
// lemma 추출 — Claude Code 사전 드레인이 기사와 **같은 추출기**를 써야 한다.
//   따로 만들면 드레인이 채운 낱말과 파이프라인이 찾는 낱말이 어긋난다.
// 독해 교재 단원 조립 — 지문 + 문항 + 어휘를 하나로 묶는다.
// 수능 읽기 유형 정본 + 상업 교재 제작 단계 대응표 — 커버리지의 분모다.
export {
  checkDrainItem,
  answerLengthBias,
  normChoice,
  MIN_CHOICE,
  MIN_RATIONALE,
  ANSWER_LEN_RATIO,
  ANSWER_LEN_RATIO_MIN,
  LONGEST_ANSWER_MAX,
} from './textbook/item-gate'
export type { DrainItemRow, ItemGateVerdict, LengthBias } from './textbook/item-gate'
export { CSAT_READING_TYPES, measureCoverage } from './textbook/csat-types'
export type { CoverageReport, CsatGeneration, CsatType } from './textbook/csat-types'
export { PRODUCTION_STAGES, measureStages, measureClaudeStages } from './textbook/production-stages'
export { SCHOOL_TYPES, measureSchoolCoverage } from './textbook/school-types'
export { buildLevelChart, findStepForBand, V_TO_MARKET_BUCKET } from './textbook/level-chart'
export type { LevelChart, LevelChartRow, LevelChartVolume } from './textbook/level-chart'
export type {
  AnswerMode,
  SchoolBand,
  SchoolCoverage,
  SchoolType,
  SourceNeed,
} from './textbook/school-types'
export { PASSAGE_ORIGINS, measureOrigins } from './textbook/passage-origin'
export type { OriginKey, OriginReport, OriginRight, PassageOrigin } from './textbook/passage-origin'
export type {
  ClaudeDrain,
  ClaudeStageReport,
  ProductionStage,
  StageReport,
  StageState,
  StageWorker,
} from './textbook/production-stages'
export {
  contentWords,
  evidenceFor,
  explainInsert,
  explainOrder,
  findConnective,
  findDemonstrative,
  findFirstMention,
  findPronoun,
  insertEvidenceBySlot,
  isPositional,
  measureExplainCoverage,
  orderEvidenceByChoice,
} from './textbook/explain'
export { FLAT_RARITY, topicalBar } from './textbook/explain'
export type {
  Evidence,
  EvidenceKind,
  ExplainCoverage,
  Explanation,
  Relation,
} from './textbook/explain'
// 결정론 문항 유형 — 흐름 무관(수능 35) · 영작 배열(중등 서술형)
export {
  buildIrrelevant,
  cohesionWith,
  IRRELEVANT_SLOTS,
  IRRELEVANT_SOURCE_SENTENCES,
  MIN_FOREIGN_COHESION,
  MIN_NATIVE_COHESION,
} from './textbook/irrelevant'
export type { ForeignSentence, IrrelevantItem, Rarity } from './textbook/irrelevant'
export { buildWordOrder, deterministicShuffle, WORD_ORDER_WORDS } from './textbook/word-order'
export type { WordOrderItem } from './textbook/word-order'
// 학습자·교사·학부모 3관점 채점표 — 못 재는 것에는 점수를 붙이지 않는다.
// `selectPassageWindow` 는 **긴 글에서 수능 규격(90~200어) 구간을 잘라 내는 자**다.
// 문항을 만드는 쪽은 전부 이 자를 써야 한다 — 안 쓰면 창 밖 지문으로 문항을 만들게 되고,
// 그런 문항은 적재는 되는데 조합기가 걸러서 **책에는 영영 안 실린다**(실측: V5 30문항 중 26개).
export {
  hasAcademicApparatus,
  hasNonProse,
  isPrintablePassage,
  buildPassage,
  selectPassageWindow,
} from './textbook/csat-format'
// 문항 하나를 학습자에게 내보내도 되는가 — 조판과 연습이 **같은 판정**을 쓰게 한다.
export {
  cleanItemPayload,
  cleanPassageText,
  isRetractedTitle,
  itemHygieneReject,
  isTooShortForPractice,
  passageTextOf,
  type HygieneReject,
} from './textbook/item-hygiene'
// 이 지문이 이 유형을 떠받치는가 — 드레인(뽑기)과 조판이 **같은 자**를 쓰게 한다.
export {
  bearsPurpose,
  bearsType,
  hasTypeFitRule,
  SECOND_PERSON_FLOOR,
  TYPE_FIT_REASON_KO,
  type TypeFit,
  type TypeFitReason,
} from './textbook/type-fit'
export { UNIT_MINUTES, MARKET_UNITS_PER_BOOK, scoreVolume } from './textbook/scorecard'
// 출판사별 우위 지수의 산술 — 벤치마크 스크립트가 이 한 벌을 쓴다(사본 금지).
export {
  axisCeiling,
  bindingPublisher,
  canScoreTypeSpread,
  geoMean,
  intersectWindows,
  reachableMax,
  wilson95,
} from './textbook/publisher-index'
export type { PublisherAxis, WordWindow } from './textbook/publisher-index'
export type { Audience, AutoCheck, HumanCheck, Scorecard } from './textbook/scorecard'
// 수능 인쇄 형식 변환 — 저장 형식·학습 화면은 그대로 두고 표현만 바꾼다.
export {
  CSAT_INSERT_BODY,
  CSAT_INSERT_BODY_SENTENCES,
  CSAT_INSERT_SLOTS,
  pickSlots,
  ORDER_PERMS,
  splitIntoThree,
  toCsatInsert,
  toCsatOrder,
} from './textbook/csat-format'
export type { CsatInsertItem, CsatOrderItem } from './textbook/csat-format'
// 풀 기반 단원 조합 — 문항 자체가 수능 규격 지문이다(실측 중앙값 114어).
// ⚠️ 소요 시간 상수가 **둘**이다 — 같은 이름, 다른 값, 다른 모델.
//   `assemble-unit.MINUTES_PER_ITEM` = 2 (지문 하나에 문항을 붙이는 모델)
//   `compose-unit.MINUTES_PER_ITEM`  = 3 (문항 자체가 지문인 풀 조합 모델)
// 어느 쪽도 틀리지 않았지만 **이름이 같아서** 밖에서는 하나만 있는 것처럼 보인다.
// 화면이 "약 N시간" 을 인쇄할 때 어느 모델인지 모르면 그 숫자는 근거가 없다.
// 정리는 이 패키지 소유자의 결정이므로, 우선 **구별되는 이름으로 둘 다 내보낸다.**
export { MINUTES_PER_ITEM as COMPOSE_MINUTES_PER_ITEM } from './textbook/compose-unit'
export {
  CSAT_ITEM_WORDS,
  // 장문 창(260~400)이 안 나가 있었다 — 밖에서 길이를 재는 쪽이 짧은 창만 보고
  // 장문을 「너무 길다」로 버린다(2026-09-23 소스GET 재점검에서 실제로 그렇게 됐다).
  CSAT_LONG_ITEM_WORDS,
  CSAT_SHORT_REFERENCE_WORDS,
  LONG_ITEM_TYPES,
  itemWordSpec,
  DEFAULT_SLOTS,
  MAX_WORD_APPEARANCES,
  composeUnits,
  roundRobinByRef,
} from './textbook/compose-unit'
export type { ComposeOptions, ComposeResult, PoolItem, TypeTrace, Unit } from './textbook/compose-unit'
export {
  MINUTES_PER_ITEM,
  MINUTES_PER_VOCAB,
  UNIT_READ_WPM,
  assembleReadingUnit,
  cefrFitsBand,
  HIGH_BAND_MAX_CEFR,
  isBlocked,
  pickVocabulary,
} from './textbook/assemble-unit'
export type {
  AssembleOptions,
  ReadingUnit,
  UnitBlocked,
  UnitItem,
  UnitItemType,
  UnitPassage,
  UnitVocab,
} from './textbook/assemble-unit'
export { extractBookLemmas } from './analyze/extract-lemmas'
export type { BookLemmaIndex } from './analyze/extract-lemmas'
export { analyzeArticle } from './analyze/analyze-article'
export type { AnalyzeArticleOptions } from './analyze/analyze-article'
export { ensureArticleVocab } from './analyze/ensure-article-vocab'
export { releaseArticleVocab, shouldKeepArticleVocab } from './analyze/release-article-vocab'
export type { VocabRetentionInput } from './analyze/release-article-vocab'
export type {
  EnsureArticleVocabDeps,
  EnsureArticleVocabResult,
} from './analyze/ensure-article-vocab'

// S3 NORMALIZE + S4 SEGMENT (Phase 5)
export { normalizeBook, extractBody, normalizePunctuation, reflowSoftHyphens } from './normalize'
export { segmentBook } from './segment/segment'
export { findChapterBoundaries } from './segment/regex-segmenter'
export {
  computeParagraphOffsets,
  computeSentenceOffsets,
  countWords,
} from './segment/offset-calculator'

// S5 ANALYZE (Phase 6)
export { analyzeBook } from './analyze/analyze-book'
export type { AnalyzeBookOptions, AnalyzeBookStats } from './analyze/analyze-book'
// VRL v3 Krashen i+1 weight helper (Phase 2A · Stage B)
export { vLevelWeightFor, classifyLV } from './analyze/learning-value'
export type { ComputeLvOptions, UserSegment } from './analyze/learning-value'

// ACP §20 COMPOSE — 사실 재저작. 소스 본문을 저장·복제하지 않고 지문으로만 대조한다.
export {
  DEFAULT_SHINGLE_N,
  buildFingerprint,
  containment,
  findVerbatimRuns,
  jaccard,
  sharedCount,
  tokenize,
} from './compose/fingerprint'
export type { Fingerprint, VerbatimRun } from './compose/fingerprint'
// 재저작·적응 글의 출처 표기 — 본문에 넣되 지문 대조에서는 뺀다.
export {
  ADAPTATION_PREFIX,
  ATTRIBUTION_PREFIX,
  buildAdaptationAttribution,
  buildAttribution,
  stripAttribution,
  withAttribution,
} from './compose/attribution'

// 외부 플랫폼 기준선 — "글로벌 수준 이상" 을 숫자로 고정한다(숫자만 보관, 본문 비보관).
// RSS 가 없는 섹션에서 기사 목록 — RSS 와 같은 모양을 돌려준다.
export { MAX_SECTION_ITEMS, inspectSectionPage, parseSectionPage } from './compose/section-page'
// 후보 피드 프로브가 파이프라인과 **같은 파서**를 써야 한다 — 따로 만들면 프로브가
//   통과시킨 피드를 파이프라인이 못 읽는 일이 생긴다.
export { parseRssFeed } from './ingest-article/_helpers'
export type { RssListItem } from './ingest-article/_helpers'

// 발주 어수와 원장 사실 수의 짝 — 판정이 아니라 예보다.
export { OBSERVED_FACT_DENSITY, assessFactDensity } from './compose/review'
export type { FactDensityAssessment, FactDensityVerdict } from './compose/review'

export { BENCHMARK_SAMPLES, benchmarkBar, compareToBenchmark } from './compose/benchmark'
export type {
  BenchmarkBar,
  BenchmarkResult,
  BenchmarkSample,
  BenchmarkVerdict,
} from './compose/benchmark'

// 제목 기반 학습 적합성 — 피드 순위·천장 측정용(개별 판정용 아님).
export {
  KOREAN_PUBLISHERS,
  classifyTopic,
  fitnessRatio,
  hasKoreaContext,
  isKoreaRelevant,
  koreanOutlets,
  learnerPriority,
} from './compose/topic-fitness'
export type { TopicFitness } from './compose/topic-fitness'
// 모음 단계 사전검증 — 분류·제목·앞부분 (2026-09-25)
export {
  precheckArticle,
  precheckPolicy,
  PRECHECK_POLICY,
  PRECHECK_VERSION,
  HEAD_THRESHOLDS,
} from './ingest-article/precheck'
export type { PrecheckResult, PrecheckInput, PrecheckPolicy, PrecheckMode } from './ingest-article/precheck'

// 초안 검수 — 게이트가 보지 않는 것. 잰 것과 판단이 필요한 것을 나눠 돌려준다.
export { REVIEW_JUDGE_CHECKLIST, reviewDraft } from './compose/review'
export type { ReviewFinding, ReviewInput, ReviewMetrics, ReviewReport } from './compose/review'

// 레벨 적응 — 라이선스 보유 글의 쉬운 판. 게이트가 재저작과 다르다.
export { isAdaptationPublishable, runAdaptationGates } from './compose/adaptation'
export type { AdaptationInput } from './compose/adaptation'

export {
  COMPOSE_THRESHOLDS,
  checkExpressionIndependence,
  checkPublicationDelay,
  checkQuotePolicy,
  checkShelfDuplication,
  checkSourceIndependence,
  checkStructureIndependence,
  collapseSyndication,
  isComposePublishable,
  runComposeGates,
  shelfRecordFrom,
  spearman,
} from './compose/gates'
export type {
  ComposeDraft,
  ComposeGateInput,
  FactCard,
  GateResult,
  GateVerdict,
  SourceRecord,
} from './compose/gates'
export {
  BODY_RETENTION,
  EXCLUDED_FACT_SOURCES,
  FACT_SOURCES,
  acpOverlap,
  allTopics,
  feasibleTopics,
  isAlsoAcpSource,
  isCollectRole,
  isCollectable,
  isFeedCollectable,
  roleViolations,
  rolesOf,
  MEASURED_PAIR_INDEPENDENCE,
  measuredIndependence,
  isPublisherHost,
  lineOf,
  planFactSources,
  topicsUnlockedByPlanned,
} from './compose/sources'
export type {
  AccessBasis,
  AccessPolicy,
  FactSourcePlan,
  FactSourceSpec,
  FactSourceTier,
  FactSourceWiring,
  PlanOptions,
} from './compose/sources'
// 접근 규율 — robots·요청 간격·본문 비보관. 상업 뉴스를 읽는 절차의 정본.
export {
  COMPOSE_USER_AGENT,
  CrawlGate,
  DEFAULT_MIN_INTERVAL_MS,
  groupFor,
  isPathAllowed,
  parseRobots,
  readForFacts,
} from './compose/access'
export type { AccessDecision, FactRead, Robots, RobotsGroup, RobotsRule } from './compose/access'
// 상업 뉴스 수집 — 발견(피드) · 사건 묶기 · 읽기(지문만)
export {
  countIndependentLines,
  discoverStories,
  primeRobots,
  readStoryForFacts,
} from './compose/news-feed'
export type {
  ComposeSourceRow,
  DiscoverOptions,
  DiscoverResult,
  FetchDeps,
  FetchResult,
  ReadStoryResult,
  RobotsOutcome,
  StoryCandidate,
} from './compose/news-feed'
export {
  CLUSTER_THRESHOLDS,
  clusterStories,
  diceCoefficient,
  headlineTokens,
  sameEvent,
} from './compose/cluster'
export type { StoryCluster } from './compose/cluster'
// 피드 자동 발견 — 관리자가 주소를 찾아 오지 않게 한다.
export {
  FEED_CONVENTIONS,
  FEED_FAILURE_ACTION,
  FEED_MAX_AGE_DAYS,
  discoverFeeds,
  looksLikeFeed,
  parseFeedAnchors,
  parseFeedLinks,
  verifyFeedUrl,
} from './compose/feed-discovery'
export type {
  DiscoverFeedsOptions,
  DiscoverFeedsResult,
  DiscoveredFeed,
  FeedFailureKind,
  FeedSkip,
} from './compose/feed-discovery'
// 기사 URL -> 본문 추출. 피드가 없거나 어려운 발행사의 우회로.
export {
  MIN_ARTICLE_WORDS,
  extractArticle,
  fromJsonLd,
  splitSentences,
  trimBoilerplate,
} from './compose/extract'
export type { ExtractVia, ExtractedArticle } from './compose/extract'
export { collectStories, toBatchRow } from './compose/collect'
export type { CollectOptions, CollectReport, FeedConfig } from './compose/collect'
// 가공 — 지문 1편 → 활동 N개. 기계 변환은 재생성 무료·멱등.
export {
  COMPOSE_ACTIVITIES,
  GAPFILL_DEFAULTS,
  buildGapFill,
  buildSpellingItems,
  mechanicalActivities,
  planActivities,
} from './compose/activities'
export type {
  ActivityAvailability,
  ActivityCost,
  ActivitySpec,
  GapBlank,
  GapFillItem,
  SpellingItem,
} from './compose/activities'
// 어휘 스파인 — 초등부터 대입까지 하나의 난이도 축(V-Level). 학령 밴드는 그 축의 구간이다.
export {
  BAND_CONSTRAINT,
  GRADE_BANDS,
  SPINE_AXIS,
  REGISTER_FLOOR,
  bandForVLevel,
  checkRegisterFloor,
  meanWordChars,
  bandForVRange,
  evaluateBand,
  profileBand,
  tokenizeForBand,
} from './compose/spine'
export type {
  BandConstraint,
  BandConstraintKind,
  BandProfile,
  GradeBand,
  GradeBandKey,
  SpineWord,
} from './compose/spine'
// 학습 유형 — 발주의 1급 축. 소스·처리·결과물을 전부 가른다.
export {
  LEARNING_TYPES,
  buildJobSpec,
  composableTracks,
  renderJobBrief,
  sourcesForType,
  trackCoverage,
  validateLearningTypes,
} from './compose/learning-types'
export type {
  ComposeConstraints,
  ComposeJobSpec,
  LearningTrack,
  LearningTypeSpec,
  LexicalSkill,
  Register,
  TypeSourcePlan,
} from './compose/learning-types'

// Phase 7 에서 활성화
// export { decideCuration } from './curate/auto-decision'
// 어휘 — 문맥에 맞지 않는 낱말 (수능 30번)
export {
  buildVocabChoice,
  isPrintableUnderlineWord,
  countWord,
  MIN_CHAIN_OCCURRENCES,
  // 그 지문 안의 증거로만 가려낸 고유명사 — 해설 드레인이 「해설로 풀 것」을 가를 때 쓴다.
  properNounsIn,
  spread,
  VOCAB_UNDERLINES,
} from './textbook/vocab-choice'
export type { Underline, VocabChoiceItem, VocabLexicon } from './textbook/vocab-choice'
// 어법 — 어법상 틀린 것 (수능 29번)
export {
  buildGrammarChoice,
  GRAMMAR_UNDERLINES,
  looksPlural,
  pickSpread,
  standardArticle,
} from './textbook/grammar-choice'
export type { GrammarChoiceItem, GrammarRule, GrammarUnderline } from './textbook/grammar-choice'
// 초등 3종 — 파닉스(운율) · 낱말 뜻 · 철자 완성 (지문이 필요 없다)
export {
  buildRhyme,
  buildSpellBlank,
  buildWordMeaning,
  countMatching,
  ELEMENTARY_CHOICES,
  firstSense,
  pickDeterministic,
} from './textbook/elementary'
export type { ElementaryItem, ElementaryWord } from './textbook/elementary'
// 문항 건강 점검 — 상업 교재 제작 8단계 중 8번(평가·개정)
export {
  assessAnswerBias,
  assessStock,
  CHI2_CRITICAL_05,
  difficulty,
  discrimination,
} from './textbook/item-health'
export type {
  AnswerBias,
  HealthInput,
  ItemAttemptStats,
  StockHealth,
  TypeHealth,
} from './textbook/item-health'
// 시리즈 정본 — 한 브랜드가 학령 전체를 계단으로 잡는다
export {
  SERIES_BRAND,
  SERIES_SPINE,
  SERIES_TYPE_LABEL_KO,
  SERIES_CSAT_TYPES,
  measureSeriesFill,
} from './textbook/series'
export type { Inventory, RungFill, SeriesFill, SeriesItemType, SeriesRung } from './textbook/series'
// 평가 요소 대조표 — "시중 교재보다 낫다" 를 말하려면 분모가 있어야 한다
export { CATEGORY_KO, EVAL_DIMENSIONS, measureEvaluation } from './textbook/evaluation'
export type { EvalCategory, EvalDimension, EvalReport, Standing } from './textbook/evaluation'
// 편향·차별 검사 — 판정하지 않는다. 사람의 눈이 갈 자리를 좁힌다
export {
  GENDERED_OCCUPATIONS,
  measurePronounBalance,
  reviewPassage,
  reviewStock,
} from './textbook/bias-review'
export type { BiasFinding, BiasKind, BiasReport, PronounBalance } from './textbook/bias-review'

export {
  DETERMINISTIC_EXPLAIN_TYPES,
  EXPLANATION_CHARS,
  EXPLANATION_MENTIONS_WRONG,
  EXPLANATION_QUOTES_SOURCE,
  explainBlankWord,
  explainGrammarFix,
  explainItem,
  explainUnderlinedGrammar,
  explainUnitVocab,
  explainVocabChoice,
  explainWordOrder,
  inferRule,
} from './textbook/explain-items'
export type { DeterministicExplainType, ItemExplanation } from './textbook/explain-items'

/** 교정 재교·삼교 — 초교(`isPrintablePassage`)와 겹치지 않는다. */
export { proofreadPassage, summarizeProofread } from './textbook/proofread'
export type { ProofFinding, ProofStage, ProofSummary } from './textbook/proofread'

/** 교재 브랜딩 — 값은 `@vocaflow/design-tokens` 에서 읽는다. 여기서 다시 적지 않는다. */
export {
  VOLUME_FONTS,
  VOLUME_PALETTE,
  brandFingerprint,
  brandSpecRows,
  buildColophon,
  ladderStrip,
  volumeCssVariables,
  // ⚠️ 이것이 빠져 있어서 **조판기가 통째로 안 돌았다**(`volumeMetricsCss is not a function`).
  //    `brand.ts` 에 활자 7단 스케일을 넣으면서(2c34e06a) 배럴에 안 실었고, 조판은 스크립트라
  //    타입체크·회귀 어디에도 안 걸려 조용히 죽어 있었다. 실측 2026-09-06 재현.
  volumeMetricsCss,
} from './textbook/brand'
export type { BrandSpecRow, Colophon, ColophonInput, VolumePalette } from './textbook/brand'

/** 한 권의 완성 HTML — 순수 함수. 조판 스크립트가 이것만 부른다. */
export { renderVolumeDocument } from './textbook/volume-document'
export type { VolumeAnswer, VolumeDocumentInput } from './textbook/volume-document'
export { volumeIdentityOf } from './textbook/volume-identity'
export type { VolumeIdentity } from './textbook/volume-identity'

/** 표지 — 매대와 조판기가 **같은 표지**를 쓴다(문자열이라 React·Node 양쪽에서 그대로). */
export { COVER_BRAND, COVER_LIST_WIDTH, COVER_RATIO, coverSpecOf, coverSvg } from './textbook/cover'
export type { CoverSpec } from './textbook/cover'

export {
  ITEMS_PER_UNIT,
  RUNG_TYPE_FLOOR_PER_MILLE,
  rungMix,
  schoolOfBand,
  typeMixFit,
} from './textbook/rung-mix'
export type { RungMix } from './textbook/rung-mix'
export {
  SCHOOL_ITEM_TYPES,
  SCHOOL_PARAGRAPH_TYPES,
  SCHOOL_PARAGRAPH_WORDS,
  SCHOOL_SENTENCE_TYPES,
  SCHOOL_SENTENCE_WORDS,
} from './textbook/compose-unit'

export { explainInsertSeam, explainOrderSeam } from './textbook/explain-seam'
export { explainShortInsertSeam } from './textbook/explain-seam'
export { ELEMENTARY_ITEM_TYPES, NO_PASSAGE_WORDS } from './textbook/compose-unit'
// 학년 난이도 눈금(정본) + 긴 이야기에서 그 칸에 드는 조각 떼내기.
//   눈금을 세 군데 복사해 두었더니 시중 값과 우리 값이 다른 자로 재어질 뻔했다.
export {
  syllables,
  readability,
  fkGrade,
  bandOf,
  gradeBand,
  READING_LEVEL_BANDS,
  PASSAGE_WORDS,
  type ReadingLevelBand,
  type Readability,
} from './textbook/readability'
// 교육과정 어휘 자 — **FK 가 못 보는 것을 본다.** 어휘 가드가 PG 조각의 54~61%를 걸렀다.
export {
  authoredVocabFit,
  AUTHORED_VOCAB_BAND,
  classifyCurriculumWords,
  curriculumCoverage,
  curriculumFit,
  curriculumLists,
  curriculumOutsideWords,
  marketPercentile,
  passesCurriculumGate,
  stemLoose,
  CURRICULUM_GATE,
  CURRICULUM_SPEC,
  type CurriculumCoverage,
  type CurriculumFit,
  type SchoolLevel,
} from './textbook/curriculum'
// 자립성 자 — 세 축을 통과하고도 지문이 아닌 글이 있다(실측: PD 발췌의 69%).
export {
  standaloneFit,
  standaloneSignals,
  STANDALONE_GATE,
  STANDALONE_NARRATIVE_SPEC,
  STANDALONE_SPEC,
  type StandaloneFit,
  type StandaloneSignals,
} from './textbook/standalone'
// 초·중 원문 재고의 목표와 세는 법 — 스크립트와 Admin 화면이 같은 답을 하게 한다.
export {
  ADAPTED_FEED_ID,
  KID_BANDS,
  KID_FEED_ID,
  KID_SOURCE_TARGET,
  buildKidInventory,
  kidFeedLabel,
  type KidBand,
  type KidBandRow,
  type KidSourceInventory,
} from './textbook/kid-source'
// 교재에 실을 수 있는 원문인가 — 일곱 축 판정의 정본. 조판·스캔·Admin 화면이 함께 쓴다.
export {
  COMPOSABLE_GRADES,
  ELIGIBILITY_AXES,
  ELIGIBILITY_BAND_LABELS,
  ELIGIBILITY_SPEC_VERSION,
  GRADE_LABEL,
  GRADE_NEXT_STEP,
  isComposable,
  judgeSource,
  evaluateSource,
  type FinalSourceEligibility,
  type SourceEligibilityContext,
  schoolOfVLevel,
  tallyEligibility,
  type AxisVerdict,
  type EligibilityAxis,
  type EligibilityAxisId,
  type EligibilityGrade,
  type EligibilityTally,
  type SourceEligibility,
  type SourceEligibilityInput,
} from './textbook/source-eligibility'
export { SOURCE_POLICY_SELECT, sourceEligibilityInput } from './textbook/source-eligibility-row'
// 연령 × 유형별 원문 요건 — "이 지문을 왜 이 학년 이 유형에 썼나" 의 근거표.
export {
  FAMILY_LABEL,
  FAMILY_SOURCE,
  buildSourceRequirements,
  familyOf,
  type BandRequirements,
  type RequirementFamily,
  type TypeRequirement,
} from './textbook/source-requirements'
export {
  excerptForBand,
  fitExcerptToAnyBand,
  type ExcerptCandidate,
  type ExcerptFit,
} from './textbook/excerpt'
export { explainElementary } from './textbook/explain-items'
export { largestRemainder } from './textbook/compose-unit'
export {
  dropDuplicatedLeadWord,
  dropRepeatedTail,
  hasArticleChrome,
  countPassageWords,
  hasSensitiveTopic,
  hasUnbalancedParens,
  normalizeQuotes,
  normalizeSourceMarkup,
  pairStraightQuotes,
  stripSectionLabels,
  stripSpaceBeforePunct,
} from './textbook/csat-format'

// ── 교재 구성요소(apparatus) — "책으로서 시중만 한가" 를 재는 축 ──────────────
// 문항 지수(A1~A7)와 **다른 축**이다. 근거·기준선은 `textbook/apparatus.ts` 머리 주석.
export {
  TEXTBOOK_APPARATUS,
  APPARATUS_BY_KEY,
  APPARATUS_KEYS,
  MARKET_APPARATUS_COUNT,
  MARKET_APPARATUS_MEASURED_AT,
  apparatusIndex,
  apparatusTarget,
} from './textbook/apparatus'
export type { ApparatusKey, ApparatusSpec } from './textbook/apparatus'

// ── 발행 게이트 — 조판기가 자기 판정을 집행한다 ───────────────────────────────
// 판정만 하는 순수 함수다. 우회(`--allow-defects`)는 부르는 쪽의 일이다 —
// 근거와 차단/경고를 가른 이유는 `textbook/publish-gate.ts` 머리 주석.
export {
  judgePublish,
  formatGate,
  gateRecord,
  countTriPersonaPassed,
  REVIEW_PERSONA_QUORUM,
} from './textbook/publish-gate'

// ── 어느 권을 찍는가 — 카탈로그가 정의한 것만 ─────────────────────────────────
// 기본값으로 때우면 나오는 책과 남는 기록이 갈린다. 근거는 .
export { resolveVolumeTarget, formatVolumeTarget } from './textbook/volume-target'
export type { VolumeTarget } from './textbook/volume-target'
export type {
  GateSeverity,
  GateFinding,
  PublishGateInput,
  PublishGateVerdict,
} from './textbook/publish-gate'

// ── 권 서지 — 구성요소를 화면이 아니라 파이프라인이 만든다 ────────────────────
// 순수 함수다(DB 를 읽지 않는다). 근거는 `textbook/dossier.ts` 머리 주석.
export { buildDossier, SKELETON_ITEMS_PER_UNIT } from './textbook/dossier'
export type {
  DossierInput,
  DossierEntry,
  DossierFeature,
  DossierPlanDay,
  DossierPlanWeek,
  PrefaceCopy,
  VolumeDossier,
} from './textbook/dossier'

// ── 중복 방지 규약 — 목록기와 적재기가 같은 열쇠를 만들게 하는 한 벌 ──────────
// 왜 두 벌이면 안 되는지는 `ingest-article/source-key.ts` 머리 주석(실측 2026-09-07).
export {
  sourceKey,
  stableId,
  baseSourceKey,
  isCanonicalSourceKey,
  GOVERNED_SOURCES,
  SOURCE_KEY_SHAPE,
  UNGOVERNED_KNOWN_DIVERGENCE,
} from './ingest-article/source-key'
export type { GovernedSource, StableIdInput, ExcerptRange } from './ingest-article/source-key'

// 증분 커서 — 저장 위치·형식 규약 + 수확기 등록부.
export {
  HARVEST_CURSOR_VERSION,
  HARVEST_CURSOR_REGISTRY,
  harvestCursorPath,
  emptyHarvestCursor,
  readHarvestCursor,
  writeHarvestCursor,
  markSeen,
} from './ingest-article/harvest-cursor'
export type { HarvestCursor, HarvestRegistryEntry } from './ingest-article/harvest-cursor'
// 짧은 본문 — 버리지 않고 기사째 들고 나오는 오류(길이로 원문을 제외하지 않는다, 2026-09-23).
export { ShortBodyError, isShortBodyError } from './ingest-article/short-body'
export type { ShortBodyDetail } from './ingest-article/short-body'

// 유형 폭 — 사다리가 선언한 유형 대 지면에 실린 유형(`scripts/textbook/type-spread.mjs`).
export {
  MARKET_TYPE_MEDIAN,
  diagnoseMissingTypes,
  marketTypeMedianOfBand,
  marketTypeSampleOfBand,
  measureSpread,
  measureVolumeSpread,
  schoolOfBucket,
} from './textbook/type-spread'
export type {
  MarketPerSchoolMedian,
  MarketSchool,
  MissingCause,
  MissingTypeDiagnosis,
  SpreadReport,
  SpreadState,
  VolumeSpreadInput,
  VolumeTypeSpread,
} from './textbook/type-spread'

// 3인 검수 차단 사유의 계열 (`scripts/textbook/review-causes.mjs`).
export { CAUSE_LABEL, REVIEW_CAUSES, classifyCause, tallyCauses } from './textbook/review-cause'
export type { CauseReport, CauseTally, CauseVerdict, FindingRow, ReviewCause } from './textbook/review-cause'

// 검수 판 — 그 판정이 어느 문항을 보고 내려진 것인가(`textbook/review-digest.ts`).
export {
  REVIEW_DIGEST_LENGTH,
  canonicalJson,
  freshnessOf,
  reviewDigest,
  tallyFreshReviews,
} from './textbook/review-digest'
export type {
  CurrentDigests,
  DigestedReviewRow,
  FreshReviewTally,
  ReviewFreshness,
} from './textbook/review-digest'

// 발췌가 이야기 경계를 넘었는지(`textbook/story-seam.ts`). 해설 드레인에서 나온 결함 —
// 선집을 고정 길이 창으로 자르면 한 지문에 두 이야기가 담긴다.
export { storySeam } from './textbook/story-seam'
export {
  DEFECT_RULES,
  allDefects,
  firstDefect,
  isUsablePassage,
} from './textbook/extraction-defect'
export type { Defect, DefectId, DefectRule } from './textbook/extraction-defect'
export {
  bandFreedom,
  freedomIndex,
  mixFreedom,
  soloFreedom,
  soloReport,
} from './textbook/freedom'
export type {
  BandFreedom,
  FreedomCell,
  FreedomIndex,
  MixVerdict,
  SoloReport,
  SoloVerdict,
} from './textbook/freedom'

// PD 장문을 비중복 발췌 조각으로(`textbook/excerpt-chunks.ts`).
// `scripts/textbook/harvest-gutenberg-kid.mjs`(2026-09-24 퇴출로 삭제 — 이 모듈은 남는다) 안에 있던 것 — 시험을 붙일 수 없는 자리라
// 경계를 넘는 조각이 지면까지 갔다.
export { disjointChunks, looksLikeHeading } from './textbook/excerpt-chunks'
export type { ChunkBounds, ExcerptChunk, ParagraphUnit } from './textbook/excerpt-chunks'
// 권리 표지(DD-75) — 라이선스로 버리지 않고 원문마다 표지를 붙여 csat_fit.rights 로 넘긴다.
export { rightsClassOf, rightsTag } from './ingest-article/rights-tag'
export type { RightsClass, RightsEvidence, RightsTag, RightsTagInput } from './ingest-article/rights-tag'
// 계보 전방 기록(C1-01 · 2026-11-12) — 세트 run 참조 · 도서 수집 시각.
export {
  LINEAGE_UNDERIVABLE,
  bookHasFetchLineage,
  bookSourceFetchedAt,
  withRunLineage,
  wordSetHasRunReference,
  wordSetRunLineage,
} from './lineage/forward'
export type { WordSetRunLineage } from './lineage/forward'
export { storyweaverPdfRawBook, storyweaverPdfImageKey, storyweaverMirrorVia } from './ingest/storyweaver-pdf'
export type { PdfPage, StoryweaverPdfInput } from './ingest/storyweaver-pdf'

// apps/web/src/lib/play-video-sources/registry.ts
//
// **Play 영상 원천 레지스트리 — 외부 공개 라이선스 원천의 권리 규칙(정본).**
//
// 원천마다: 공식 도메인 · 허용 라이선스 · 활용 방식 · 출처 표기 템플릿 · 권리 함정 확인 목록 ·
// 시작 후보(공식 시리즈·목록 페이지). 시작 후보는 DB 에 자동으로 넣지 않는다 —
// 작업자가 화면에서 「후보로 담기」를 눌러야 행이 생긴다.
// 라이선스 사실은 2026-12-12 공식 페이지 조사 기준이다(si.edu·images.nasa.gov 는 직접 열람 불가 — 검색 발췌·공식 지침 기준). 원천 정책이 바뀌면 이 파일을 고치고
// 이미 승인한 후보는 근거 URL 을 다시 열어 재판정한다(권리 지문이 바뀌면 자동으로 후보로 돌아간다).

import type { PlayOutletId } from './play-readiness'

export type PlayVideoSourceId = 'voa' | 'storyweaver' | 'bookdash' | 'nasa' | 'smithsonian' | 'blender' | 'pexels'

/**
 * 활용 방식 — 같은 자료라도 어떻게 쓰느냐에 따라 권리 조건이 다르다.
 *   as_is   원본 영상을 그대로 재생 + 출처 표기
 *   overlay 원본 영상에 자체 내레이션·자막·낱말 퀴즈를 덧입힌 학습판
 *   remake  원문·삽화로 Play 가 새 영상(2.5D 모션·내레이션·문장 자막)을 만든다
 *   footage 자체 제작 영상의 장면 소재(낱말 동작 장면 등)로만 쓴다 — 원본 단독 재배포 금지
 */
export type PlayVideoUseMode = 'as_is' | 'overlay' | 'remake' | 'footage'
export type PlayVideoMediaKind = 'video' | 'book' | 'image' | 'audio'

export const USE_MODE_LABEL: Record<PlayVideoUseMode, string> = {
  as_is: '원본 그대로',
  overlay: '학습판 덧입히기',
  remake: '자체 영상 제작',
  footage: '장면 소재',
}
export const MEDIA_KIND_LABEL: Record<PlayVideoMediaKind, string> = { video: '영상', book: '그림책', image: '사진·그림', audio: '음원' }

export interface RightsCheck { id: string; label: string }

export interface StarterItem {
  externalId: string
  title: string
  series: string | null
  url: string
  mediaKind: PlayVideoMediaKind
  useMode: PlayVideoUseMode
  license: string
  durationSec?: number
  episodes?: number
  kidNote: string
  /** 아이 적합 검토 판정(전편 프레임·전 쪽을 본 날). 없으면 미검토. 사유는 kidNote. */
  review?: StarterReview
}

export interface StarterReview { verdict: 'fit' | 'hold' | 'unfit'; on: string }

export interface PlayVideoSourcePolicy {
  id: PlayVideoSourceId
  name: string
  /** 우선순위(작을수록 먼저 검증) */
  priority: number
  summary: string
  homeUrl: string
  licenseUrl: string
  /** 자료·근거 URL 이 속해야 하는 공식 도메인 */
  domains: readonly string[]
  /**
   * 원본 파일만 받는 배포 호스트(정확한 호스트명 일치 · 하위 도메인 불허). 공식 회차 페이지가 직접 링크하는
   * CDN 파일 주소용이며, 자료·라이선스 근거 주소는 여전히 `domains` 에 있어야 한다.
   */
  mediaHosts?: readonly string[]
  licenses: readonly string[]
  mediaKinds: readonly PlayVideoMediaKind[]
  useModes: readonly PlayVideoUseMode[]
  attributionRequired: boolean
  /** {title}·{url} 자리표시 */
  attributionTemplate: string
  rightsChecks: readonly RightsCheck[]
  starters: readonly StarterItem[]
  /** 이 원천 자료가 아이에게 닿는 Play 출구(play-readiness.ts PLAY_OUTLETS) */
  playOutlets: readonly PlayOutletId[]
  /** 원천 전체에 걸린 권리 차단 — 있으면 항목을 큐레이션하지 않는다(풀리는 조건을 함께 적는다) */
  playBlocker?: string
}

const COMMON_CHECKS: readonly RightsCheck[] = [
  { id: 'license_page', label: '이 자료의 라이선스 표시를 공식 페이지에서 직접 열어 확인했다' },
  { id: 'kid_content', label: '폭력·공포·광고·외부 링크 유도 장면이 아이에게 부적절하지 않다' },
]

export const PLAY_VIDEO_SOURCES: Record<PlayVideoSourceId, PlayVideoSourcePolicy> = {
  voa: {
    id: 'voa',
    name: 'VOA Learning English',
    priority: 1,
    summary: '미국 정부 제작 학습 영어 — 회화·어린이·어휘·발음·문법. Learning English 원문·MP3·사진·영상은 퍼블릭 도메인(교육·상업 재사용 가능, learningenglish.voanews.com 출처 표기). AP·Reuters·AFP 자료 제외. 2025-03 이후 신규 제작 중단 — 보관 회차를 쓴다. 고해상도 원본은 USAGM Direct(무료·가입).',
    homeUrl: 'https://learningenglish.voanews.com/',
    licenseUrl: 'https://learningenglish.voanews.com/p/6861.html',
    domains: ['learningenglish.voanews.com', 'voanews.com', 'usagm.gov'],
    // 회차 페이지(learningenglish.voanews.com/a/…)의 동영상 받기 링크가 가리키는 VOA 동영상 배포 호스트와
    // 그 주소가 이동하는 VOA 자체 배포 호스트(2026-12-13 확인).
    mediaHosts: ['voa-video-ns.akamaized.net', 'voa-video.voanews.eu'],
    licenses: ['VOA-public-domain'],
    mediaKinds: ['video', 'audio', 'image'],
    useModes: ['as_is', 'overlay', 'footage'],
    attributionRequired: true,
    attributionTemplate: '“{title}” ({url}). Source: VOA Learning English, learningenglish.voanews.com — Voice of America.',
    rightsChecks: [
      ...COMMON_CHECKS,
      { id: 'voa_own', label: '크레디트·캡션에 AP·Reuters·AFP·Getty 등 제3자 사진·영상·기사가 없다(VOA 자체 제작분만)' },
      { id: 'voa_music', label: '음악·외부 영상 클립 등 「VOA 프로그램 전용 라이선스」 자료가 섞이지 않았다' },
      { id: 'voa_endorse', label: 'Voice of America·VOA 이름과 로고를 Play 브랜딩·홍보에 쓰지 않는다(보증 암시 금지)' },
      { id: 'voa_page_live', label: '해당 회차 페이지가 아직 열리고, 원본은 그 페이지 또는 USAGM Direct 에서 받았다' },
    ],
    playOutlets: ['open_video_lesson'],
    playBlocker: 'VOA 영상은 스톡 사진·CG 를 크레디트 없이 섞어 voa_own(제3자 자료 없음)을 근거 있게 확인할 수 없다(2026-12-13 Anna·How to Pronounce 검토). VOA 에 사용 범위를 확인(외부 문의 — 사용자 승인)하기 전에는 큐레이션하지 않는다.',
    starters: [
      { externalId: 'voa-lle-anna-kids', title: "Let's Learn English with Anna", series: 'LLE with Anna', url: 'https://learningenglish.voanews.com/p/8326.html', mediaKind: 'video', useMode: 'overlay', license: 'VOA-public-domain', episodes: 40, kidNote: '8~12세 공식 어린이 시리즈 40편. 원본은 회차 페이지의 동영상 링크(mediaHosts)로 받는다. 2026-12-13 Lesson 1(301초) 검토 보류: 영어 자막이 화면에 이미 박혀 있어 Play 자막과 겹치고, 스톡 사진·영상으로 보이는 장면(1m12s 세 인물, 0m04s 콜라주, 3m56s 부엉이)이 VOA 자체 제작인지 페이지에 크레디트가 없어 voa_own 을 확인할 수 없으며, 실제 아이 참여자 얼굴이 나온다.', review: { verdict: 'hold', on: '2026-12-13' } },
      { externalId: 'voa-lle-anna-ko', title: "Let's Learn English with Anna (한국어 해설판)", series: 'LLE with Anna', url: 'https://learningenglish.voanews.com/p/8325.html', mediaKind: 'video', useMode: 'overlay', license: 'VOA-public-domain', episodes: 40, kidNote: '한국어 해설판 — 공개 회차 수는 페이지에 명시 없음.' },
      { externalId: 'voa-lle-level-1', title: "Let's Learn English Level 1", series: 'LLE Level 1', url: 'https://learningenglish.voanews.com/p/5644.html', mediaKind: 'video', useMode: 'overlay', license: 'VOA-public-domain', episodes: 52, kidNote: '성인 초급(Anna 의 직장 생활) — 초등 고학년 이상.' },
      { externalId: 'voa-lle-level-2', title: "Let's Learn English Level 2", series: 'LLE Level 2', url: 'https://learningenglish.voanews.com/p/6765.html', mediaKind: 'video', useMode: 'overlay', license: 'VOA-public-domain', episodes: 30, kidNote: '30과 + 복습 5편, 성인 일상 맥락 — 고학년 이상.' },
      { externalId: 'voa-english-in-a-minute', title: 'English in a Minute', series: 'English in a Minute', url: 'https://learningenglish.voanews.com/z/3619', mediaKind: 'video', useMode: 'as_is', license: 'VOA-public-domain', kidNote: '1분 관용어 — 아이에게 맞는 회차만 고른다.' },
      { externalId: 'voa-everyday-grammar-tv', title: 'Everyday Grammar TV', series: 'Everyday Grammar TV', url: 'https://learningenglish.voanews.com/z/4716', mediaKind: 'video', useMode: 'as_is', license: 'VOA-public-domain', kidNote: '영상 문법 — 목록에 비영상 Everyday Grammar 가 섞여 있다.' },
      { externalId: 'voa-news-words', title: 'News Words', series: 'News Words', url: 'https://learningenglish.voanews.com/z/3620', mediaKind: 'video', useMode: 'as_is', license: 'VOA-public-domain', kidNote: '시사 어휘 — 정치·사건 주제가 많아 낱말별로 고른다.' },
      { externalId: 'voa-how-to-pronounce', title: 'How to Pronounce', series: 'How to Pronounce', url: 'https://learningenglish.voanews.com/z/6042', mediaKind: 'video', useMode: 'as_is', license: 'VOA-public-domain', kidNote: '발음 — 한국어 화자용 편 있음. Play 소리 섬과 연결. 2026-12-13 「Clapping and Syllable Stress」(121초) 검토 보류: 강사 스튜디오 장면 사이에 스톡으로 보이는 달·우주인·지구·소행성 CG 가 크레디트 없이 들어가 voa_own 을 확인할 수 없고, 영어 자막 띠·VOA 로고가 전편에 박혀 있으며, 내용(meteorite strikes)이 V0 아이 수준이 아니다.', review: { verdict: 'hold', on: '2026-12-13' } },
      { externalId: 'voa-americas-presidents', title: "America's Presidents", series: "America's Presidents", url: 'https://learningenglish.voanews.com/p/6766.html', mediaKind: 'audio', useMode: 'footage', license: 'VOA-public-domain', episodes: 46, kidNote: '음원 프로그램(영상 아님) — 역사 주제, 고학년용 자체 영상 소재.' },
    ],
  },
  storyweaver: {
    id: 'storyweaver',
    name: 'StoryWeaver',
    priority: 2,
    summary: 'Pratham Books 의 어린이 그림책 — 책(글·삽화)은 CC BY 4.0 이라 자체 영상 도서로 개작할 수 있다. Readalong·YouTube 영상과 음원은 CC BY-NC-ND 4.0(상업·변형 불가) — 받지 않는다.',
    homeUrl: 'https://storyweaver.org.in/',
    licenseUrl: 'https://storyweaver.org.in/open-content',
    domains: ['storyweaver.org.in'],
    licenses: ['CC-BY-4.0'],
    mediaKinds: ['book', 'image'],
    useModes: ['remake'],
    attributionRequired: true,
    attributionTemplate: '“{title}” ({url}), written by <author>, illustrated by <illustrator>, published by <publisher> under a CC BY 4.0 license on StoryWeaver. Adapted into video by everyEn Play.',
    rightsChecks: [
      ...COMMON_CHECKS,
      { id: 'sw_book_ccby', label: '책 상세의 라이선스가 CC BY 4.0 이다(CC BY-NC·ND 아님)' },
      { id: 'sw_no_readalong', label: 'Readalong·YouTube 영상·내레이션 음원을 쓰지 않는다(CC BY-NC-ND 4.0) — 글·삽화만' },
      { id: 'sw_credits', label: '저자·삽화가·번역자·재편집자·후원기관 크레디트와 개작 사실을 공식 템플릿대로 넣었다' },
    ],
    playOutlets: ['original_book', 'play_edition', 'moving_storybook'],
    starters: [
      { externalId: 'sw-english-level-1', title: 'StoryWeaver English Level 1 books', series: 'English · Level 1', url: 'https://storyweaver.org.in/en/stories?language=English&level=1', mediaKind: 'book', useMode: 'remake', license: 'CC-BY-4.0', kidNote: 'Play V0 원천 레벨(Emergent·Level 1) — 기존 도서 선반과 같은 판정 기준.' },
      { externalId: 'sw-read-aloud-beginner', title: 'Read Aloud for Beginner Readers (list)', series: 'StoryWeaver lists', url: 'https://storyweaver.org.in/en/lists/22080-read-aloud-for-beginner-readers', mediaKind: 'book', useMode: 'remake', license: 'CC-BY-4.0', kidNote: '초급 낭독용 목록 — 책 단위로 라이선스를 다시 확인.' },
    ],
  },
  bookdash: {
    id: 'bookdash',
    name: 'Book Dash',
    priority: 3,
    summary: '공개 영어 그림책 200여 권 — CC BY 4.0 로 앱·YouTube 재출판, 오디오·애니메이션 제작, 번역, 판매까지 공식 허용. EPUB·편집 가능한 디자인 원본 제공.',
    homeUrl: 'https://bookdash.org/',
    licenseUrl: 'https://bookdash.org/re-using-the-book-dash-content/',
    domains: ['bookdash.org'],
    licenses: ['CC-BY-4.0'],
    mediaKinds: ['book', 'image'],
    useModes: ['remake'],
    attributionRequired: true,
    attributionTemplate: '“{title}” ({url}) — originally published by Book Dash under a Creative Commons CC BY 4.0 license, created by <author, illustrator, designer, editor>. Animated adaptation by everyEn Play.',
    rightsChecks: [
      ...COMMON_CHECKS,
      { id: 'bd_ccby', label: '책 판권면의 라이선스가 CC BY 4.0 이다' },
      { id: 'bd_credits', label: '작가·삽화가·디자이너·편집자 네 명과 각색 형태(애니메이션)를 크레디트에 적었다' },
      { id: 'bd_link_logo', label: 'bookdash.org 링크와 공식 Book Dash 로고 파일을 크레디트에 넣는다' },
      { id: 'bd_onboarding', label: 'Book Dash 재사용 온보딩 양식을 제출했다(공식 요청 사항)' },
    ],
    playOutlets: ['moving_storybook'],
    playBlocker: '공식 재사용 온보딩 양식(bd_onboarding) 제출 전 — 외부 제출이라 사용자 승인이 먼저다. 움직이는 그림책 영상 렌더러도 아직 없다.',
    starters: [
      { externalId: 'bd-english-books', title: 'Book Dash library (English)', series: 'Book Dash', url: 'https://bookdash.org/books/', mediaKind: 'book', useMode: 'remake', license: 'CC-BY-4.0', kidNote: '유아~초등 저학년 그림책 — 삽화를 새로 그리지 않고 움직이는 그림책으로.' },
      { externalId: 'bd-lets-go-looking', title: "Let's Go Looking", series: 'Book Dash', url: 'https://bookdash.org/books/lets-go-looking/', mediaKind: 'book', useMode: 'remake', license: 'CC-BY-4.0', kidNote: '영어 그림책 — 찾기 놀이 구조.' },
      { externalId: 'bd-i-can-do-it', title: 'I can do it!', series: 'Book Dash', url: 'https://bookdash.org/books/i-can-do-it/', mediaKind: 'book', useMode: 'remake', license: 'CC-BY-4.0', kidNote: '영어 그림책 — 동작 동사.' },
    ],
  },
  nasa: {
    id: 'nasa',
    name: 'NASA',
    priority: 4,
    summary: '우주·행성·지구 과학 — NASA 자체 제작물은 일반적으로 미국 저작권 대상이 아니다. 로고·휘장·식별 인물·제3자 저작물은 제한되고 NASA 보증을 암시하면 안 된다. 출처 표기(NASA).',
    homeUrl: 'https://images.nasa.gov/',
    licenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    domains: ['nasa.gov'],
    licenses: ['NASA-media-guidelines'],
    mediaKinds: ['video', 'image', 'audio'],
    useModes: ['as_is', 'overlay', 'footage'],
    attributionRequired: true,
    attributionTemplate: '“{title}” ({url}). Credit: NASA. NASA does not endorse everyEn Play.',
    rightsChecks: [
      ...COMMON_CHECKS,
      { id: 'nasa_logo', label: 'NASA 미트볼·웜 로고·휘장이 화면에 나오지 않고 장식·브랜드로 쓰지 않는다' },
      { id: 'nasa_people', label: '식별 가능한 우주비행사·직원을 보증·홍보처럼 쓰지 않는다' },
      { id: 'nasa_third_party', label: '크레디트에 NASA 외 저작권자(대학·기업·ESA 등) 표시가 없다' },
      { id: 'nasa_editorial', label: '광고·홍보물이 아닌 교육 콘텐츠로 쓰고, NASA 휘장을 AI 생성 이미지와 함께 쓰지 않는다' },
    ],
    playOutlets: ['open_video_lesson', 'scene_footage'],
    starters: [
      { externalId: 'nasa-image-video-library', title: 'NASA Image and Video Library', series: 'Space Explorers', url: 'https://images.nasa.gov/', mediaKind: 'video', useMode: 'overlay', license: 'NASA-media-guidelines', kidNote: '태양계·우주 탐사 실사 — 로고·인물 장면 주의.' },
      { externalId: 'nasa-images-api-moon', title: 'NASA Images API — moon videos', series: 'Space Explorers', url: 'https://images-api.nasa.gov/search?media_type=video&q=moon', mediaKind: 'video', useMode: 'footage', license: 'NASA-media-guidelines', kidNote: '키 없는 공개 검색 API — 항목별 크레디트 확인.' },
    ],
  },
  smithsonian: {
    id: 'smithsonian',
    name: 'Smithsonian Open Access',
    priority: 5,
    summary: '역사·동물·문화·자연사 — CC0 아이콘이 붙은 미디어만 상업 이용 가능(“Usage conditions apply” 는 불가). CC0 는 저작권만 다루므로 초상·상표는 따로 본다.',
    homeUrl: 'https://www.si.edu/openaccess',
    licenseUrl: 'https://www.si.edu/termsofuse',
    domains: ['si.edu'],
    licenses: ['CC0-1.0'],
    mediaKinds: ['image', 'video', 'audio'],
    useModes: ['footage', 'remake'],
    attributionRequired: false,
    attributionTemplate: '“{title}” ({url}) — courtesy of Smithsonian Institution, CC0.',
    rightsChecks: [
      ...COMMON_CHECKS,
      { id: 'si_cc0', label: '항목 상세에 CC0 표시가 있다(Usage Conditions Apply 아님)' },
      { id: 'si_media_cc0', label: '메타데이터가 아니라 쓰려는 미디어 파일 자체가 CC0 다(API usage.access = CC0)' },
      { id: 'si_endorse', label: 'Smithsonian 이름·로고로 보증을 암시하지 않고, 인물·상표가 주요 대상이 아니다' },
    ],
    playOutlets: ['scene_footage'],
    starters: [
      { externalId: 'si-open-access-cc0', title: 'Smithsonian Open Access (CC0 media only)', series: 'Amazing Animals · Time Machine', url: 'https://www.si.edu/openaccess', mediaKind: 'image', useMode: 'footage', license: 'CC0-1.0', kidNote: '동물·공룡·우주 유물 — CC0 아이콘 항목만.' },
      { externalId: 'si-3d-cc0', title: 'Smithsonian 3D (CC0)', series: 'Time Machine', url: 'https://3d.si.edu/cc0', mediaKind: 'image', useMode: 'remake', license: 'CC0-1.0', kidNote: '3D 모델 — 자체 영상의 회전 장면 소재.' },
    ],
  },
  blender: {
    id: 'blender',
    name: 'Blender Studio Open Movies',
    priority: 6,
    summary: '고품질 3D 단편 — 작품마다 원 공개 라이선스(CC BY 2.5·3.0·4.0)를 기록하고 자체 영어 내레이션·표현·낱말 퀴즈를 덧입힌다. Agent 327 은 CC BY-ND 라 제외. Elephants Dream·Sintel·Tears of Steel·Cosmos Laundromat·Sprite Fright·Charge 는 폭력·공포 소재로 아이 부적합.',
    homeUrl: 'https://studio.blender.org/films/',
    licenseUrl: 'https://studio.blender.org/terms-and-conditions',
    domains: ['blender.org'],
    licenses: ['CC-BY-4.0', 'CC-BY-3.0', 'CC-BY-2.5'],
    mediaKinds: ['video'],
    useModes: ['as_is', 'overlay'],
    attributionRequired: true,
    attributionTemplate: '“{title}” (CC) Blender Foundation | studio.blender.org ({url}). English captions and word quiz added by everyEn Play.',
    rightsChecks: [
      ...COMMON_CHECKS,
      { id: 'bl_film_license', label: '작품의 원 공개 라이선스가 CC BY(ND·NC 아님)이다 — Agent 327 등 ND 작품 제외' },
      { id: 'bl_violence', label: '전편을 시청하거나 촘촘한 프레임 표본으로 확인했고, 전투·공포·위협 장면이 없거나 Play 판에서 잘라냈다(확인 방식은 판정 사유에 적는다)' },
      { id: 'bl_music', label: '음악·음향 트랙이 같은 CC BY 범위다(copyrighted 표시 자료 제외)' },
      { id: 'bl_logo_credits', label: 'Blender·작품 로고를 Play 브랜딩에 쓰지 않고, 전편 사용 시 엔딩 크레디트를 유지한다' },
    ],
    playOutlets: ['open_video_lesson'],
    starters: [
      { externalId: 'blender-spring', title: 'Spring (2019)', series: 'Blender Open Movie', url: 'https://studio.blender.org/projects/spring/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-4.0', durationSec: 464, kidNote: '부적합(2026-12-13 프레임 전편 확인) — 84~340초 거대 정령·해골 형상, 개의 혼이 빠져나가는 장면, 정령 발이 소녀를 내리찍는 장면(전편 재생이라 피할 수 없다). 공식 PG 6+ · CC BY 4.0 확인.', review: { verdict: 'unfit', on: '2026-12-13' } },
      { externalId: 'blender-caminandes-1', title: 'Caminandes 1: Llama Drama (2013)', series: 'Caminandes', url: 'https://studio.blender.org/projects/caminandes-2/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-3.0', durationSec: 90, kidNote: '부적합(2026-12-13 AI 독립 검수 reject) — 라마가 차 다니는 도로로 뛰어들어 부딪혀 뒤집힌다: 아이가 따라 할 수 있는 도로 위험 행동. 영상은 caminandes-2 프로젝트 자산 2362. 엔딩 카드·2013 원 페이지가 CC BY 3.0 이라 3.0 으로 적는다(자산 표기는 4.0, 2026-12-13 확인).', review: { verdict: 'unfit', on: '2026-12-13' } },
      { externalId: 'blender-caminandes-2', title: 'Caminandes 2: Gran Dillama (2013)', series: 'Caminandes', url: 'https://studio.blender.org/projects/caminandes-2/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-3.0', durationSec: 146, kidNote: '대사 없음 — 아이 적합(전기 울타리 슬랩스틱). 영화 엔딩 카드가 CC BY 3.0 이라 3.0 으로 적는다(2026-12-13 확인).', review: { verdict: 'fit', on: '2026-12-13' } },
      { externalId: 'blender-caminandes-3', title: 'Caminandes 3: Llamigos (2016)', series: 'Caminandes', url: 'https://studio.blender.org/projects/caminandes-3/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-4.0', durationSec: 150, kidNote: '대사 없음, 라마·펭귄 열매 다툼 — 아이 적합.', review: { verdict: 'fit', on: '2026-12-13' } },
      { externalId: 'blender-daily-dweebs', title: 'The Daily Dweebs (2017)', series: 'Blender Open Movie', url: 'https://studio.blender.org/projects/dailydweebs/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-4.0', durationSec: 60, kidNote: '대사 없음, 강아지 감정 코미디 — 아이 적합.', review: { verdict: 'fit', on: '2026-12-13' } },
      { externalId: 'blender-wing-it', title: 'Wing It! (2023)', series: 'Blender Open Movie', url: 'https://studio.blender.org/projects/wing-it/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-4.0', durationSec: 238, kidNote: '고양이·개 우주선 슬랩스틱 — 시청 확인 권장.', review: { verdict: 'fit', on: '2026-12-13' } },
      { externalId: 'blender-singularity', title: 'Singularity (2026)', series: 'Blender Open Movie', url: 'https://studio.blender.org/projects/singularity/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-4.0', durationSec: 391, kidNote: '부적합(2026-12-13 프레임 검토) — 블랙홀로 빨려 드는 종말 추격과 강한 섬광이 길게 이어진다.', review: { verdict: 'unfit', on: '2026-12-13' } },
      { externalId: 'blender-big-buck-bunny', title: 'Big Buck Bunny (2008)', series: 'Blender Open Movie', url: 'https://studio.blender.org/projects/big-buck-bunny/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-3.0', durationSec: 635, kidNote: '부적합(2026-12-13 AI 독립 검수 reject · 민감 구간 9곳 촘촘히) — 나비를 돌로 죽이고 날개를 뜯는 장면, 무기·말뚝 함정·투석기, 괴롭힘. 전편 재생이라 자막으로 피할 수 없다.', review: { verdict: 'unfit', on: '2026-12-13' } },
      { externalId: 'blender-glass-half', title: 'Glass Half (2015)', series: 'Blender Open Movie', url: 'https://studio.blender.org/projects/glass-half/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-3.0', durationSec: 193, kidNote: '부적합(2026-12-13 프레임 전편 확인) — 와인잔이 거의 전편의 중심, 대사로 끌고 가는 어른 말다툼, 어두운 미술 패널. 라이선스 표기도 프로젝트 3.0 · 엔딩 4.0 으로 엇갈린다.', review: { verdict: 'unfit', on: '2026-12-13' } },
      { externalId: 'blender-hero', title: 'Hero (2018)', series: 'Blender Open Movie', url: 'https://studio.blender.org/projects/hero/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-4.0', durationSec: 237, kidNote: '2D 액션 — 폭력 수준 시청 확인.' },
      { externalId: 'blender-coffee-run', title: 'Coffee Run (2020)', series: 'Blender Open Movie', url: 'https://studio.blender.org/projects/coffee-run/', mediaKind: 'video', useMode: 'overlay', license: 'CC-BY-4.0', durationSec: 185, kidNote: '대사 없음 — 이별 기억·묘지 장면으로 정서적으로 무겁다.' },
    ],
  },
  pexels: {
    id: 'pexels',
    name: 'Pexels',
    priority: 7,
    summary: '실사 영상·사진 — 상업 사용 가능·표기 불필요. 변형 없는 판매·재배포, 대량·체계적 복제, 유사 서비스 구축 금지. 모델·재산 동의는 보증하지 않는다. 낱말 동작(surfing·cooking 등) 장면 소재로만 쓴다.',
    homeUrl: 'https://www.pexels.com/videos/',
    licenseUrl: 'https://www.pexels.com/license/',
    domains: ['pexels.com'],
    licenses: ['Pexels-License'],
    mediaKinds: ['video', 'image'],
    useModes: ['footage'],
    attributionRequired: false,
    attributionTemplate: '“{title}” — video from Pexels ({url}).',
    rightsChecks: [
      ...COMMON_CHECKS,
      { id: 'px_transformed', label: '영어 대본·내레이션·교육 편집으로 새 영상의 일부로만 쓴다(원본 단독 제공·판매 없음)' },
      { id: 'px_people', label: '식별 가능한 인물을 부정적·보증처럼 묘사하지 않는다' },
      { id: 'px_brands', label: '상표·로고·특정 건물이 화면의 주요 대상이 아니다' },
      { id: 'px_bulk', label: '한 편씩 골라 담았다 — API 대량·체계적 복제가 아니다' },
    ],
    playOutlets: ['scene_footage'],
    starters: [
      { externalId: 'pexels-action-verbs', title: 'Pexels videos — action verbs (surfing · hiking · cooking)', series: 'Word in Action', url: 'https://www.pexels.com/search/videos/surfing/', mediaKind: 'video', useMode: 'footage', license: 'Pexels-License', kidNote: '동사 낱말을 실제 행동 장면으로 보여 주는 소재.' },
      { externalId: 'pexels-videos', title: 'Pexels free stock videos', series: 'Word in Action', url: 'https://www.pexels.com/videos/', mediaKind: 'video', useMode: 'footage', license: 'Pexels-License', kidNote: '배경·장면 소재 — 인물·로고 화면 확인.' },
    ],
  },
}

export const PLAY_VIDEO_SOURCE_IDS = (Object.keys(PLAY_VIDEO_SOURCES) as PlayVideoSourceId[]).sort((a, b) => PLAY_VIDEO_SOURCES[a].priority - PLAY_VIDEO_SOURCES[b].priority)

export function sourcePolicy(id: PlayVideoSourceId): PlayVideoSourcePolicy {
  const policy = PLAY_VIDEO_SOURCES[id]
  if (!policy) throw new Error('지원하지 않는 원천입니다.')
  return policy
}

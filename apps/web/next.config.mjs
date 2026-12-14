// apps/web/next.config.mjs
import fs from 'node:fs'
import path from 'node:path'
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from 'next/constants.js'
import { pruneDistDirs } from './scripts/dist-dir-retention.mjs'
import { selectPilotTsconfig } from './scripts/pilot-tsconfig.mjs'

// ══════════════════════════════════════════════════════════════════
// distDir 소유권 — dev 서버가 쓰는 디렉터리를 빌드가 지우지 못하게 한다
// ══════════════════════════════════════════════════════════════════
// 2026-08-30 실측 사고: `next dev` 가 뜬 채로 다른 세션이 `npx next build` 를
// 돌렸다. 빌드가 `.next/static` 을 비우는데 dev 서버의 매니페스트는 이미 낸
// 청크를 계속 가리켜서 `/_next/static/css/app/layout.css` 가 404 →
// **모든 화면이 CSS 없이** 렌더됐다(sr-only 텍스트·아이콘 대체 문자까지 노출).
// dev 서버는 살아 있고 HTML 은 정상이라 "스타일만 안 먹는다" 로 보여 원인이 안 보인다.
//
// 규약(NEXT_DIST_DIR)만으로는 못 막는다 — 규약을 모르는 `npx next build` 한 줄이면
// 재현된다. 그래서 두 겹으로 막는다:
//   ① dev 는 기본값부터 `.next-dev` — 빌드가 지우는 `.next` 와 애초에 겹치지 않는다.
//   ② 빌드는 대상 distDir 에 살아 있는 dev 서버의 소유권 표식이 있으면 즉시 실패한다.
const OWNER_FILE = '.dev-server-owner.json'
/** 표식을 stale 로 볼 시간. dev 서버가 60초마다 touch 하므로 그 3배. */
const OWNER_STALE_MS = 3 * 60_000

/**
 * 한 실행(부모 CLI + 자식 start-server)을 묶는 표식.
 *
 * 부모가 처음 만들고 `process.env` 에 넣으면 **자식이 물려받는다**. 그래서
 * "남의 dev 서버인가" 를 PID 가 아니라 이 값으로 가른다 — PID 로 가르면
 * 자식이 자기 부모를 남으로 보고 못 뜬다.
 */
const DEV_GROUP_ENV = 'VOCAFLOW_DEV_GROUP'

/**
 * **같은 distDir 에 dev 서버 둘이 붙는 것을 막는다.**
 *
 * ── 2026-09-06 실측 사고 ────────────────────────────────────────────
 * `next dev` 두 개가 1분 간격으로 떴다(10:56 · 10:57). 포트는 하나만 잡으므로
 * 나중 것이 3000 을 쓰고 앞의 것은 **아무도 안 부르는데 살아서 같은 `.next-dev` 를
 * 계속 쓴다.** 두 컴파일러가 한 디렉터리에 청크를 쓰면 모듈 그래프가 어긋나
 * 한 라우트만 500 이 된다:
 *
 *     TypeError: __webpack_modules__[moduleId] is not a function
 *       at (rsc)/./src/lib/learner/today-blocks.ts
 *
 * 다른 라우트는 멀쩡하고 서버는 살아 있어서 **코드를 의심하게 된다** — 실제로
 * 라우트 캐시를 지우고 파일을 touch 해도 안 낫는다(메모리 그래프가 깨진 것이라).
 *
 * 위 `assertDistDirFree` 는 **빌드↔dev** 만 막았다. dev↔dev 는 뚫려 있었다.
 *
 * ⚠️ 재시작을 막지 않는다: 표식의 PID 가 죽었거나 heartbeat 이 끊겼으면 통과시킨다.
 *   강제 종료로 남은 표식도 PID 확인에서 걸러진다.
 */
function assertNoRivalDevServer(distDir, group) {
  if (process.env.NEXT_ALLOW_DUAL_DEV === '1') return
  let owner
  let touchedAt
  try {
    const file = ownerPath(distDir)
    owner = JSON.parse(fs.readFileSync(file, 'utf8'))
    touchedAt = fs.statSync(file).mtimeMs
  } catch {
    return // 표식이 없다 = 아무도 안 쓴다
  }
  if (!owner?.pid) return
  if (owner.group && owner.group === group) return // 같은 실행의 부모/자식
  if (owner.pid === process.pid) return
  // ⚠️ **자식이 자기 부모를 남으로 보는 것을 막는다.** `next dev` 는 CLI(부모)가 설정을
  //   읽어 표식을 쓴 뒤 start-server(자식)를 fork 하는데, 부모가 `process.env` 에 넣은
  //   조 번호는 자식에게 안 넘어간다(실측 2026-09-06 — 자식이 부모를 보고 즉시 죽었다).
  //   fork 라 자식의 ppid 가 곧 부모다.
  if (owner.pid === process.ppid) return
  if (Date.now() - touchedAt > OWNER_STALE_MS) return // heartbeat 끊긴 유령 표식
  try {
    process.kill(owner.pid, 0) // 살아 있는지만 본다
  } catch {
    return // 죽은 PID
  }
  throw new Error(
    [
      '',
      `dev 서버가 이미 "${distDir}" 를 쓰고 있다 (PID ${owner.pid}, ${owner.startedAt} 기동).`,
      '둘이 같은 distDir 에 청크를 쓰면 모듈 그래프가 어긋나 일부 라우트만 500 이 된다',
      '(__webpack_modules__[moduleId] is not a function) — 서버는 살아 있어서 원인이 안 보인다.',
      '',
      '  이미 뜬 서버를 쓴다:    http://localhost:3000',
      '  따로 띄워야 한다면:      NEXT_DIST_DIR=.next-dev2 PORT=3001 pnpm --filter web dev',
      '',
      `표식이 잘못 남은 것이라면 ${path.join(distDir, OWNER_FILE)} 를 지운다.`,
      '',
    ].join('\n'),
  )
}

function ownerPath(distDir) {
  return path.join(process.cwd(), distDir, OWNER_FILE)
}

/**
 * dev 서버가 자기 distDir 에 소유권을 남기고, 죽을 때 지운다.
 *
 * `next dev` 는 부모(CLI)와 자식(start-server) **두 프로세스**가 각각 이 설정을 읽는다.
 * 그래서 ① 표식은 마지막에 쓴 쪽 PID 를 갖고 ② 지울 때는 **내 PID 로 적힌 것만** 지운다
 * (부모가 먼저 끝나며 자식의 표식을 지워 보호가 조용히 풀리는 것을 막는다).
 * heartbeat 도 touch 가 아니라 다시 쓰기다 — 표식이 사라졌으면 스스로 되살린다.
 *
 * `next start` 도 같은 표식을 남긴다(`rivalCheck: false`) — 그래야 빌드 시점의 사본 정리
 * (`scripts/dist-dir-retention.mjs`)가 서빙 중인 사본을 지우지 않는다. start 끼리는 한 사본을
 * 함께 읽어도 깨지지 않으므로 dev 와 달리 경쟁 검사를 하지 않는다.
 */
function claimDistDir(distDir, { rivalCheck = true } = {}) {
  const file = ownerPath(distDir)
  // 부모(CLI)가 조 번호를 만들고 환경으로 넘긴다 — 자식(start-server)이 물려받아
  // 자기 부모를 "남의 서버" 로 오해하지 않는다.
  let group = process.env[DEV_GROUP_ENV]
  if (!group) {
    group = `${process.pid}-${Date.now().toString(36)}`
    process.env[DEV_GROUP_ENV] = group
  }
  // ⚠️ 표식을 쓰기 **전에** 본다 — 먼저 쓰면 남의 표식을 덮어 검사가 무의미해진다.
  if (rivalCheck) assertNoRivalDevServer(distDir, group)
  const stamp = () => {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(
      file,
      JSON.stringify(
        { pid: process.pid, group, startedAt: new Date().toISOString(), cwd: process.cwd() },
        null,
        2,
      ),
    )
  }
  try {
    stamp()
  } catch {
    return // 표식을 못 써도 dev 는 떠야 한다 — 보호가 약해질 뿐이다
  }
  // PID 재사용으로 죽은 표식이 살아 있는 것처럼 보이는 것을 막는 heartbeat.
  // unref — 이 타이머가 프로세스를 붙잡아 두면 안 된다.
  const beat = setInterval(() => {
    try {
      stamp()
    } catch {
      /* 다음 박동에 다시 시도한다 */
    }
  }, 60_000)
  beat.unref?.()
  const drop = () => {
    try {
      const cur = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (cur?.pid === process.pid) fs.rmSync(file, { force: true })
    } catch {
      /* 없거나 남의 것이다 — 건드리지 않는다 */
    }
  }
  process.once('exit', drop)
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.once(sig, () => {
      drop()
      process.exit(0)
    })
  }
}

/** 빌드가 지우려는 distDir 을 살아 있는 dev 서버가 쓰고 있으면 던진다. */
function assertDistDirFree(distDir) {
  if (process.env.NEXT_ALLOW_DIST_CLOBBER === '1') return
  let owner
  let touchedAt
  try {
    const file = ownerPath(distDir)
    owner = JSON.parse(fs.readFileSync(file, 'utf8'))
    touchedAt = fs.statSync(file).mtimeMs
  } catch {
    return // 표식이 없다 = 아무도 안 쓴다
  }
  if (!owner?.pid || owner.pid === process.pid) return
  if (Date.now() - touchedAt > OWNER_STALE_MS) return // heartbeat 끊긴 유령 표식
  try {
    process.kill(owner.pid, 0) // 살아 있는지만 본다 — 시그널을 보내지 않는다
  } catch {
    return // 죽은 PID
  }
  throw new Error(
    [
      '',
      `이 빌드는 서버(PID ${owner.pid}, ${owner.startedAt} 기동)가 쓰는 중인 "${distDir}" 를 지우려 했다.`,
      '그대로 두면 서버는 살아 있는데 정적 자산만 사라져 모든 화면이 CSS 없이 렌더된다.',
      '',
      '  검증 빌드:  NEXT_DIST_DIR=.next-verify pnpm --filter web build',
      '  배포 빌드:  dev 서버를 먼저 종료한 뒤 다시 실행',
      '',
      `표식이 잘못 남은 것이라면 ${path.join(distDir, OWNER_FILE)} 를 지운다.`,
      '',
    ].join('\n'),
  )
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // dev 전용 — 기본(60초 · 페이지 5개)이면 긴 걷기 중 /csat/item 엔트리가 버려져, 뒤늦게 부르는
  // 지연 청크(pdfjs-dist · ItemPaper 의 devPaper)가 404 가 된다(2026-11-22 dev3107 로그: 404 직후 /_not-found 컴파일).
  onDemandEntries: { maxInactiveAge: 15 * 60 * 1000, pagesBufferLength: 20 },
  /**
   * **옛 교재 주소를 살린다.**
   *
   * ── 왜 여기인가 (실측 2026-09-12) ─────────────────────────────────
   * 권의 주소가 `step` 하나였다가 `(series, step)` 으로 바뀌었다 — 주소에 시리즈가 없어서
   * 어휘·구문 시리즈가 **학습자에게 도달하지 않았다**(단이 정의되고 재고도 찼는데).
   *
   * 처음에는 옛 경로(`[step]/page.tsx`)를 리다이렉트 껍데기로 남겼는데, Next 가 **부팅을
   * 거부했다**: `You cannot use different slug names for the same dynamic path
   * ('series' !== 'step')`. 같은 자리에 이름이 다른 동적 조각을 둘 수 없다.
   * ⚠️ 그때 타입체크와 학습자 회귀 353개가 **전부 통과했다** — 앱은 뜨지도 않는데.
   *   라우팅은 돌려 봐야 안다.
   *
   * 그래서 파일이 아니라 설정으로 보낸다. 지우면 북마크·공유 링크·검색 색인이 404 가 되는데,
   * 그 링크들은 **화면보다 오래 산다**.
   *
   * · 숫자만 잡는다(`(\\d+)`) — `/library/textbooks/vocab/5` 같은 새 주소를 건드리지 않는다.
   * · `permanent: true`(308) — 이 주소는 돌아오지 않는다. 검색 엔진이 색인을 옮기고
   *   브라우저가 다음부터 곧장 새 주소로 간다.
   * · 독해로 보낸다 — 이 주소가 가리킬 수 있었던 것은 독해뿐이다(매대 함수가 독해 사다리만
   *   읽었으므로 다른 시리즈는 학습자 화면에 존재한 적이 없다). 추측이 아니라 사실이다.
   */
  async rewrites() {
    // Public product address; the existing implementation keeps its data contracts.
    return [
      { source: '/everyen/play', destination: '/kids' },
      { source: '/everyen/play/course', destination: '/kids/course' },
      { source: '/everyen/play/complete', destination: '/kids/complete' },
      { source: '/everyen/play/assessment', destination: '/kids/assessment' },
    ]
  },
  async redirects() {
    return [
      {
        // /library 진입 → 첫 면(도서). 페이지 redirect() 는 스트리밍 응답에 0초 meta refresh 를 남겨
        // axe meta-refresh(critical)로 잡혔다(R0-A11Y 2026-11-12). 설정 리다이렉트는 HTTP 307 로 끝난다.
        source: '/library',
        destination: '/library/books',
        permanent: false,
      },
      {
        source: '/library/textbooks/:step(\\d+)',
        destination: '/library/textbooks/reading/:step',
        permanent: true,
      },
      {
        // 이 주소는 **로그인 복귀 경로**로도 쓰였다 — 404 면 「로그인했더니 아무것도 없다」가 된다.
        source: '/library/textbooks/:step(\\d+)/practice',
        destination: '/library/textbooks/reading/:step/practice',
        permanent: true,
      },
    ]
  },
  // v06.92 — 프로덕션 빌드 복구: SWC minifier 가 @mintplex-labs/piper-tts-web
  // (onnxruntime-web 번들, EchoMatch)을 parse 못해 `next build` 가
  // "failed to parse input file: Syntax Error" 로 실패. Terser minifier 로 폴백.
  // (기존 main 부터 깨진 상태 — CI 가 typecheck/lint 만 게이트해 미발견.)
  swcMinify: false,
  // 공유 PC의 전체 CPU 수만큼 Terser Worker를 만들면 큰 청크 전달 중
  // DataCloneError/OOM이 난다(2026-10-21 격리 빌드 실측). 빌드 병렬도를 제한한다.
  experimental: {
    cpus: 2,
    // pdfjs 는 워커 파일을 상대 경로로 찾는다 — 번들하면 .next 안에서 못 찾아 Book Dash 입고가 실패한다(2026-12-13).
    serverComponentsExternalPackages: ['pdfjs-dist', '@napi-rs/canvas'],
    // Private worksheet originals must accompany the authenticated delivery and
    // existing press admission routes; they are never copied into public/.
    outputFileTracingIncludes: {
      '/kids': ['./content/play-worksheets/*.html'],
      '/everyen/play': ['./content/play-worksheets/*.html'],
      '/everyen/play/worksheets/*': ['./content/play-worksheets/*.html'],
      '/admin/csat/press': ['./content/play-worksheets/*.html'],
    },
  },
  // v06.92 — 기존 lint 부채(74건)로 `next build` 산출물 생성이 막혀 임시로 lint 를 빌드에서 분리했었음.
  // v06.117 — 부채 청산 완료(`next lint` = 0 error / 6 warning). 빌드-타임 lint 게이트 복원.
  //   build 는 error 만 차단(warning 은 통과) — exhaustive-deps 잔여 6건은 warning 이라 무영향.
  //   typecheck 는 계속 강제 (ignoreBuildErrors 두지 않음).
  eslint: { ignoreDuringBuilds: false },
  // distDir 은 아래 defineConfig 가 phase 별로 채운다 —
  // dev = `.next-dev`(빌드가 지우는 `.next` 와 분리) · build/start = `.next`.
  // NEXT_DIST_DIR 로 언제든 덮어쓸 수 있다(검증 빌드 격리용).
  // Workspace 패키지의 .js extension import (Node ESM 컨벤션) 를
  // Next.js webpack 이 해석하도록 transpilePackages 등록.
  // - @vocaflow/vcb-core: lemma + Supabase admin client
  // - @vocaflow/vcb-curate-core: curation/precheck/publish 비즈니스 로직
  // - @vocaflow/wlp: winkNLP processor + QA rules
  // - @vocaflow/types: DB row 타입
  // - @vocaflow/design-tokens: CSS 변수
  // - @vocaflow/ui-shared: 공유 UI 로직
  // - @vocaflow/video-factory: 영상 id 규칙(공장과 앱의 단일 출처)
  transpilePackages: [
    '@vocaflow/vcb-core',
    '@vocaflow/vcb-curate-core',
    '@vocaflow/wlp',
    '@vocaflow/types',
    '@vocaflow/design-tokens',
    '@vocaflow/ui-shared',
    '@vocaflow/video-factory',
  ],
  // 도서 원천 표지/삽화 이미지 (next/image 서버 캐시·webp·리사이즈). 핫링크 회피 + 최적화.
  //   - Project Gutenberg: pg{id}.cover.medium.jpg
  //   - Standard Ebooks: og:image (CC0)
  //   - StoryWeaver(Pratham): 표지·삽화 = GCS 버킷 static.storyweaver.org.in (CC BY 4.0)
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'www.gutenberg.org' },
      { protocol: 'https', hostname: 'standardebooks.org' },
      {
        protocol: 'https',
        hostname: 'storage.googleapis.com',
        pathname: '/static.storyweaver.org.in/**',
      },
      // 보관한 표지(a733cd371 이후 시드 표지보다 우선) = 프로젝트 공개 스토리지. 없으면 /library/books 가 통째로 오류 화면.
      {
        protocol: 'https',
        hostname: 'jajenrevcbmrpaliomxv.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  // v06.32 — Windows dev server watchpack 가 시스템 파일 (pagefile/hiberfil/swapfile)
  // lstat 시도 시 EINVAL 발생. node_modules + .next + .git + Windows 시스템 파일 제외.
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ...(config.watchOptions ?? {}),
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/.next*/**',
          'C:/pagefile.sys',
          'C:/hiberfil.sys',
          'C:/swapfile.sys',
          'C:/DumpStack.log.tmp',
        ],
      }
      // Windows dev 안정화 — webpack FS 캐시(.next/cache/**/*.pack.gz)의 rename 이
      // 백신 파일락/디스크 압박으로 간헐 실패(ENOENT) → vendor-chunks 손상 → 라우트 404/500·서버 사망.
      // Windows 한정으로 메모리 캐시 전환해 pack.gz 쓰기 자체를 제거(cold-start 소폭 느려지나 손상 근절).
      // (mac/linux 는 FS 캐시 유지 — 문제없고 재시작 캐시가 더 빠름.)
      if (process.platform === 'win32') config.cache = { type: 'memory' }
    }
    return config
  },
}

/**
 * phase 별 distDir 결정 + 소유권 처리.
 * dev 가 `.next` 를 안 쓰므로, 규약을 모르는 `npx next build` 가 돌아도 dev 서버는 멀쩡하다.
 */
export default (phase) => {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER
  const distDir = process.env.NEXT_DIST_DIR || (isDev ? '.next-dev' : '.next')
  if (isDev) claimDistDir(distDir)
  else if (phase === PHASE_PRODUCTION_SERVER) claimDistDir(distDir, { rivalCheck: false })
  else if (phase === PHASE_PRODUCTION_BUILD) {
    assertDistDirFree(distDir)
    // 검증 빌드가 회차마다 새 이름으로 쌓은 사본을 정리한다(2026-10-21 한 워크트리 25.8 GB).
    // 빌드 프로세스 트리에서 한 번만 — 자식(worker)이 설정을 다시 읽어도 반복하지 않는다.
    if (process.env.NEXT_KEEP_DIST_DIRS !== '1' && !process.env.VOCAFLOW_DIST_PRUNED) {
      process.env.VOCAFLOW_DIST_PRUNED = '1'
      try {
        pruneDistDirs({ webDir: process.cwd(), target: distDir, now: Date.now(), log: console.log })
      } catch (err) {
        console.warn(`[distDir 보존 한도] 정리 건너뜀: ${err instanceof Error ? err.message : err}`)
      }
    }
  }
  // CI는 동일 SHA의 필수 verify에서 lint/typecheck를 병렬 실행한다.
  // verify 실패·취소·미실행은 별도 필수 체크로 병합을 차단한다.
  // 로컬 빌드와 근거 없는 환경에서는 기존 검사를 그대로 실행한다.
  const parallelCiChecks = process.env.CI === 'true'
    && /^[0-9a-f]{40}$/.test(process.env.GITHUB_SHA || '')
    && process.env.VOCAFLOW_STATIC_CHECK_SHA === process.env.GITHUB_SHA
  // 개발 파일럿만 자기 소유 형제 tsconfig 를 고른다(T-0374). 없으면 null — 지금 동작 그대로. 잘못된 값은 여기서 던진다.
  const tsconfigPath = selectPilotTsconfig({ isDev, env: process.env, cwd: process.cwd() })
  return {
    ...nextConfig,
    distDir,
    eslint: { ...nextConfig.eslint, ignoreDuringBuilds: parallelCiChecks },
    typescript: { ignoreBuildErrors: parallelCiChecks, ...(tsconfigPath ? { tsconfigPath } : {}) },
  }
}

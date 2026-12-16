// apps/web/src/app/admin/csat/__tests__/catalog.test.tsx
//
// **카탈로그가 만들 수 없는 책을 세지 않는지** 본다.
//
// ⚠️ 이 파일의 앞 판은 **거짓말을 지키고 있었다.** 「낼 수 있는데 안 낸 책 18권」을 통과
//   조건으로 들고 있었는데, 그 18칸은 조판 명령을 줘도 안 나오는 칸이었다 —
//   (유형 × 학령) 격자가 시장이 파는 축이 아니었기 때문이다. 검사가 화면을 지킨 것이 아니라
//   틀린 숫자를 지켰다.
//
// 축을 시리즈로 바꾼 뒤로 **한 칸 = 한 권**이 됐다. 그래서 여기서 잠그는 것은:
//   · 화면의 수가 표본의 판정과 **같은 말**인가 (수를 박지 않는다)
//   · 「단 없음」과 「문항 모자람」을 다르게 그리는가 — 할 일이 다르다
//   · 시리즈끼리 눈으로 갈리는가 — 표지가 같으면 매대에서 한 권이 된다
//   · 안 만드는 것을 **칸으로 그리지 않고 이유로** 적는가

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { OLD_BANDS, SERIES_REAL } from '@/lib/csat/__tests__/fixtures'
import { VOLUME_STATUS_KO, groupByBrand, readyToPrint } from '@/lib/csat/series-model'

import { SeriesShelf } from '../catalog/SeriesShelf'

const text = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '')

describe('SeriesShelf', () => {
  const html = () => text(renderToString(<SeriesShelf {...SERIES_REAL} />))

  it('헤드라인이 표본의 판정과 같은 말을 한다 — 수를 박지 않는다', () => {
    const n = readyToPrint(SERIES_REAL.rows)
    const h = html()
    if (n > 0) expect(h).toContain(`찍기만 하면 되는 권 ${n}권`)
    else if (SERIES_REAL.rows.some((r) => r.lifecycle === 'revising'))
      expect(h).toContain('개정이 밀린 시리즈')
    else if (SERIES_REAL.rows.some((r) => r.lifecycle != null && r.lifecycle !== 'shipping'))
      expect(h).toContain('한 번도 안 찍은 시리즈')
    else expect(h).toContain('이번 판은 다 냈다')
  })

  it('우리 시리즈를 시장 시리즈와 나란히 적는다 — 분모 없이 「1개」는 아무 말도 안 한다', () => {
    expect(html()).toContain(`시리즈 ${SERIES_REAL.counts.shipping}/${SERIES_REAL.counts.market}`)
  })

  it('시리즈마다 자기 브랜드가 보인다 — 셋이 한 이름이면 한 시리즈로 읽힌다', () => {
    const h = html()
    for (const r of SERIES_REAL.rows) expect(h, `${r.brand} 이 없다`).toContain(r.brand)
  })

  it('표지를 시리즈마다 다르게 그린다 — 전역 브랜드를 쓰면 셋 다 같은 표지가 된다', () => {
    const h = html()
    // 표지의 브랜드 칸은 짧은 이름이다(Reading / Vocab / Syntax). 실측 2026-09-06 에
    // 전역 `COVER_BRAND` 를 쓰다가 셋 다 READING 으로 찍혔다.
    for (const r of SERIES_REAL.rows) {
      const short = r.brand.split(' ').slice(-1)[0]!
      expect(h, `표지에 ${short} 가 없다`).toContain(short.toUpperCase())
    }
  })

  it('시리즈마다 낸 권이 정의된 단 대비 몇인지 드러난다', () => {
    // 예전에는 **안 찍은 시리즈만** 이 수를 냈다. 그런데 「7단 중 7권」과 「7단 중 6권」의
    // 차이가 곧 다음 할 일이라, 나가고 있는 시리즈에도 같은 분수가 필요하다.
    const h = html()
    for (const r of SERIES_REAL.rows) expect(h).toContain(`낸 권 ${r.published}/${r.rungs}`)
  })

  it('판정을 색만으로 말하지 않는다 — 기호와 글자를 함께 낸다', () => {
    const h = html()
    const used = new Set(SERIES_REAL.rows.flatMap((r) => r.volumes.map((v) => v.status)))
    for (const s of used) {
      expect(h, `${s} 의 이름표가 없다`).toContain(VOLUME_STATUS_KO[s].label)
      expect(h, `${s} 의 기호가 없다`).toContain(VOLUME_STATUS_KO[s].mark)
    }
  })

  it('시리즈 사이 공통 열이 없다 — 권은 그 시리즈의 단만 싣는다(새 시리즈의 step 은 권 번호)', () => {
    for (const r of SERIES_REAL.rows) {
      expect(r.volumes.every((v) => v.status !== 'noRung'), r.brand).toBe(true)
      expect(r.volumes.length).toBe(r.rungs)
    }
  })

  it('구간 → 브랜드 → 시리즈로 묶는다 — 평평한 31줄은 못 읽는다', () => {
    const h = html()
    // 기존 세 시리즈는 브랜드 vocaflow(전 학령) 아래에 선다.
    expect(h).toContain('aria-label="전 학령"')
    expect(h).toContain('everyEn')
    const groups = groupByBrand(
      [
        { id: 'a', b: 'compass' },
        { id: 'b', b: 'dot' },
        { id: 'c', b: 'vocaflow' },
        { id: 'd', b: 'compass' },
        { id: 'e', b: 'no-such-brand' },
      ],
      (x) => x.b,
    )
    expect(groups.map((g) => g.level)).toEqual(['미취학', '중등', '전 학령'])
    expect(groups[1]!.brands[0]!.items.map((x) => x.id)).toEqual(['a', 'd'])
    // 정본에 없는 브랜드도 숨기지 않는다 — 숨으면 잊은 것처럼 읽힌다.
    expect(groups[2]!.brands.map((b) => b.brand.id)).toEqual(['vocaflow', 'no-such-brand'])
  })

  it('수준은 V 숫자 + 새 대상 표기로 통일한다 — 옛 학령 라벨을 카탈로그에 섞지 않는다', () => {
    const h = html()
    for (const v of SERIES_REAL.rows.flatMap((r) => r.volumes)) {
      expect(v.levelLabel).toMatch(/^V\d/)
      // 열 머리 = V 수준 통일 표기, 칸 안 = 권 번호 · 기본/선행(REVIEW-1 B·D).
      expect(h).toContain(v.levelLabel)
      expect(h).toContain(`${v.step}권 · ${v.role}`)
    }
    // 「고1」「고2」 같은 짧은 라벨은 새 대상 표기(「고1~2」)에도 들어 있어 낱말로는 못 가른다 — 옛 라벨만의 꼴로 잰다.
    for (const old of OLD_BANDS.filter((b) => b.length > 3)) expect(h, `옛 라벨 「${old}」 이 보인다`).not.toContain(old)
  })

  it('시장 분모를 못 쟀으면 「못 잼」이라고 적는다 — 0 으로 그리지 않는다', () => {
    const rows = SERIES_REAL.rows.map((r, i) => (i === 0 ? { ...r, marketSeries: null } : r))
    const h = text(renderToString(<SeriesShelf {...SERIES_REAL} rows={rows} />))
    expect(h).toContain('시장 못 잼')
    expect(h).not.toContain('시장 0')
  })

  it('안 만드는 것은 칸이 아니라 **이유**로 적는다 — 회색 칸은 아무 행동도 안 부른다', () => {
    const h = html()
    expect(h).toContain('안 만드는 것')
    for (const n of SERIES_REAL.notMaking) {
      expect(h, `${n.name} 이 없다`).toContain(n.name)
      expect(n.why.length, `${n.name} 의 이유가 너무 짧다`).toBeGreaterThan(20)
    }
  })

  it('마크다운 강조가 화면에 새지 않는다 — `**` 는 글자로 보이면 안 된다', () => {
    const body = html().replace(/<[^>]*>/g, '')
    expect(body).not.toContain('**')
  })

  it('재고를 못 읽었으면 0 이 아니라 이유를 말한다', () => {
    const broken = { ...SERIES_REAL, loadError: '재고를 못 읽었다: boom' }
    const h = text(renderToString(<SeriesShelf {...broken} />))
    expect(h).toContain('재고를 못 읽었다')
    expect(h).toContain('role="alert"')
  })
})

/**
 * **화면이 주는 명령이 그 칸의 권을 내는지.**
 *
 * ⚠️ 이 저장소는 같은 사고를 두 번 냈다 — 화면이 「이 권을 찍으면 된다」고 적어 놓고,
 *   주는 명령은 **다른 권**을 내는 것이다. 처음엔 (유형 × 학령) 격자가 그랬고, 축을 시리즈로
 *   고치면서 또 그랬다(`--band` 만 주면 조합기가 독해 사다리를 본다).
 *   화면과 스크립트가 갈리는 자리라, 여기서 문자열로 잠근다.
 */
describe('찍는 법이 그 칸의 권을 낸다', () => {
  it('명령에 `--series` 가 실린다 — 밴드만 주면 어휘 칸에서 독해 권이 나온다', () => {
    // 상세 패널은 칸을 골라야 열리므로 컴포넌트 소스를 본다(서버 렌더로는 안 열린다).
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', 'catalog', 'SeriesShelf.tsx'),
      'utf8',
    )
    expect(src).toContain('--series {sel.row.id}')
    // 밴드만 주는 옛 형태가 남아 있으면 안 된다.
    expect(src).not.toContain('build-volume.mjs --band {sel.v.step}')
  })

  it('산출 파일 이름도 시리즈를 따른다 — 두 시리즈가 같은 파일을 덮어쓰면 안 된다', () => {
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', 'catalog', 'SeriesShelf.tsx'),
      'utf8',
    )
    expect(src).toMatch(/--out \{sel\.row\.id\}-v\s*\{sel\.v\.vLevels\[0\] \?\? sel\.v\.step\}\.html/)
    // 조판기 --band 는 V 단이다(resolveVolumeTarget) — 권 번호 step 을 넣으면 새 시리즈에서 남의 권을 찾는다.
    expect(src).not.toMatch(/--band\{' '\}\s*\{sel\.v\.step\}/)
  })
})

/**
 * **표지 색이 시리즈를 가르는지** — 화면에서.
 *
 * 색 자체의 판정(대비·거리)은 `series-ink.test.ts` 가 재고, 여기서는 **그 색이 실제로
 * 화면까지 오는지**만 본다. 실측 2026-09-06: `accent` 를 안 넘겨서 세 시리즈가 전부
 * 같은 단별 색으로 찍혔다 — 계산이 맞아도 안 넘기면 소용이 없다.
 */
describe('표지 색이 시리즈를 가른다', () => {
  it('세 시리즈의 표지가 서로 다른 색을 쓴다', () => {
    const h = text(renderToString(<SeriesShelf {...SERIES_REAL} />))
    // 각 행의 표지 svg 에서 색면 색을 뽑는다(종이색·회색 계열은 공통이라 뺀다).
    const common = new Set(['#f4f0e9', '#e0dbd0', '#4a443e', '#fbfaf6'])
    const inks = [...h.matchAll(/#[0-9a-fA-F]{6}/g)]
      .map((m) => m[0].toLowerCase())
      .filter((c) => !common.has(c))
    const distinct = new Set(inks)
    expect(
      distinct.size,
      `표지 색면이 ${distinct.size}가지뿐이다 — 시리즈 ${SERIES_REAL.rows.length}개가 서로 다른 색이어야 한다`,
    ).toBeGreaterThanOrEqual(SERIES_REAL.rows.length)
  })

  it('액센트를 표지에 실제로 넘긴다 — 계산이 맞아도 안 넘기면 소용없다', () => {
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', 'catalog', 'SeriesShelf.tsx'),
      'utf8',
    )
    expect(src).toContain('accent: row.accent')
  })
})

/**
 * **「어떤 원문을 어떤 기준으로」에 답하는 자리.**
 *
 * 그 답이 세 화면에 흩어져 있었다 — 카탈로그는 권을, ④ 소재는 밴드별 지문을,
 * ④-1 원문 적격은 판정을 보여 주고 **셋을 잇는 것은 관리자 머릿속뿐**이었다.
 * 사슬은 이미 데이터에 있었는데(`SeriesRung.types`·`rationale`) 화면이 안 썼다.
 */
describe('한 권이 무엇으로 만들어지는가', () => {
  it('모든 권이 유형과 배합 근거를 들고 온다 — 근거 없는 배합은 짐작이다', () => {
    for (const r of SERIES_REAL.rows) {
      for (const v of r.volumes) {
        if (v.status === 'noRung') {
          // 단이 없는 칸은 유형도 없다 — 빈 배열이지 「못 잼」이 아니다.
          expect(v.types).toEqual([])
          expect(v.recipe).toBeNull()
        } else {
          expect(v.types.length, `${v.title} 에 유형이 없다`).toBeGreaterThan(0)
          expect(v.recipe, `${v.title} 에 배합 근거가 없다`).toBeTruthy()
        }
      }
    }
  })

  it('유형 이름은 정본에서 온다 — 화면이 다시 지으면 조판물과 갈린다', () => {
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'lib', 'csat', 'series-view.ts'),
      'utf8',
    )
    expect(src).toContain('SERIES_TYPE_LABEL_KO[t]')
  })

  it('고른 권 아래에 「무엇으로」가 붙는다', () => {
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', 'catalog', 'SeriesShelf.tsx'),
      'utf8',
    )
    expect(src).toContain('무엇으로')
    expect(src).toContain('sel.v.recipe')
  })
})

/**
 * **「팔고 있나」는 상수가 아니라 사실이다.**
 *
 * ⚠️ 실측 2026-09-06: 어휘·구문 12권을 실제로 찍었는데 화면이 「한 번도 안 찍은 시리즈 2개」
 *   라고 적었다. `series-catalog.ts` 의 `status: 'draft'` 가 정의 시점의 상수라 낡은 것이다 —
 *   이 세션에서 반복해 잡은 것과 **같은 종류**(손으로 적은 값이 데이터를 이긴다).
 *   정의(브랜드·단·유형)는 상수가 맞지만 **"나갔는가" 는 조판 기록에서 읽어야 한다.**
 */
describe('발행 상태를 실측에서 끌어낸다', () => {
  it('생애 자리를 조판 기록에서 파생한다 — 로더가 judgeLifecycle 에 실측을 넘긴다', () => {
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'lib', 'csat', 'series-view.ts'),
      'utf8',
    )
    expect(src).toContain('judgeLifecycle({')
    expect(src).toContain('publishedVolumes: rendersRead ? publishedCount : null')
    // 상수를 그대로 나르던 옛 형태가 남아 있으면 안 된다.
    expect(src).not.toContain('status: s.status,')
    expect(src).not.toContain('nextStep: s.nextStep,')
  })

  it('카탈로그 상수가 「팔린다」를 선언하지 않는다 — 그 말은 조판 기록만 할 수 있다', () => {
    // ⚠️ 이 검사가 잡는 사고: `SeriesDef.status: 'shipping' | 'draft'` 였던 동안 학습자
    //    서가와 광고 번들이 **찍은 뒤에도** 「인쇄본 준비 중」을 찍고 있었다(17일 · DD-76).
    const src = readFileSync(
      join(
        dirname(fileURLToPath(import.meta.url)),
        '..',
        '..',
        '..',
        '..',
        '..',
        '..',
        '..',
        'packages',
        'library-pipeline',
        'src',
        'textbook',
        'series-catalog.ts',
      ),
      'utf8',
    )
    expect(src).not.toContain("status: 'shipping'")
    expect(src).not.toContain("status: 'draft'")
  })

  it('표본이 지금의 실측과 같은 말을 한다 — 낡은 표본은 고쳐진 결함을 통과시킨다', () => {
    // 2026-09-23 실측: 세 시리즈 전부 published 권이 있다(독해 7 · 어휘 6 · 구문 6).
    expect(SERIES_REAL.rows.every((r) => r.lifecycle != null)).toBe(true)
    expect(SERIES_REAL.rows.every((r) => r.published > 0)).toBe(true)
  })
})

describe('품목 — 한 권을 냈다고 그 유형이 끝나지 않는다', () => {
  const html = () => text(renderToString(<SeriesShelf {...SERIES_REAL} />))

  it('시리즈마다 왜 생겼는지를 계기·근거·날짜로 적는다', () => {
    const h = html()
    for (const r of SERIES_REAL.rows) {
      expect(h, `${r.brand} 의 발의 근거가 없다`).toContain(r.origin.evidence)
      expect(h).toContain(r.origin.since)
    }
  })

  it('시리즈마다 다음 한 걸음이 있다 — 나가고 있는 시리즈도 예외가 아니다', () => {
    const h = html()
    for (const r of SERIES_REAL.rows) expect(h).toContain(r.nextAction)
  })

  it('다음 유형의 후보를 시장 분모와 함께 낸다', () => {
    const h = html()
    for (const g of SERIES_REAL.gaps) expect(h).toContain(`${g.kind} ${g.ours}/${g.market ?? '못 잼'}`)
  })

  it('못 만드는 칸은 지우지 않고 이유와 함께 남는다', () => {
    const blocked = SERIES_REAL.gaps.filter((g) => g.blockedWhy)
    expect(blocked.length, '표본에 막힌 칸이 없다 — 이 검사가 아무것도 안 지킨다').toBeGreaterThan(0)
    const h = html()
    for (const g of blocked) expect(h).toContain(g.blockedWhy!)
  })

  it('낼 수 있는 권을 다 내도 「완료」로 끝나지 않는다', () => {
    // ⚠️ 이 화면이 초록으로 끝나면 다음에 무엇을 할지 아무도 모른다. 시중 출판사는 그
    //    자리에서 다음 라인을 발의한다 — 화면도 그래야 한다(DD-76).
    const done = { ...SERIES_REAL, rows: SERIES_REAL.rows.map((r) => ({ ...r, ready: 0 })) }
    const h = text(renderToString(<SeriesShelf {...done} />))
    expect(h).toContain('이번 판은 다 냈다')
    expect(h).toContain('다음은 시장의 빈 자리')
  })
})

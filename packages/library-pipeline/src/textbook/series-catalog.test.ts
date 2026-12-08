// packages/library-pipeline/src/textbook/series-catalog.test.ts
//
// **시리즈 정의가 헐거워지는 것을 막는다.**
//
// 시리즈를 하나 더 세우는 것은 싸다 — 상수를 몇 줄 적으면 된다. 그래서 위험하다:
// 재고도 없는 단을 정의하면 카탈로그가 즉시 「낼 수 있다」로 세고, 관리자는 조판을 돌려
// **빈 권**을 받는다. 이 저장소는 그 사고를 이미 겪었다(헤드라인이 못 만드는 18권을 세던 일).
//
// 그래서 여기서 잠그는 것은 셋이다:
//   · 계단의 학령 눈금이 `series.ts` 정본과 **같은가** — 눈금이 둘이면 조판과 화면이 갈린다
//   · 정의한 유형이 실제 저장 유형인가 — 오타 하나가 그 단을 조용히 0으로 만든다
//   · 「나갔는가」를 **선언하지 않는가** — 상수로 적으면 찍은 뒤에도 안 바뀐다(DD-76)

import { describe, expect, it } from 'vitest'

import { brandById, type SchoolLevel } from './brand-catalog'
import { MARKET_SURVEY_TOTAL, marketSurvey } from './market-survey'
import { audienceLabel, audienceOf, LEVEL_SCALE, LEVEL_SCALE_MAX, LEVEL_SCALE_MIN } from './level-scale'
import { SERIES_BRAND, SERIES_SPINE, SERIES_TYPE_LABEL_KO } from './series'
import {
  MARKET_SERIES_TOTAL,
  SCHOOL_SERIES_BLOCKED,
  SERIES_CATALOG,
  seriesDefined,
} from './series-catalog'

describe('시리즈 목록', () => {
  it('id 가 겹치지 않는다', () => {
    const ids = SERIES_CATALOG.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('브랜드 이름이 겹치지 않는다 — 같은 이름의 두 시리즈는 매대에서 한 권이 된다', () => {
    const brands = SERIES_CATALOG.map((s) => s.brand)
    expect(new Set(brands).size).toBe(brands.length)
  })

  it('표지 색이 겹치지 않는다 — 색이 같으면 나란히 놓았을 때 같은 시리즈로 읽힌다', () => {
    const accents = SERIES_CATALOG.map((s) => s.accent)
    expect(new Set(accents).size).toBe(accents.length)
  })

  it('독해 시리즈는 사다리 정본을 그대로 쓴다 — 베껴 두면 갈린다', () => {
    const reading = SERIES_CATALOG.find((s) => s.id === 'reading')!
    expect(reading.brand).toBe(SERIES_BRAND)
    expect(reading.rungs).toBe(SERIES_SPINE)
  })
})

describe('계단이 정본 눈금을 벗어나지 않는다', () => {
  // 눈금 정본은 `vocaflow_levels` V1~V8(`level-scale.ts`)이다 — 2026-12-05 V8 단을 열었다.
  // 눈금이 둘이 되지 않게 하는 뜻은 그대로: 옛 시리즈는 `SERIES_SPINE` 과, 새 시리즈는
  // 정본 눈금의 대상 표기와 글자 그대로 같아야 한다.
  it('모든 단이 정본 눈금(vocaflow_levels V1~V8)과 같다', () => {
    for (const s of SERIES_CATALOG) {
      for (const r of s.rungs) {
        for (const v of r.vLevels) {
          expect(v >= LEVEL_SCALE_MIN && v <= LEVEL_SCALE_MAX, `${s.brand} ${r.step}권 V${v} 가 눈금 밖`).toBe(true)
        }
        if (r.audience) {
          expect(r.vLevels.length, `${r.volumeTitle} — 새 권은 V 한 단이다`).toBe(1)
          expect(r.audience, `${r.volumeTitle} 대상이 정본과 다르다`).toEqual(audienceOf(r.vLevels[0]!))
          expect(r.schoolBand, `${r.volumeTitle} 이 옛 학령 라벨을 쓴다`).toBe(audienceLabel(r.audience))
        } else {
          const base = SERIES_SPINE.find((b) => b.step === r.step)
          expect(base, `${s.brand} ${r.step}단이 정본에 없다`).toBeTruthy()
          expect(r.schoolBand, `${s.brand} ${r.step}단 학령이 정본과 다르다`).toBe(base!.schoolBand)
          expect(r.vLevels, `${s.brand} ${r.step}단 레벨이 정본과 다르다`).toEqual(base!.vLevels)
        }
      }
    }
  })

  // 조판 기록은 (series, band=V) 로 덮어쓴다 — 한 시리즈에 같은 V 의 권이 둘이면 기록이 겹친다.
  it('한 시리즈 안에서 V 가 겹치지 않는다 — 조판 기록 키 (series, V)', () => {
    for (const s of SERIES_CATALOG) {
      const vs = s.rungs.flatMap((r) => r.vLevels)
      expect(new Set(vs).size, `${s.brand} 에 같은 V 의 권이 둘 있다`).toBe(vs.length)
    }
  })

  it('브랜드 포트폴리오 시리즈는 옛 학령 라벨을 학습자에게 내지 않는다', () => {
    const old = new Set(LEVEL_SCALE.map((x) => x.koreanSchool))
    for (const s of SERIES_CATALOG.filter((x) => x.brandId !== 'vocaflow')) {
      for (const r of s.rungs) {
        expect(r.audience, `${r.volumeTitle} 에 대상 표기가 없다`).toBeTruthy()
        expect(old.has(r.schoolBand), `${r.volumeTitle}`).toBe(false)
        expect(r.volumeTitle).toBe(`${s.brand} ${r.step}`)
      }
    }
  })

  it('단 번호가 시리즈 안에서 안 겹치고 오름차순이다', () => {
    for (const s of SERIES_CATALOG) {
      const steps = s.rungs.map((r) => r.step)
      expect(new Set(steps).size, `${s.brand} 에 같은 단이 둘 있다`).toBe(steps.length)
      expect([...steps].sort((a, b) => a - b), `${s.brand} 단 순서가 뒤섞였다`).toEqual(steps)
    }
  })

  it('모든 단이 유형을 하나 이상 갖는다 — 빈 단은 빈 권이 된다', () => {
    for (const s of SERIES_CATALOG) {
      for (const r of s.rungs) {
        if (s.id === 'everyen-play') {
          // Native tracing/matching sheets are not bank questions; never invent bank inventory.
          expect(r.vLevels).toEqual([0])
          expect(r.types).toEqual([])
        } else expect(r.types.length, `${s.brand} ${r.step}단에 유형이 없다`).toBeGreaterThan(0)
      }
    }
  })

  it('정의한 유형이 전부 실재하는 유형이다 — 오타 하나가 그 단을 조용히 0으로 만든다', () => {
    for (const s of SERIES_CATALOG) {
      for (const r of s.rungs) {
        for (const t of r.types) {
          expect(SERIES_TYPE_LABEL_KO[t], `${s.brand} ${r.step}단의 \`${t}\` 에 이름표가 없다`).toBeTruthy()
        }
      }
    }
  })

  it('권 이름이 브랜드로 시작한다 — 매대에서 시리즈가 안 읽히면 낱권이 된다', () => {
    for (const s of SERIES_CATALOG) {
      for (const r of s.rungs) {
        expect(r.volumeTitle.startsWith(s.brand), `${r.volumeTitle} 이 ${s.brand} 로 안 시작한다`).toBe(
          true,
        )
      }
    }
  })

  it('왜 이 유형 구성인가를 모든 단이 적는다 — 근거 없는 배합은 짐작이다', () => {
    for (const s of SERIES_CATALOG) {
      for (const r of s.rungs) {
        expect(r.rationale.length, `${s.brand} ${r.step}단에 근거가 없다`).toBeGreaterThan(20)
      }
    }
  })
})

describe('찍은 것과 정의한 것을 가른다', () => {
  // ── 2026-09-23 (DD-76) ────────────────────────────────────────────
  // 여기 있던 검사 둘은 `SeriesDef.status` 상수를 읽었다. 그 상수를 없앤 이유가
  // 바로 그것이 **찍은 뒤에도 안 바뀌기 때문**이라, 상수를 지우자 두 검사는 빈
  // 목록을 돌며 아무것도 안 지키는 검사가 됐다. 뜻으로 다시 쓴다: 카탈로그가
  // 소유하는 것은 **뜻**이고, 「나갔는가」는 조판 기록만 안다.
  it('카탈로그는 「나갔는가」를 선언하지 않는다 — 뜻(intent)만 갖는다', () => {
    for (const s of SERIES_CATALOG) {
      expect(['planned', 'active', 'retired'], `${s.brand}`).toContain(s.intent)
      expect(s, `${s.brand} 에 status 가 남아 있다`).not.toHaveProperty('status')
    }
  })

  it('접지 않은 시리즈는 매대에 설 수 있는 계단을 갖는다', () => {
    for (const s of SERIES_CATALOG.filter((x) => x.intent !== 'retired')) {
      expect(s.rungs.length, `${s.brand} 에 계단이 없다`).toBeGreaterThan(0)
    }
  })

  it('정의한 시리즈는 시장(조사 분모)보다 적다 — 분모가 뒤집히면 시장을 다시 재야 한다', () => {
    const n = seriesDefined()
    // ⚠️ 이 부등식이 이 파일의 존재 이유다. 여기가 뒤집히면(우리가 시장보다 많아지면)
    //   분모를 다시 재야 한다 — 조사가 낡은 것이지 우리가 이긴 것이 아닐 수 있다.
    //   분모는 조사 분모(README 2026-12-05)이고, 코퍼스 실측 22 는 `corpus` 로 따로 실린다.
    expect(n.defined).toBeLessThanOrEqual(n.market)
    expect(n.market).toBe(MARKET_SURVEY_TOTAL)
    expect(n.source).toBe('survey')
    expect(n.corpus).toBe(MARKET_SERIES_TOTAL)
  })

  it('marketSeries 합이 총수를 넘지 않는다 — (칸, 학교급)마다 한 번만 세고, 못 잰(null) 칸은 합에서 뺀다', () => {
    // 같은 칸의 두 시리즈가 분모를 두 번 쓰면 부풀린다 — 칸마다 한 번만 센다.
    // 전 학령(기존 세 시리즈)은 코퍼스 실측 22 를, 학교급 브랜드는 조사 분모를 분모로 쓴다.
    const cells = new Map<string, { value: number; corpus: boolean }>()
    for (const s of SERIES_CATALOG) {
      if (s.marketSeries == null) continue
      const level = brandById(s.brandId).schoolLevel
      const key = `${s.kind}|${level}`
      const prev = cells.get(key)
      if (prev) {
        // 같은 칸이면 같은 분모를 가리켜야 한다 — 다르면 어느 쪽이 참인지 모른다.
        expect(s.marketSeries, `${s.id} 의 칸 ${key} 분모가 이웃과 다르다`).toBe(prev.value)
        continue
      }
      cells.set(key, { value: s.marketSeries, corpus: level === '전 학령' })
    }
    let corpus = 0
    let survey = 0
    for (const [key, c] of cells) {
      if (c.corpus) corpus += c.value
      else {
        survey += c.value
        const [kind, level] = key.split('|') as [string, SchoolLevel]
        const cap = marketSurvey(kind, level)
        expect(cap, `${key} 은 조사가 못 잰 칸인데 수가 적혔다`).not.toBeNull()
        expect(c.value, `${key}`).toBeLessThanOrEqual(cap ?? 0)
      }
    }
    expect(corpus).toBeLessThanOrEqual(MARKET_SERIES_TOTAL)
    expect(survey).toBeLessThanOrEqual(MARKET_SURVEY_TOTAL)
  })

  it('내신은 시리즈로 세우지 않고 이유를 남긴다 — 재고가 있다고 상품이 되지 않는다', () => {
    expect(SERIES_CATALOG.some((s) => (s.id as string) === 'school')).toBe(false)
    expect(SCHOOL_SERIES_BLOCKED).toContain('BYO')
  })
})

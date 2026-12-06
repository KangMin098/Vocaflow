// apps/web/src/components/admin/curation/CatalogBrowser.tsx
// 「추천 시드 › 카탈로그」 — 수천 행을 한 화면에서 훑는 촘촘한 보기(읽기 전용).
//  ① 깔때기: 목록 → 작품 → 권리 통과 → 보유 / 주문 후보(통과·미보유) — 누르면 그 조건으로 거른다
//  ② 소스 × 권리 행렬: 칸을 누르면 소스+판정 필터
//  ③ 한 줄 필터 + 밀집 표(행 펼침에 매력·주의·근거)
// 요약·장르 지도는 ?summary=1 (DB 즉석 집계), 행은 서버 쪽 나누기.

'use client'

import { Fragment, useEffect, useState } from 'react'
import {
  AUDIENCE_LABEL,
  AUDIENCES,
  CATALOG_BROWSE_SOURCES,
  CATALOG_PAGE_SIZE,
  CATALOG_PAGE_SIZES,
  CONTENT_TYPE_LABEL,
  CONTENT_TYPES,
  RIGHTS_FLAG_LABEL,
  RIGHTS_FLAGS,
  VERDICT_LABEL,
  VERDICTS,
  catalogFilterQuery,
  fitAudiences,
  type CatalogBrowseFilter,
  type CatalogBrowseRow,
  type CatalogSummary,
  type VerdictFilter,
} from '@/lib/library/catalog/browse'
import { GENRE_MAP_FORMS, GENRE_MAP_GENRES, type GenreMapForm, type GenreMapGenre, type GenreMapRow } from '@/lib/library/catalog/genre-map'

interface GenreMapSelection { genre: GenreMapGenre; audience: 'child' | 'teen' | 'adult'; form: GenreMapForm }

const DEFAULT_FILTER: CatalogBrowseFilter = {
  source: null,
  genre: null,
  audience: null,
  verdict: null,
  popMin: null,
  owned: 'all',
  flag: null,
  contentType: null,
  search: null,
  sort: 'popularity',
  offset: 0,
  limit: CATALOG_PAGE_SIZE,
}

const POP_OPTIONS = [
  { value: '', label: '인기 전체' },
  { value: '0.5', label: '상위 50%' },
  { value: '0.8', label: '상위 20%' },
  { value: '0.95', label: '상위 5%' },
]

const VERDICT_TEXT: Record<VerdictFilter, string> = {
  pass: 'text-[var(--learn-known)]',
  hold: 'text-[var(--learn-review)]',
  reject: 'text-[var(--learn-error)]',
  none: 'text-[var(--t3)]',
}

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bdf)]'
const CONTROL = `min-h-[44px] rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-2 text-[12px] text-[var(--t1)] ${FOCUS}`
const n = (v: number) => v.toLocaleString()
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '–')

export function CatalogBrowser() {
  const [filter, setFilter] = useState<CatalogBrowseFilter>(DEFAULT_FILTER)
  const [searchDraft, setSearchDraft] = useState('')
  const [genreDraft, setGenreDraft] = useState('')
  const [rows, setRows] = useState<CatalogBrowseRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<CatalogSummary | null>(null)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [genreMap, setGenreMap] = useState<GenreMapRow[] | null>(null)
  const [genreMapError, setGenreMapError] = useState<string | null>(null)
  const [genreSelection, setGenreSelection] = useState<GenreMapSelection | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/admin/library/seed-catalog-browse?summary=1', { signal: ctrl.signal })
      .then(async (res) => {
        const body = (await res.json()) as { summary?: CatalogSummary; genreMap?: GenreMapRow[]; message?: string }
        if (!res.ok || !body.summary) throw new Error(body.message ?? `HTTP ${res.status}`)
        setSummary(body.summary)
        if (!body.genreMap) throw new Error('장르 지도가 응답에 없습니다')
        setGenreMap(body.genreMap)
      })
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) {
          const message = e instanceof Error ? e.message : String(e)
          setSummaryError(message)
          setGenreMapError(message)
        }
      })
    return () => ctrl.abort()
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    setError(null)
    const url = genreSelection
      ? `/api/admin/library/seed-catalog-browse?genreKey=${genreSelection.genre}&audience=${genreSelection.audience}&form=${genreSelection.form}&offset=${filter.offset}&limit=${filter.limit ?? CATALOG_PAGE_SIZE}`
      : `/api/admin/library/seed-catalog-browse?${catalogFilterQuery(filter)}`
    fetch(url, { signal: ctrl.signal })
      .then(async (res) => {
        const body = (await res.json()) as { rows?: CatalogBrowseRow[]; total?: number; message?: string }
        if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`)
        setRows(body.rows ?? [])
        setTotal(body.total ?? 0)
        setOpen(null)
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        setError(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false)
      })
    return () => ctrl.abort()
  }, [filter, genreSelection])

  const update = (patch: Partial<CatalogBrowseFilter>) => {
    setGenreSelection(null)
    setFilter((f) => ({ ...f, ...patch, offset: 0 }))
  }
  const limit = filter.limit ?? CATALOG_PAGE_SIZE
  const page = Math.floor(filter.offset / limit) + 1
  const pages = Math.max(1, Math.ceil(total / limit))
  const isActive = (p: Partial<CatalogBrowseFilter>) =>
    Object.entries(p).every(([k, v]) => filter[k as keyof CatalogBrowseFilter] === v)
  const reset = () => {
    setGenreSelection(null)
    setSearchDraft('')
    setGenreDraft('')
    setFilter({ ...DEFAULT_FILTER, limit })
  }

  return (
    <section className="flex flex-col gap-2" aria-label="카탈로그">
      <Funnel summary={summary} error={summaryError} isActive={isActive} apply={(p) => update({ ...p })} />
      {summary && <Matrix summary={summary} filter={filter} apply={update} />}
      <GenreMapPanel
        rows={genreMap}
        error={genreMapError}
        selection={genreSelection}
        onSelect={(selection) => {
          setGenreSelection(selection)
          setFilter((f) => ({ ...f, audience: selection.audience, verdict: 'pass', offset: 0 }))
        }}
      />

      <form
        className="flex flex-wrap items-center gap-1.5 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] p-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          const g = genreDraft.trim().toLowerCase()
          update({ search: searchDraft.trim() || null, genre: /^[a-z0-9 _-]{1,40}$/.test(g) ? g : null })
        }}
      >
        <select aria-label="소스" className={CONTROL} value={filter.source ?? ''} onChange={(e) => update({ source: (e.target.value || null) as CatalogBrowseFilter['source'] })}>
          <option value="">소스 전체</option>
          {CATALOG_BROWSE_SOURCES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select aria-label="권리 판정" className={CONTROL} value={filter.verdict ?? ''} onChange={(e) => update({ verdict: (e.target.value || null) as CatalogBrowseFilter['verdict'] })}>
          <option value="">권리 전체</option>
          {VERDICTS.map((v) => (
            <option key={v} value={v}>{VERDICT_LABEL[v]}</option>
          ))}
        </select>
        <select aria-label="보유" className={CONTROL} value={filter.owned} onChange={(e) => update({ owned: e.target.value as CatalogBrowseFilter['owned'] })}>
          <option value="all">보유 전체</option>
          <option value="not_owned">미보유</option>
          <option value="owned">보유</option>
        </select>
        <select aria-label="권리 표지" className={CONTROL} value={filter.flag ?? ''} onChange={(e) => update({ flag: (e.target.value || null) as CatalogBrowseFilter['flag'] })}>
          <option value="">표지 전체</option>
          {RIGHTS_FLAGS.map((fl) => (
            <option key={fl} value={fl}>{RIGHTS_FLAG_LABEL[fl]}</option>
          ))}
        </select>
        <select aria-label="형태" className={CONTROL} value={filter.contentType ?? ''} onChange={(e) => update({ contentType: (e.target.value || null) as CatalogBrowseFilter['contentType'] })}>
          <option value="">형태 전체</option>
          {CONTENT_TYPES.map((t) => (
            <option key={t} value={t}>{CONTENT_TYPE_LABEL[t]}</option>
          ))}
        </select>
        <select aria-label="대상" className={CONTROL} value={filter.audience ?? ''} onChange={(e) => update({ audience: (e.target.value || null) as CatalogBrowseFilter['audience'] })}>
          <option value="">대상 전체</option>
          {AUDIENCES.map((a) => (
            <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>
          ))}
        </select>
        <select aria-label="인기" className={CONTROL} value={filter.popMin == null ? '' : String(filter.popMin)} onChange={(e) => update({ popMin: e.target.value ? Number(e.target.value) : null })}>
          {POP_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <select aria-label="정렬" className={CONTROL} value={filter.sort} onChange={(e) => update({ sort: e.target.value as CatalogBrowseFilter['sort'] })}>
          <option value="popularity">인기순</option>
          <option value="title">제목순</option>
          <option value="recent">최근 수집</option>
        </select>
        <input aria-label="장르(genre_norm)" className={`${CONTROL} w-28`} value={genreDraft} onChange={(e) => setGenreDraft(e.target.value)} placeholder="장르" />
        <input aria-label="제목·저자" className={`${CONTROL} min-w-0 flex-1 basis-40`} value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} placeholder="제목·저자" />
        <button type="submit" className={`${CONTROL} bg-[var(--p)] px-3 font-[600] text-[var(--on-p)]`}>적용</button>
        <button type="button" className={CONTROL} onClick={reset}>초기화</button>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--t2)]">
        <p role="status" aria-live="polite" className="mr-auto">
          {loading ? '불러오는 중…' : error ? `조회 실패: ${error}` : `${n(total)}건 · ${page}/${pages}쪽`}
        </p>
        <Pager page={page} pages={pages} loading={loading} limit={limit} setFilter={setFilter} />
      </div>

      {!loading && !error && rows.length === 0 ? (
        <p className="break-keep rounded-[var(--r-md)] border border-dashed border-[var(--bd)] p-4 text-center text-[13px] text-[var(--t2)]">
          조건에 맞는 카탈로그 행이 없습니다. 가치·권리 정보는 enrich·rights 단계가 채우는 중일 수 있습니다.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-[var(--r-md)] border border-[var(--bd)]">
          <table className="w-full border-collapse text-[12px]">
            <thead className="bg-[var(--bg2)] text-left font-mono text-[10px] text-[var(--t2)]">
              <tr>
                <th scope="col" className="px-2 py-1.5">제목 · 저자</th>
                <th scope="col" className="px-2 py-1.5">소스</th>
                <th scope="col" className="px-2 py-1.5">장르</th>
                <th scope="col" className="px-2 py-1.5 text-right">인기</th>
                <th scope="col" className="px-2 py-1.5">대상</th>
                <th scope="col" className="px-2 py-1.5">권리</th>
                <th scope="col" className="px-2 py-1.5">보유</th>
              </tr>
            </thead>
            <tbody role="list">
              {rows.map((r) => (
                <CatalogRow key={r.id} row={r} open={open === r.id} toggle={() => setOpen((o) => (o === r.id ? null : r.id))} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex justify-end">
          <Pager page={page} pages={pages} loading={loading} limit={limit} setFilter={setFilter} />
        </div>
      )}
    </section>
  )
}

function GenreMapPanel({
  rows,
  error,
  selection,
  onSelect,
}: {
  rows: GenreMapRow[] | null
  error: string | null
  selection: GenreMapSelection | null
  onSelect: (selection: GenreMapSelection) => void
}) {
  if (error) return <p role="status" className="text-[12px] text-[var(--learn-error)]">장르 지도 조회 실패: {error}</p>
  const count = (genre: GenreMapGenre, audience: 'child' | 'teen' | 'adult', form: GenreMapForm) =>
    rows?.find((r) => r.genre === genre && r.audience === audience && r.form === form)?.eligible ?? 0
  return (
    <section className="rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-2" aria-label="장르·대상별 받을 수 있는 통과 후보">
      <h3 className="mb-1 text-[13px] font-semibold text-[var(--t1)]">장르 지도 · 받을 수 있는 통과 후보</h3>
      <p className="mb-2 text-[11px] text-[var(--t2)]">영어 · 권리 pass · 지원 본문 경로 · 장르·대상 분류 완료 행. 청소년 픽션 목표는 책·단편·연작 150개입니다.</p>
      {!rows ? <p role="status" className="text-[12px] text-[var(--t2)]">장르 지도를 불러오는 중…</p> : (
        <div className="max-h-[360px] overflow-auto rounded border border-[var(--bd)]">
          <table className="w-full border-collapse text-[11px]">
            <thead className="sticky top-0 bg-[var(--bg2)] text-left text-[var(--t2)]"><tr><th className="px-2 py-1">장르</th><th className="px-2 py-1">대상</th>{GENRE_MAP_FORMS.map((form) => <th key={form} className="px-2 py-1 text-right">{form}</th>)}</tr></thead>
            <tbody>{GENRE_MAP_GENRES.flatMap((genre) => (['child', 'teen', 'adult'] as const).map((audience) => {
              const fictionTotal = count(genre, audience, 'book') + count(genre, audience, 'short_story') + count(genre, audience, 'series')
              return <tr key={`${genre}-${audience}`} className={`border-t border-[var(--bd)] ${audience === 'teen' && fictionTotal < 150 ? 'bg-[color-mix(in_srgb,var(--learn-review)_8%,transparent)]' : ''}`}>
                <th scope="row" className="px-2 py-1 text-left font-medium">{genre}</th><td className="px-2 py-1">{audience}</td>
                {GENRE_MAP_FORMS.map((form) => {
                  const value = count(genre, audience, form)
                  const active = selection?.genre === genre && selection.audience === audience && selection.form === form
                  return <td key={form} className="px-2 py-1 text-right"><button type="button" disabled={value === 0} aria-pressed={active} onClick={() => onSelect({ genre, audience, form })} className={`min-h-[44px] min-w-[44px] rounded px-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bdf)] disabled:opacity-50 ${active ? 'bg-[var(--p)] text-[var(--on-p)]' : 'hover:bg-[var(--bg2)]'}`}>{value.toLocaleString()}</button></td>
                })}
              </tr>
            }) )}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Funnel({
  summary,
  error,
  isActive,
  apply,
}: {
  summary: CatalogSummary | null
  error: string | null
  isActive: (p: Partial<CatalogBrowseFilter>) => boolean
  apply: (p: Partial<CatalogBrowseFilter>) => void
}) {
  if (error) return <p className="text-[12px] text-[var(--learn-error)]">요약 실패: {error}</p>
  if (!summary) return <p className="text-[12px] text-[var(--t3)]">요약 집계 중…</p>
  const ALL = { source: null, verdict: null, owned: 'all', flag: null } as const
  const steps: Array<{ label: string; value: number; sub?: string; p: Partial<CatalogBrowseFilter> | null }> = [
    { label: '목록', value: summary.total, p: ALL },
    { label: '작품', value: summary.works, sub: `판본 묶음 ${pct(summary.works, summary.total)}`, p: null },
    { label: '권리 통과', value: summary.pass, sub: pct(summary.pass, summary.total), p: { ...ALL, verdict: 'pass' } },
    { label: '보유', value: summary.owned, sub: pct(summary.owned, summary.total), p: { ...ALL, owned: 'owned' } },
    { label: '주문 후보', value: summary.passNotOwned, sub: '통과 · 미보유', p: { ...ALL, verdict: 'pass', owned: 'not_owned' } },
  ]
  return (
    <div className="flex flex-col gap-1">
    <ol aria-label="카탈로그 깔때기" className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
      {steps.map((s, i) => {
        const body = (
          <>
            <span className="font-mono text-[10px] text-[var(--t2)]">{i > 0 && i < 4 ? '→ ' : ''}{s.label}</span>
            <span className="text-[18px] font-[700] tabular-nums text-[var(--t1)]">{n(s.value)}</span>
            {s.sub && <span className="font-mono text-[10px] text-[var(--t3)]">{s.sub}</span>}
          </>
        )
        const box = 'flex min-h-[44px] w-full flex-col items-start rounded-[var(--r-sm)] border px-2.5 py-1.5 text-left'
        return (
          <li key={s.label}>
            {s.p ? (
              <button
                type="button"
                aria-pressed={isActive(s.p)}
                onClick={() => apply(s.p!)}
                className={`${box} ${FOCUS} ${isActive(s.p) ? 'border-[var(--p)] bg-[var(--bg2)]' : 'border-[var(--bd)] bg-[var(--bg)] hover:bg-[var(--bg2)]'}`}
              >
                {body}
              </button>
            ) : (
              <div className={`${box} border-[var(--bd)] bg-[var(--bg)]`}>{body}</div>
            )}
          </li>
        )
      })}
    </ol>
    <ul aria-label="권리 표지" className="flex flex-wrap gap-1.5">
      {RIGHTS_FLAGS.map((fl) => {
        const p = { ...ALL, flag: fl }
        return (
          <li key={fl}>
            <button
              type="button"
              aria-pressed={isActive(p)}
              onClick={() => apply(p)}
              className={`min-h-[44px] rounded-[var(--r-full)] border px-3 text-[12px] ${FOCUS} ${isActive(p) ? 'border-[var(--p)] bg-[var(--bg2)]' : 'border-[var(--bd)] hover:bg-[var(--bg2)]'}`}
            >
              {RIGHTS_FLAG_LABEL[fl]} <span className="tabular-nums font-[700]">{n(summary.flags?.[fl] ?? 0)}</span>
            </button>
          </li>
        )
      })}
    </ul>
    </div>
  )
}

const MATRIX_COLS: VerdictFilter[] = ['pass', 'hold', 'reject', 'none']

function Matrix({
  summary,
  filter,
  apply,
}: {
  summary: CatalogSummary
  filter: CatalogBrowseFilter
  apply: (p: Partial<CatalogBrowseFilter>) => void
}) {
  const cell = (source: string, verdict: VerdictFilter | null, value: number, cls = '') => {
    const active = filter.source === source && filter.verdict === verdict && filter.owned === 'all'
    return (
      <button
        type="button"
        disabled={value === 0}
        aria-label={`${source} ${verdict ? VERDICT_LABEL[verdict] : '전체'} ${value}건`}
        aria-pressed={active}
        onClick={() => apply({ source: source as CatalogBrowseFilter['source'], verdict, owned: 'all' })}
        className={`min-h-[44px] w-full px-2 text-right tabular-nums ${FOCUS} disabled:text-[var(--t3)] disabled:opacity-50 ${active ? 'bg-[var(--bg2)] font-[700] ring-1 ring-inset ring-[var(--p)]' : 'hover:bg-[var(--bg2)]'} ${cls}`}
      >
        {value === 0 ? '·' : n(value)}
      </button>
    )
  }
  const browsable = (s: string) => (CATALOG_BROWSE_SOURCES as readonly string[]).includes(s)
  return (
    <details open className="rounded-[var(--r-md)] border border-[var(--bd)]">
      <summary className={`flex min-h-[44px] cursor-pointer items-center px-2.5 font-mono text-[11px] text-[var(--t2)] ${FOCUS}`}>
        소스 × 권리 ({summary.sources.length}개 소스 · 칸을 누르면 거른다)
      </summary>
      <div className="overflow-x-auto border-t border-[var(--bd)]">
        <table className="w-full border-collapse text-[12px]">
          <thead className="bg-[var(--bg2)] font-mono text-[10px] text-[var(--t2)]">
            <tr>
              <th scope="col" className="px-2 py-1 text-left">소스</th>
              <th scope="col" className="px-2 py-1 text-right">전체</th>
              {MATRIX_COLS.map((v) => (
                <th key={v} scope="col" className={`px-2 py-1 text-right ${VERDICT_TEXT[v]}`}>{VERDICT_LABEL[v]}</th>
              ))}
              <th scope="col" className="px-2 py-1 text-right">보유</th>
              <th scope="col" className="px-2 py-1 text-right">인기 측정</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--bd)]">
            {summary.sources.map((s) => (
              <tr key={s.source}>
                <th scope="row" className="px-2 text-left font-mono text-[11px] font-[500] text-[var(--t1)]">{s.source}</th>
                {browsable(s.source) ? (
                  <>
                    <td className="p-0">{cell(s.source, null, s.total, 'font-[600]')}</td>
                    {MATRIX_COLS.map((v) => (
                      <td key={v} className="p-0">{cell(s.source, v, s[v], VERDICT_TEXT[v])}</td>
                    ))}
                  </>
                ) : (
                  <>
                    <td className="px-2 text-right tabular-nums">{n(s.total)}</td>
                    {MATRIX_COLS.map((v) => (
                      <td key={v} className={`px-2 text-right tabular-nums ${VERDICT_TEXT[v]}`}>{n(s[v])}</td>
                    ))}
                  </>
                )}
                <td className="px-2 text-right tabular-nums text-[var(--t2)]">{n(s.owned)}</td>
                <td className="px-2 text-right tabular-nums text-[var(--t2)]">{pct(s.popularity, s.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

function Pager({
  page,
  pages,
  loading,
  limit,
  setFilter,
}: {
  page: number
  pages: number
  loading: boolean
  limit: number
  setFilter: React.Dispatch<React.SetStateAction<CatalogBrowseFilter>>
}) {
  return (
    <div className="flex items-center gap-1">
      <select aria-label="쪽 크기" className={CONTROL} value={limit} onChange={(e) => setFilter((f) => ({ ...f, limit: Number(e.target.value), offset: 0 }))}>
        {CATALOG_PAGE_SIZES.map((s) => (
          <option key={s} value={s}>{s}행</option>
        ))}
      </select>
      <button type="button" className={CONTROL} disabled={page <= 1 || loading} onClick={() => setFilter((f) => ({ ...f, offset: Math.max(0, f.offset - limit) }))}>
        이전
      </button>
      <button type="button" className={CONTROL} disabled={page >= pages || loading} onClick={() => setFilter((f) => ({ ...f, offset: f.offset + limit }))}>
        다음
      </button>
    </div>
  )
}

function CatalogRow({ row, open, toggle }: { row: CatalogBrowseRow; open: boolean; toggle: () => void }) {
  const fits = fitAudiences(row.audienceFit)
  const verdict: VerdictFilter = row.verdict ?? 'none'
  const detailId = `catalog-detail-${row.id}`
  return (
    <Fragment>
      <tr role="listitem" className="border-t border-[var(--bd)] align-middle hover:bg-[var(--bg2)]">
        <td className="max-w-[28rem] px-2 py-0">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailId}
            onClick={toggle}
            className={`flex min-h-[44px] w-full min-w-0 items-center gap-1.5 text-left ${FOCUS}`}
          >
            <span aria-hidden className="font-mono text-[10px] text-[var(--t3)]">{open ? '▾' : '▸'}</span>
            <span className="truncate font-english font-[600] text-[var(--t1)]">{row.title}</span>
            {row.author && <span className="truncate font-english italic text-[var(--t2)]">{row.author}</span>}
            {row.cautions.length > 0 && <span className="shrink-0 font-mono text-[10px] text-[var(--learn-review)]">주의{row.cautions.length}</span>}
          </button>
        </td>
        <td className="whitespace-nowrap px-2 font-mono text-[11px] text-[var(--t2)]">{row.source}</td>
        <td className="max-w-[8rem] truncate px-2 font-mono text-[11px] text-[var(--t2)]">
          {row.contentType !== 'book' ? `${CONTENT_TYPE_LABEL[row.contentType]} · ` : ''}
          {row.genre ?? '–'}
        </td>
        <td className="whitespace-nowrap px-2 text-right tabular-nums">
          {row.popularityPct == null ? <span className="text-[var(--t3)]">–</span> : `${Math.round(row.popularityPct * 100)}%`}
        </td>
        <td className="whitespace-nowrap px-2 text-[11px] text-[var(--t2)]">{fits.length ? fits.map((a) => AUDIENCE_LABEL[a]).join('·') : '–'}</td>
        <td className="whitespace-nowrap px-2">
          <span className={`font-[700] ${VERDICT_TEXT[verdict]}`}>{VERDICT_LABEL[verdict]}</span>
          {row.flags.map((fl) => (
            <span key={fl} className="ml-1 rounded-[var(--r-full)] border border-[var(--bd)] px-1.5 font-mono text-[10px] text-[var(--t2)]">{RIGHTS_FLAG_LABEL[fl]}</span>
          ))}
          {row.noBodySource && (
            <span className="ml-1 rounded-[var(--r-full)] border border-dashed border-[var(--bd)] px-1.5 font-mono text-[10px] text-[var(--t2)]">본문 경로 없음</span>
          )}
        </td>
        <td className="whitespace-nowrap px-2 text-[11px] text-[var(--t2)]">
          {row.owned ? '보유' : '–'}
          {row.primary === false ? ' · 대체판' : row.alternates > 0 ? ` · +${row.alternates}판` : ''}
        </td>
      </tr>
      {open && (
        <tr id={detailId} className="bg-[var(--bg2)]">
          <td colSpan={7} className="px-3 py-2">
            <div className="flex flex-col gap-1.5 text-[12px]">
              {row.appeal ? (
                <p className="break-keep leading-relaxed text-[var(--t1)]">{row.appeal}</p>
              ) : (
                <p className="text-[var(--t3)]">매력 설명 없음(enrich 드레인 전)</p>
              )}
              {row.cautions.length > 0 && <p className="break-keep text-[var(--learn-review)]">주의: {row.cautions.join(' · ')}</p>}
              {row.attribution && <p className="break-keep text-[11px] text-[var(--t2)]">출처 표시: {row.attribution}</p>}
              <p className="font-mono text-[10px] text-[var(--t2)]">
                {row.source}:{row.sourceId}
                {row.ageBand ? ` · ${row.ageBand}` : ''}
                {row.popularitySignal ? ` · 인기 근거 ${row.popularitySignal}` : ''}
              </p>
              <div className="flex flex-wrap gap-x-3">
                {row.sourceUrl && <ExtLink href={row.sourceUrl}>원문</ExtLink>}
                {row.knownFor.map((k) => (
                  <ExtLink key={k.url} href={k.url}>{k.text}</ExtLink>
                ))}
              </div>
              {row.rightsReasons.length > 0 && (
                <ul className="list-disc break-keep pl-5 text-[var(--t2)]">
                  {row.rightsReasons.map((reason, i) => (
                    <li key={i}>{reason}</li>
                  ))}
                  {row.rightsEvidence.map((u) => (
                    <li key={u}>
                      <a href={u} target="_blank" rel="noreferrer" className={`break-all text-[var(--p)] underline ${FOCUS}`}>{u}</a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  )
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`inline-flex min-h-[44px] items-center text-[var(--p)] underline underline-offset-2 ${FOCUS}`}>
      {children}
    </a>
  )
}

// apps/web/src/components/admin/curation/CatalogBrowser.tsx
// 「추천 시드 › 카탈로그」 — library_seed_catalog 를 소스·장르·대상·권리·인기·보유로 거르고
// curation_meta.value 의 appeal·cautions·known_for 와 rights 사유를 읽는다(읽기 전용).
// 필터·정규화는 lib/library/catalog/browse.ts, 쿼리는 서버 라우트(seed-catalog-browse).

'use client'

import { useEffect, useState } from 'react'
import {
  AUDIENCE_LABEL,
  AUDIENCES,
  CATALOG_BROWSE_SOURCES,
  CATALOG_PAGE_SIZE,
  VERDICT_LABEL,
  VERDICTS,
  catalogFilterQuery,
  fitAudiences,
  type CatalogBrowseFilter,
  type CatalogBrowseRow,
} from '@/lib/library/catalog/browse'

const DEFAULT_FILTER: CatalogBrowseFilter = {
  source: null,
  genre: null,
  audience: null,
  verdict: null,
  popMin: null,
  owned: 'all',
  search: null,
  sort: 'popularity',
  offset: 0,
}

const POP_OPTIONS = [
  { value: '', label: '전체' },
  { value: '0.5', label: '상위 50%' },
  { value: '0.8', label: '상위 20%' },
  { value: '0.95', label: '상위 5%' },
]

const VERDICT_STYLE: Record<'pass' | 'hold' | 'reject', string> = {
  pass: 'text-[var(--learn-known)] border-[var(--learn-known)]',
  hold: 'text-[var(--learn-review)] border-[var(--learn-review)]',
  reject: 'text-[var(--learn-error)] border-[var(--learn-error)]',
}

const CONTROL =
  'min-h-[44px] rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-2 text-[12px] text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bdf)]'

export function CatalogBrowser() {
  const [filter, setFilter] = useState<CatalogBrowseFilter>(DEFAULT_FILTER)
  const [searchDraft, setSearchDraft] = useState('')
  const [genreDraft, setGenreDraft] = useState('')
  const [rows, setRows] = useState<CatalogBrowseRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    setError(null)
    fetch(`/api/admin/library/seed-catalog-browse?${catalogFilterQuery(filter)}`, { signal: ctrl.signal })
      .then(async (res) => {
        const body = (await res.json()) as { rows?: CatalogBrowseRow[]; total?: number; message?: string }
        if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`)
        setRows(body.rows ?? [])
        setTotal(body.total ?? 0)
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        setError(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false)
      })
    return () => ctrl.abort()
  }, [filter])

  const update = (patch: Partial<CatalogBrowseFilter>) => setFilter((f) => ({ ...f, ...patch, offset: 0 }))
  const page = Math.floor(filter.offset / CATALOG_PAGE_SIZE) + 1
  const pages = Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE))

  return (
    <section className="flex flex-col gap-3" aria-label="카탈로그">
      <form
        className="flex flex-wrap items-end gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-3 py-2"
        onSubmit={(e) => {
          e.preventDefault()
          const g = genreDraft.trim().toLowerCase()
          update({ search: searchDraft.trim() || null, genre: /^[a-z0-9 _-]{1,40}$/.test(g) ? g : null })
        }}
      >
        <Field label="소스">
          <select className={CONTROL} value={filter.source ?? ''} onChange={(e) => update({ source: (e.target.value || null) as CatalogBrowseFilter['source'] })}>
            <option value="">전체</option>
            {CATALOG_BROWSE_SOURCES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="대상">
          <select className={CONTROL} value={filter.audience ?? ''} onChange={(e) => update({ audience: (e.target.value || null) as CatalogBrowseFilter['audience'] })}>
            <option value="">전체</option>
            {AUDIENCES.map((a) => (
              <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>
            ))}
          </select>
        </Field>
        <Field label="권리 판정">
          <select className={CONTROL} value={filter.verdict ?? ''} onChange={(e) => update({ verdict: (e.target.value || null) as CatalogBrowseFilter['verdict'] })}>
            <option value="">전체</option>
            {VERDICTS.map((v) => (
              <option key={v} value={v}>{VERDICT_LABEL[v]}</option>
            ))}
          </select>
        </Field>
        <Field label="인기">
          <select className={CONTROL} value={filter.popMin == null ? '' : String(filter.popMin)} onChange={(e) => update({ popMin: e.target.value ? Number(e.target.value) : null })}>
            {POP_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>
        <Field label="보유">
          <select className={CONTROL} value={filter.owned} onChange={(e) => update({ owned: e.target.value as CatalogBrowseFilter['owned'] })}>
            <option value="all">전체</option>
            <option value="not_owned">미보유</option>
            <option value="owned">보유</option>
          </select>
        </Field>
        <Field label="정렬">
          <select className={CONTROL} value={filter.sort} onChange={(e) => update({ sort: e.target.value as CatalogBrowseFilter['sort'] })}>
            <option value="popularity">인기 ↓</option>
            <option value="title">제목</option>
            <option value="recent">최근 수집</option>
          </select>
        </Field>
        <Field label="장르(genre_norm)">
          <input className={CONTROL} value={genreDraft} onChange={(e) => setGenreDraft(e.target.value)} placeholder="adventure" />
        </Field>
        <Field label="제목·저자">
          <input className={CONTROL} value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} />
        </Field>
        <button type="submit" className={`${CONTROL} bg-[var(--p)] px-3 font-[600] text-[var(--on-p)]`}>
          적용
        </button>
      </form>

      <p className="text-[12px] text-[var(--t2)]" role="status" aria-live="polite">
        {loading ? '불러오는 중…' : error ? `조회 실패: ${error}` : `${total.toLocaleString()}건 · ${page}/${pages}쪽`}
      </p>

      {!loading && !error && rows.length === 0 ? (
        <p className="break-keep rounded-[var(--r-md)] border border-dashed border-[var(--bd)] p-6 text-center text-[13px] text-[var(--t2)]">
          조건에 맞는 카탈로그 행이 없습니다. 가치·권리 정보는 enrich·rights 단계가 채우는 중일 수 있습니다.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--bd)] overflow-hidden rounded-[var(--r-md)] border border-[var(--bd)]">
          {rows.map((r) => (
            <CatalogRow key={r.id} row={r} />
          ))}
        </ul>
      )}

      <div className="flex items-center gap-2">
        <button type="button" className={CONTROL} disabled={filter.offset === 0 || loading} onClick={() => setFilter((f) => ({ ...f, offset: Math.max(0, f.offset - CATALOG_PAGE_SIZE) }))}>
          이전
        </button>
        <button type="button" className={CONTROL} disabled={page >= pages || loading} onClick={() => setFilter((f) => ({ ...f, offset: f.offset + CATALOG_PAGE_SIZE }))}>
          다음
        </button>
      </div>
    </section>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[11px] text-[var(--t2)]">{label}</span>
      {children}
    </label>
  )
}

function CatalogRow({ row }: { row: CatalogBrowseRow }) {
  const fits = fitAudiences(row.audienceFit)
  return (
    <li className="flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-baseline gap-2">
        {row.sourceUrl ? (
          <a href={row.sourceUrl} target="_blank" rel="noreferrer" className="font-english text-[14px] font-[600] text-[var(--t1)] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bdf)]">
            {row.title}
          </a>
        ) : (
          <span className="font-english text-[14px] font-[600] text-[var(--t1)]">{row.title}</span>
        )}
        {row.author && <span className="font-english text-[12px] italic text-[var(--t2)]">{row.author}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[var(--t2)]">
        <Tag>{row.source}</Tag>
        {row.genre && <Tag>{row.genre}</Tag>}
        {row.ageBand && <Tag>{row.ageBand}</Tag>}
        <Tag>
          인기 {row.popularityPct == null ? '미측정' : `${Math.round(row.popularityPct * 100)}%`}
          {row.popularitySignal ? ` · ${row.popularitySignal}` : ''}
        </Tag>
        {fits.length > 0 && <Tag>대상 {fits.map((a) => AUDIENCE_LABEL[a]).join('·')}</Tag>}
        {row.verdict ? (
          <span className={`rounded-[var(--r-full)] border px-2 py-0.5 font-[700] ${VERDICT_STYLE[row.verdict]}`}>
            권리 {VERDICT_LABEL[row.verdict]}
          </span>
        ) : (
          <Tag>권리 미판정</Tag>
        )}
        <Tag>{row.owned ? '보유' : '미보유'}</Tag>
        {row.primary === false && <Tag>대체 판본</Tag>}
        {row.alternates > 0 && <Tag>다른 판본 {row.alternates}</Tag>}
      </div>
      {row.appeal ? (
        <p className="break-keep text-[13px] leading-relaxed text-[var(--t1)]">{row.appeal}</p>
      ) : (
        <p className="text-[12px] text-[var(--t3)]">매력 설명 없음(enrich 드레인 전)</p>
      )}
      {row.cautions.length > 0 && (
        <p className="break-keep text-[12px] text-[var(--learn-review)]">주의: {row.cautions.join(' · ')}</p>
      )}
      {row.knownFor.length > 0 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
          {row.knownFor.map((k) => (
            <li key={k.url}>
              <a href={k.url} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center text-[var(--p)] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bdf)]">
                {k.text}
              </a>
            </li>
          ))}
        </ul>
      )}
      {row.rightsReasons.length > 0 && (
        <details className="text-[12px] text-[var(--t2)]">
          <summary className="inline-flex min-h-[44px] cursor-pointer items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bdf)]">
            권리 사유 {row.rightsReasons.length}건
          </summary>
          <ul className="list-disc break-keep pl-5">
            {row.rightsReasons.map((reason, i) => (
              <li key={i}>{reason}</li>
            ))}
            {row.rightsEvidence.map((u) => (
              <li key={u}>
                <a href={u} target="_blank" rel="noreferrer" className="break-all text-[var(--p)] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bdf)]">{u}</a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  )
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-[var(--r-full)] border border-[var(--bd)] bg-[var(--bg)] px-2 py-0.5">{children}</span>
}

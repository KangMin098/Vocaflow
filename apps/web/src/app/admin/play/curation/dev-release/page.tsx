// apps/web/src/app/admin/play/curation/dev-release/page.tsx
//
// 개발 발행 현황판(PLAY_ADMIN_MASTER_DESIGN §4) — 이끎 꾸러미마다 release(dev/없음)·개발 발행 관문 사유·
// 영어 소리 클립·한국어 핍 소리 경고·쪽 주석 독립 확인 수. 읽기만 — 발행·해제는 꾸러미 편집기에서.

import Link from 'next/link'

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import { hubHref } from '@/lib/play-factory/curation-board'
import type { DevBoardRow } from '@/lib/play-factory/dev-release-action'
import { loadDevReleaseBoard } from '@/lib/play-factory/dev-release-server'

export const dynamic = 'force-dynamic'

const linkClass = 'inline-flex min-h-11 items-center rounded-lg border border-[var(--bd)] px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const STATUS: Record<string, string> = { draft: '초안', in_review: '검수 대기', approved: '승인', rejected: '반려', retired: '내림' }

export default async function DevReleaseBoardPage() {
  await requireAdmin('/admin/play/curation/dev-release')
  let rows: DevBoardRow[] = []
  let error = ''
  try { rows = await loadDevReleaseBoard() } catch (e) { error = e instanceof Error ? e.message : '현황을 읽지 못했습니다' }
  const dev = rows.filter((r) => r.release === 'dev').length

  return <main className="mx-auto max-w-6xl space-y-5 p-6 break-keep">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm text-[var(--t2)]">everyEn Play · Play 큐레이션</p><h1 className="text-2xl font-semibold">개발 발행 현황</h1></div>
      <div className="flex flex-wrap gap-2"><Link className={linkClass} href={hubHref('books')}>그림책·꾸러미 탭</Link><AdminScreenHelp screen="play-curation" tab="개발 발행 현황" /></div>
    </header>
    {error ? <p role="alert">{error}</p> : <p className="text-sm">이끎 꾸러미 {rows.length}권 · 개발 발행 {dev}권 · 관문 통과 {rows.filter((r) => r.gateOk).length}권</p>}
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">이끎 꾸러미별 개발 발행 상태</caption>
        <thead><tr className="border-b border-[var(--bd)]">
          <th scope="col" className="p-2">책</th><th scope="col" className="p-2">상태</th><th scope="col" className="p-2">개발 발행</th><th scope="col" className="p-2">관문</th>
          <th scope="col" className="p-2">영어 소리</th><th scope="col" className="p-2">한국어 핍 소리</th><th scope="col" className="p-2">쪽 주석 독립 확인</th>
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-[var(--bd)] align-top">
              <td className="p-2"><Link className="underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" href={hubHref('books', { bundle: r.bookId })}>{r.title || r.bookId.slice(0, 8)}</Link><span className="block text-[var(--t2)]"><code>{r.id.slice(0, 8)}</code> · r{r.revision}</span></td>
              <td className="p-2">{STATUS[r.status] ?? r.status}</td>
              <td className="p-2">{r.release === 'dev' ? '개발 발행됨' : '없음'}</td>
              <td className="p-2">{r.gateOk ? '통과' : <>막힘 {r.reasons.length}건<ul className="list-disc pl-4">{r.reasons.map((x) => <li key={x}><code>{x}</code></li>)}</ul></>}{r.warnings.length > 0 && <span className="block text-[var(--t2)]">경고: {r.warnings.join(', ')}</span>}</td>
              <td className="p-2">{r.englishClips.have}/{r.englishClips.need}{r.englishClips.have < r.englishClips.need ? ' — 모자람' : ''}</td>
              <td className="p-2">{r.koreanVoiceMissing > 0 ? `없음 ${r.koreanVoiceMissing} — 경고(개발 발행은 막지 않음 · 운영 관문은 막음)` : '있음'}</td>
              <td className="p-2">AI 확인 {r.confirmations.ai} · 사람 {r.confirmations.human}{r.confirmations.rejected ? ` · 거부 ${r.confirmations.rejected}` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </main>
}

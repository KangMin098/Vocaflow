// apps/web/src/app/api/admin/play/shelf/route.ts
// GET ?unit=<id>              → 도서 선반 후보(카탈로그)
// GET ?unit=<id>&book=<uuid>  → 은행 책의 아는 낱말 비율·판 추천(조회 때 계산, 저장 없음)
// GET ?editions=1             → 판 목록(검수 대기 포함)
// GET ?bundles=1              → 책 꾸러미 목록
// GET ?inventory=1            → 레벨(섬)별 재료 재고 vs 최소 재고(PLAY_MOTTO_DESIGN §8.2) — 읽기만
// GET ?workbench=1            → 책 작업대 목록(은행 StoryWeaver 책 · 책 단위 큐레이션 판정 · 판/꾸러미 상태)
// GET ?workbench_book=<uuid>[&unit=<id>] → 책 한 권(쪽·유닛 맞춤·가리킬 낱말 후보·판 초안) — 읽기만
// POST {action:'check_bundle'|'save_bundle'|'submit_bundle', book_id, revision, elements} · {action:'review_bundle', id, revision, decision, note}
// POST {action:'guide_status', id} → 이끎 발행 관문·C 표본(읽기만)
// POST {action:'review_guide', id, revision, role:'english'|'fact'|'tone_safety', decision:'approved'|'changes_requested', note, changed?, checklist?}
//   — 검수자 = 인증된 관리자(서버), 제작자와 다른 계정 · 영어≠사실(canReview), 기록은 elements.guide.reviews
// POST {action:'confirm_page_notes', id, revision} → 저장된 쪽 주석 확정 — 확정자 = 인증된 관리자, 시각 = 서버(본문 confirmed_* 무시)
// POST {action:'check_edition'|'submit_edition', artifact} · {action:'review_edition', id, decision, note}
import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { hasSupersededAudio, proposedBookQuestions } from '@/lib/play-factory/book-question-pilot'
import { SAFETY_CHECKS } from '@/lib/play-factory/guide-review'
import { checkBundleAgainstBook, checkEditionAgainstBook, confirmPlayGuideNotes, guideStatus, reviewPlayGuide, latestOriginalBundle, listPlayBundles, listPlayEditions, loadBundleBook, reviewPlayBundle, savePlayBundle, loadBookFit, loadShelfCandidates, playUnitIds, reviewPlayEdition, submitPlayEdition } from '@/lib/play-factory/book-shelf-server'
import { listWorkbenchBooks, openWorkbenchBook } from '@/lib/play-factory/book-workbench-server'
import type { PlayEditionArtifact } from '@vocaflow/library-pipeline/story'
import type { PlayBookBundleElements } from '@/lib/play-factory/book-bundle'
import { loadMaterialInventory } from '@/lib/play-factory/material-inventory-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: Request): Promise<NextResponse> {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  const params = new URL(request.url).searchParams
  if (params.get('inventory') === '1') {
    try {
      return NextResponse.json({ inventory: await loadMaterialInventory() })
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : '재고를 읽지 못했습니다.' }, { status: 500 })
    }
  }
  if (params.get('editions') === '1') {
    try {
      return NextResponse.json({ editions: await listPlayEditions() })
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : '판 목록을 읽지 못했습니다.' }, { status: 500 })
    }
  }
  if (params.get('workbench') === '1') {
    try {
      return NextResponse.json({ books: await listWorkbenchBooks() })
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : '책 작업대 목록을 읽지 못했습니다.' }, { status: 500 })
    }
  }
  const workbenchBook = params.get('workbench_book')
  if (workbenchBook !== null) {
    if (!UUID.test(workbenchBook)) return NextResponse.json({ error: '책 id 형식이 아닙니다.' }, { status: 400 })
    const unitHint = params.get('unit')
    if (unitHint !== null && !playUnitIds().includes(unitHint as never)) return NextResponse.json({ error: '알 수 없는 유닛입니다.' }, { status: 400 })
    try {
      return NextResponse.json({ book: await openWorkbenchBook(workbenchBook, unitHint) })
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : '책을 읽지 못했습니다.' }, { status: 404 })
    }
  }
  const bundleBook = params.get('bundle_book')
  if (bundleBook !== null) {
    if (!UUID.test(bundleBook)) return NextResponse.json({ error: '책 id 형식이 아닙니다.' }, { status: 400 })
    try {
      const [book, bundle] = await Promise.all([loadBundleBook(bundleBook), latestOriginalBundle(bundleBook)])
      return NextResponse.json({ book, bundle, replaceAudio: hasSupersededAudio(book.id, bundle?.elements.motto_questions), proposedQuestions: proposedBookQuestions(book) })
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : '책을 읽지 못했습니다.' }, { status: 404 })
    }
  }
  if (params.get('bundles') === '1') {
    try {
      return NextResponse.json({ bundles: await listPlayBundles() })
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : '꾸러미 목록을 읽지 못했습니다.' }, { status: 500 })
    }
  }
  const unit = params.get('unit') ?? ''
  const book = params.get('book')
  if (!playUnitIds().includes(unit as never)) return NextResponse.json({ error: '유닛을 고르세요.', units: playUnitIds() }, { status: 400 })
  if (book !== null && !UUID.test(book)) return NextResponse.json({ error: '책 id 형식이 아닙니다.' }, { status: 400 })
  try {
    if (book) return NextResponse.json({ fit: await loadBookFit(book, unit) })
    return NextResponse.json({ units: playUnitIds(), candidates: await loadShelfCandidates(unit) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : '선반을 읽지 못했습니다.' }, { status: 500 })
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  let body: { action?: string; artifact?: PlayEditionArtifact; id?: string; decision?: string; note?: string; book_id?: string; revision?: number; elements?: PlayBookBundleElements; role?: string; checklist?: unknown; changed?: unknown[] }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'JSON 형식이 아닙니다.' }, { status: 400 })
  }
  try {
    if (body.action === 'check_edition' || body.action === 'submit_edition') {
      const artifact = body.artifact
      if (!artifact || typeof artifact !== 'object' || !UUID.test(String(artifact.book_id ?? ''))) return NextResponse.json({ error: '판 JSON(book_id 포함)이 필요합니다.' }, { status: 400 })
      if (body.action === 'check_edition') return NextResponse.json({ check: await checkEditionAgainstBook(artifact) })
      const result = await submitPlayEdition(admin.id, artifact)
      return NextResponse.json(result, { status: result.edition ? 200 : 422 })
    }
    if (body.action === 'review_edition') {
      if (!UUID.test(String(body.id ?? '')) || (body.decision !== 'approved' && body.decision !== 'rejected')) return NextResponse.json({ error: '판 id와 결정이 필요합니다.' }, { status: 400 })
      const note = String(body.note ?? '').trim()
      if (note.length < 1 || note.length > 2000) return NextResponse.json({ error: '검수 근거를 1~2000자로 적으세요.' }, { status: 400 })
      return NextResponse.json({ edition: await reviewPlayEdition(admin.id, body.id!, body.decision, note) })
    }
    if (body.action === 'check_bundle' || body.action === 'save_bundle' || body.action === 'submit_bundle') {
      if (!UUID.test(String(body.book_id ?? '')) || !body.elements || typeof body.elements !== 'object') return NextResponse.json({ error: '책 id와 꾸러미가 필요합니다.' }, { status: 400 })
      if (body.action === 'check_bundle') return NextResponse.json({ check: await checkBundleAgainstBook(body.book_id!, body.elements) })
      const revision = Number(body.revision ?? 0)
      if (!Number.isInteger(revision) || revision < 0) return NextResponse.json({ error: '개정 번호가 올바르지 않습니다.' }, { status: 400 })
      const result = await savePlayBundle(admin.id, body.book_id!, revision, body.elements, body.action === 'submit_bundle')
      return NextResponse.json(result, { status: result.bundle ? 200 : 422 })
    }
    if (body.action === 'guide_status') {
      if (!UUID.test(String(body.id ?? ''))) return NextResponse.json({ error: '꾸러미 id가 필요합니다.' }, { status: 400 })
      return NextResponse.json(await guideStatus(body.id!))
    }
    if (body.action === 'review_guide') {
      const revision = Number(body.revision)
      if (!UUID.test(String(body.id ?? '')) || !Number.isInteger(revision) || revision < 1) return NextResponse.json({ error: '꾸러미 id·개정이 필요합니다.' }, { status: 400 })
      if (body.role !== 'english' && body.role !== 'fact' && body.role !== 'tone_safety') return NextResponse.json({ error: '검수 종류(english·fact·tone_safety)가 필요합니다.' }, { status: 400 })
      if (body.decision !== 'approved' && body.decision !== 'changes_requested') return NextResponse.json({ error: '결정(approved·changes_requested)이 필요합니다.' }, { status: 400 })
      const note = String(body.note ?? '').trim()
      if (note.length < 1 || note.length > 2000) return NextResponse.json({ error: '검수 근거를 1~2000자로 적으세요.' }, { status: 400 })
      const checklist = body.checklist && typeof body.checklist === 'object' ? Object.fromEntries(SAFETY_CHECKS.map((k) => [k, (body.checklist as Record<string, unknown>)[k] === true])) : undefined
      const changed = Array.isArray(body.changed) ? body.changed.filter((c): c is string => typeof c === 'string') : undefined
      // actor 는 인증된 관리자 id 만 쓴다(본문의 actor·producer 는 받지 않는다).
      return NextResponse.json(await reviewPlayGuide(admin.id, body.id!, revision, { role: body.role, decision: body.decision, note, changed, checklist }))
    }
    if (body.action === 'confirm_page_notes') {
      const revision = Number(body.revision)
      if (!UUID.test(String(body.id ?? '')) || !Number.isInteger(revision) || revision < 1) return NextResponse.json({ error: '꾸러미 id·개정이 필요합니다.' }, { status: 400 })
      return NextResponse.json(await confirmPlayGuideNotes(admin.id, body.id!, revision))
    }
    if (body.action === 'review_bundle') {
      const revision = Number(body.revision)
      if (!UUID.test(String(body.id ?? '')) || !Number.isInteger(revision) || (body.decision !== 'approved' && body.decision !== 'rejected')) return NextResponse.json({ error: '꾸러미 id·개정·결정이 필요합니다.' }, { status: 400 })
      const note = String(body.note ?? '').trim()
      if (note.length < 1 || note.length > 2000) return NextResponse.json({ error: '검수 근거를 1~2000자로 적으세요.' }, { status: 400 })
      return NextResponse.json({ bundle: await reviewPlayBundle(admin.id, body.id!, revision, body.decision, note) })
    }
    return NextResponse.json({ error: '알 수 없는 동작' }, { status: 400 })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : '처리하지 못했습니다.' }, { status: 500 })
  }
}

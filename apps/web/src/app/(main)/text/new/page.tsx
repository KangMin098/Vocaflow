// apps/web/src/app/(main)/text/new/page.tsx
// TextViewer 입력 화면 — 직접 입력 → texts INSERT → /text 이동
// Phase 4-2: 직접 입력 탭만 동작. 파일/URL 은 준비 중 안내 (Phase 5+ 처리).

'use client'

import { ArrowLeft, ArrowRight, BookOpen, FileText, RotateCcw, Trash2, Moon, Sun } from 'lucide-react'
import { Gwonjeom } from '@/components/ui/press/Gwonjeom'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { useToast } from '@/components/ui/Toast'
import { useTheme } from '@/hooks/useTheme'

import { InputModeTabs, type InputMode } from '@/components/text-viewer/InputModeTabs'
import { SampleScripts } from '@/components/text-viewer/SampleScripts'
import { CONTENT_MAX, TextInput } from '@/components/text-viewer/TextInput'
import { BookChapterInput } from '@/components/text-viewer/BookChapterInput'
import { saveText } from '@/lib/text-viewer/save-text'
import {
  saveUserBook,
  type UserBookChapter,
} from '@/lib/text-viewer/save-user-book'
import { ExtractionPanel } from '@/components/text-extract/ExtractionPanel'
import {
  clearDraft,
  hasDraftContent,
  readDraft,
  saveDraft,
  type TextNewDraft,
} from '@/lib/text-viewer/draft'

/** 초안 · 폼 내용 비교 키 — savedAt 은 빼고 구조와 입력 칸만 */
function draftKey(d: Omit<TextNewDraft, 'savedAt'>): string {
  return JSON.stringify([d.structure, d.title, d.author, d.text, d.bookTitle, d.bookAuthor, d.chapters.map((c) => [c.title, c.content])])
}

const CONTENT_MIN = 50
const TITLE_MAX = 200

/** 단일 스크립트 입력 vs 책(챕터별) 입력 — InputModeTabs 의 file/url 과는 별개 축 */
type StructureMode = 'single' | 'book'

export default function TextViewerNewPage() {
  const router = useRouter()
  const { theme, toggleTheme } = useTheme()
  const toast = useToast()

  const [mode, setMode] = useState<InputMode>('text')
  /** v06.34 — 단일 스크립트 vs 책(챕터별) 구조 모드 */
  const [structure, setStructure] = useState<StructureMode>('single')

  // 단일 모드 상태
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [text, setText] = useState('')

  // 책 모드 상태
  const [bookTitle, setBookTitle] = useState('')
  const [bookAuthor, setBookAuthor] = useState('')
  const [chapters, setChapters] = useState<UserBookChapter[]>([
    { title: '', content: '' },
  ])

  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ── 초안 보존 (B3) ──────────────────────────────────────────────
  //   여기서 나가면 붙여넣은 본문이 통째로 사라지던 화면이었다. 이제 sessionStorage 에
  //   1초 디바운스로 남기고, 돌아오면 "이어 쓰기 / 버리기" 한 줄로 복구한다.
  //   복구 배너를 **자동 적용하지 않는** 이유: 새 글을 쓰러 온 사람의 빈 폼을
  //   말없이 옛 글로 덮는 것이 잃는 것보다 나쁘다. 고르게 한다.
  const [pendingDraft, setPendingDraft] = useState<TextNewDraft | null>(null)
  /** 복구 배너에 답하기 전(또는 이미 복구·폐기한 뒤)인지 — 답하기 전에는 덮어쓰지 않는다 */
  const draftDecidedRef = useRef(false)
  /**
   * 디바운스가 아직 쓰지 않은 최신 스냅샷 — 라우트를 떠날 때(언마운트) · pagehide 에만 즉시 쓴다.
   *   디바운스 정리(입력마다)에서 쓰지 않는다. 저장 성공 · 버리기 · 빈 폼이면 null 로 비워 되살아나지 않게 한다.
   */
  const unsavedDraftRef = useRef<Omit<TextNewDraft, 'savedAt'> | null>(null)
  /** 저장이 성공한 뒤에는 이 화면의 어떤 늦은 타이머 · 떠나기도 초안을 쓰지 않는다 */
  const draftConsumedRef = useRef(false)
  /** 이 화면 인스턴스가 아직 마운트돼 있는가 — 늦은 저장 응답이 떠난 화면 · 새 화면을 건드리지 않게 */
  const mountedRef = useRef(false)
  /** 지금 폼 내용의 키 — 저장 응답이 돌아왔을 때 보낸 내용과 같은지 비교한다 */
  const currentKeyRef = useRef('')

  useEffect(() => {
    const d = readDraft()
    if (d) setPendingDraft(d)
    else draftDecidedRef.current = true
  }, [])

  useEffect(() => {
    if (!draftDecidedRef.current) return
    const snapshot = {
      structure,
      title,
      author,
      text,
      bookTitle,
      bookAuthor,
      chapters,
    } as const
    if (draftConsumedRef.current) return
    // 빈 폼은 초안으로 남기지 않는다 — 남기면 다음 진입마다 빈 배너가 뜬다.
    if (!hasDraftContent(snapshot)) {
      unsavedDraftRef.current = null
      clearDraft()
      return
    }
    unsavedDraftRef.current = snapshot
    const t = window.setTimeout(() => {
      // 늦은 타이머 — 그 사이 저장 · 버리기가 있었으면 쓰지 않는다
      if (!draftDecidedRef.current || draftConsumedRef.current || unsavedDraftRef.current !== snapshot) return
      saveDraft(snapshot)
      unsavedDraftRef.current = null
    }, 1_000)
    return () => window.clearTimeout(t)
  }, [structure, title, author, text, bookTitle, bookAuthor, chapters])

  currentKeyRef.current = draftKey({ structure, title, author, text, bookTitle, bookAuthor, chapters })
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  // 떠날 때(라우트 언마운트 · pagehide) — 아직 쓰지 않은 최신 스냅샷만 즉시 쓴다. 허용된 상태(결정됨 · 미저장)일 때만.
  //   저장소가 막혀 있어도(quota 등) saveDraft 가 조용히 넘어간다 — 보존은 최선 노력이지 저장 보장이 아니다.
  useEffect(() => {
    const flush = () => {
      const pending = unsavedDraftRef.current
      if (!pending || !draftDecidedRef.current || draftConsumedRef.current) return
      saveDraft(pending)
      unsavedDraftRef.current = null
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  const restoreDraft = () => {
    if (!pendingDraft) return
    setStructure(pendingDraft.structure)
    setTitle(pendingDraft.title)
    setAuthor(pendingDraft.author)
    setText(pendingDraft.text)
    setBookTitle(pendingDraft.bookTitle)
    setBookAuthor(pendingDraft.bookAuthor)
    setChapters(pendingDraft.chapters)
    draftDecidedRef.current = true
    setPendingDraft(null)
  }

  const discardDraft = () => {
    unsavedDraftRef.current = null
    clearDraft()
    draftDecidedRef.current = true
    setPendingDraft(null)
  }

  /** 저장 성공 — 초안은 더 이상 초안이 아니다. 남은 디바운스 · 떠나기 쓰기도 끈다 */
  const consumeDraft = () => {
    draftConsumedRef.current = true
    draftDecidedRef.current = false
    unsavedDraftRef.current = null
    clearDraft()
  }

  const trimmedTitle = title.trim()
  const trimmedContent = text.trim()
  const trimmedBookTitle = bookTitle.trim()
  const validChapters = chapters
    .map((c) => ({ title: c.title.trim(), content: c.content.trim() }))
    .filter((c) => c.title || c.content)

  // 단일 모드 저장 가능 조건
  //   상한 검사가 없어서, 브라우저가 잘라낸 본문이 "성공적으로" 저장되던 결함이 있었다
  //   (v06.35 · TextInput 하드 절단 제거와 한 쌍). 넘치면 저장을 막아 절단을 만들지 않는다.
  const canSaveSingle =
    structure === 'single' &&
    trimmedTitle.length > 0 &&
    trimmedTitle.length <= TITLE_MAX &&
    trimmedContent.length >= CONTENT_MIN &&
    trimmedContent.length <= CONTENT_MAX

  // 책 모드 저장 가능 조건 — 책 제목 + 모든 챕터 (제목 + content≥CONTENT_MIN)
  const canSaveBook =
    structure === 'book' &&
    trimmedBookTitle.length > 0 &&
    trimmedBookTitle.length <= TITLE_MAX &&
    validChapters.length > 0 &&
    validChapters.every((c) => c.title && c.content.length >= CONTENT_MIN)

  const canSave = mode === 'text' && (canSaveSingle || canSaveBook)

  /**
   * 저장 Promise 가 거부됨 — 응답을 받지 못해 저장됐는지 알 수 없다(연결 끊김 · 서버 액션 실패 등).
   *   자동으로 다시 보내지 않는다. 입력 · 초안은 그대로 두고, 이미 저장됐을 수 있으니 목록부터 확인하도록 안내한다.
   *   이 화면이 이미 떠났으면 아무것도 하지 않는다(새 화면에 옛 결과를 싣지 않는다).
   */
  const saveUnconfirmed = () => {
    if (!mountedRef.current) return
    setError('저장 결과를 확인하지 못했어요. 이미 저장됐을 수 있으니 내 스크립트 목록을 먼저 확인하고, 없으면 다시 저장해 주세요.')
    setIsSaving(false)
  }

  /** ok:false — 떠난 화면이면 무시, 아니면 기존 오류 문구 그대로 */
  const saveFailed = (message: string) => {
    if (!mountedRef.current) return
    setError(message)
    setIsSaving(false)
  }

  /**
   * 저장 성공 응답 — 보낸 내용(submittedKey)을 이 화면이 아직 그대로 들고 있을 때만 초안을 소비하고 알림 · 이동한다.
   *   떠났거나(새 화면 · 새 초안 B) 그 사이 입력이 바뀌었으면: 저장소의 초안이 **보낸 내용 그대로일 때만** 지운다(B 는 지키지 않는다고 단정하지 않는다).
   *   서버 쓰기를 취소하거나 중복을 막았다고 말하지 않는다 — 보낸 글은 저장됐을 수 있다.
   */
  const saveSucceeded = (submittedKey: string, onOwned: () => void) => {
    const stillOwning = mountedRef.current && currentKeyRef.current === submittedKey
    if (stillOwning) {
      onOwned()
      return
    }
    const stored = readDraft()
    if (stored && draftKey(stored) === submittedKey) clearDraft()
    if (mountedRef.current) {
      setIsSaving(false)
      setError('보낸 글은 저장됐어요. 그 뒤에 바꾼 내용은 아직 저장하지 않았어요 — 이어서 고친 뒤 다시 저장해 주세요.')
    }
  }

  const handleSave = async () => {
    if (!canSave || isSaving) return
    setError(null)
    setIsSaving(true)

    const submittedKey = currentKeyRef.current
    if (structure === 'single') {
      let result: Awaited<ReturnType<typeof saveText>>
      try {
        result = await saveText({
          title: trimmedTitle,
          content: trimmedContent,
          author: author.trim() || undefined,
        })
      } catch {
        saveUnconfirmed()
        return
      }
      if (result.ok) {
        // 저장됐으면 초안은 더 이상 초안이 아니다 — 남기면 다음 진입에 유령 배너가 뜬다.
        saveSucceeded(submittedKey, () => {
          consumeDraft()
          toast.success('스크립트가 저장됐어요', { title: '저장 완료' })
          router.push('/text')
        })
      } else {
        saveFailed(result.error)
      }
    } else {
      let result: Awaited<ReturnType<typeof saveUserBook>>
      try {
        result = await saveUserBook({
          bookTitle: trimmedBookTitle,
          author: bookAuthor.trim() || undefined,
          chapters: validChapters,
        })
      } catch {
        saveUnconfirmed()
        return
      }
      if (result.ok) {
        const savedTitle = trimmedBookTitle
        saveSucceeded(submittedKey, () => {
          consumeDraft()
          toast.success(
            `${result.count}개 챕터로 "${savedTitle}" 저장됐어요`,
            { title: '책 저장 완료' },
          )
          router.push('/text')
        })
      } else {
        saveFailed(result.error)
      }
    }
  }

  return (
    <>
      {/* ── 헤더 ── */}
      <header className="flex h-[60px] flex-shrink-0 items-center gap-s-4 border-b border-bd bg-bg px-s-4 lg:px-s-6">
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate font-editorial text-base font-[600] leading-tight tracking-tight text-t1 sm:text-lg">
            새 스크립트 추가
          </h1>
          <p className="truncate font-mono text-[10px] uppercase tracking-wider text-t3">
            {isSaving ? '저장 중...' : '직접 입력 · 파일 · URL'}
          </p>
        </div>

        <div className="flex-1" />

        <Link
          href="/text"
          aria-label="스크립트 허브로 돌아가기"
          className="flex min-h-11 items-center gap-2 rounded-md px-3 font-display text-[12px] font-[600] text-t2 transition-colors duration-normal hover:bg-bg2 hover:text-t1"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>허브</span>
        </Link>

        <button
          onClick={toggleTheme}
          aria-label="테마 전환"
          // 보이는 크기(36px)는 그대로, 누르는 영역만 44px — /wordvault 헤더가 쓰는 것과 같은 방식.
          className="flex h-11 w-11 items-center justify-center rounded-md text-t2 transition-colors duration-normal hover:bg-bg2 hover:text-t1"
        >
          {theme === 'light' ? <Moon size={16} strokeWidth={2} /> : <Sun size={16} strokeWidth={2} />}
        </button>
      </header>

      {/* ── 메인 ── */}
      <main className="flex-1 overflow-y-auto p-s-4 lg:p-s-6">
        <div className="mx-auto max-w-[var(--ios-content-wide-max)]">
          <div className="mb-s-8">
            <div className="mb-s-3 flex items-center gap-s-2">
              <FileText size={14} className="text-p" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-t3">
                — 새 스크립트 추가하기
              </span>
            </div>

            <h2 className="mb-s-3 font-display text-2xl font-extrabold leading-[1.1] tracking-[-0.02em] text-t1 sm:text-3xl">
              직접 입력한 스크립트를
              <br />
              <span className="text-p">내 라이브러리에 추가</span>합니다
            </h2>

            <p className="max-w-xl font-body text-sm leading-relaxed text-t2 sm:text-base">
              제목과 본문을 입력해 보관하세요. 본문 입력 시 다축 VRL 기반 AI 단어 추출이 활성화됩니다.
            </p>
          </div>

          {/* 쓰다 만 글 복구 — 이 화면에서 나가도 본문이 남는다는 유일한 증거다 */}
          {pendingDraft && (
            <div
              role="status"
              className="mb-s-4 flex flex-col gap-s-3 rounded-xl border border-p/30 bg-p-light px-s-4 py-s-3 sm:flex-row sm:items-center"
            >
              <p className="flex-1 break-keep font-body text-sm leading-relaxed text-t1">
                쓰던 글이 남아 있어요 —{' '}
                {pendingDraft.structure === 'book'
                  ? `책 "${pendingDraft.bookTitle || '제목 없음'}" · 챕터 ${pendingDraft.chapters.length}개`
                  : `"${pendingDraft.title || '제목 없음'}" · ${pendingDraft.text.trim().length}자`}
              </p>
              <div className="flex gap-s-2">
                <button
                  type="button"
                  onClick={restoreDraft}
                  className="inline-flex min-h-11 items-center gap-s-2 rounded-md bg-p px-s-4 font-display text-[13px] font-semibold text-[var(--on-p)] transition-colors duration-normal hover:bg-p-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-p focus-visible:ring-offset-2 active:scale-[0.99] disabled:opacity-40"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  이어 쓰기
                </button>
                <button
                  type="button"
                  onClick={discardDraft}
                  className="inline-flex min-h-11 items-center gap-s-2 rounded-md border border-bd bg-bg px-s-4 font-display text-[13px] font-semibold text-t2 transition-colors duration-normal hover:bg-bg2 hover:text-t1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-p focus-visible:ring-offset-2 active:scale-[0.99] disabled:opacity-40"
                >
                  <Trash2 size={14} aria-hidden="true" />
                  버리기
                </button>
              </div>
            </div>
          )}

          <InputModeTabs value={mode} onChange={setMode} />

          {mode === 'text' && (
            <>
              {/* v06.34 — 구조 모드 토글: 단일 스크립트 vs 책 (챕터별) */}
              <div className="mb-s-4 flex flex-col gap-s-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-t3">
                  입력 구조
                </span>
                <div
                  role="radiogroup"
                  aria-label="스크립트 구조"
                  className="grid grid-cols-2 gap-s-2 rounded-xl border border-bd bg-bg2 p-s-1"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={structure === 'single'}
                    onClick={() => setStructure('single')}
                    className={[
                      'flex min-h-11 items-center justify-center gap-s-2 rounded-lg px-s-3 py-s-2 font-display text-sm font-[600] transition-all duration-normal',
                      structure === 'single'
                        ? 'bg-bg text-t1 shadow-sm'
                        : 'text-t3 hover:text-t1',
                    ].join(' ')}
                  >
                    <FileText size={14} aria-hidden />
                    <span>단일 스크립트</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={structure === 'book'}
                    onClick={() => setStructure('book')}
                    className={[
                      'flex min-h-11 items-center justify-center gap-s-2 rounded-lg px-s-3 py-s-2 font-display text-sm font-[600] transition-all duration-normal',
                      structure === 'book'
                        ? 'bg-bg text-t1 shadow-sm'
                        : 'text-t3 hover:text-t1',
                    ].join(' ')}
                  >
                    <BookOpen size={14} aria-hidden />
                    <span>책 (챕터별)</span>
                  </button>
                </div>
                <p className="font-body text-xs text-t3">
                  {structure === 'single'
                    ? '단일 본문 1개를 그대로 저장합니다.'
                    : '책 1권을 챕터별로 입력해 하나의 책으로 묶입니다.'}
                </p>
              </div>

              {structure === 'single' && (
                <>
                  {/* 제목 */}
                  <div className="mb-s-4">
                    <label
                      htmlFor="text-title"
                      className="mb-s-2 block font-mono text-[10px] font-semibold uppercase tracking-wider text-t3"
                    >
                      제목 <span className="text-error">*</span>
                    </label>
                    <input
                      id="text-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={TITLE_MAX + 20}
                      placeholder="예: The Great Gatsby — Chapter 1"
                      className="w-full rounded-lg border border-bd bg-bg px-s-4 py-s-3 font-display text-base text-t1 placeholder:text-t3 transition-all duration-normal focus:border-bdf focus:outline-none focus:ring-2 focus:ring-p/20"
                    />
                    <div className="mt-s-1 flex justify-end font-mono text-[10px] text-t3">
                      <span className={trimmedTitle.length > TITLE_MAX ? 'text-error' : ''}>
                        {trimmedTitle.length} / {TITLE_MAX}
                      </span>
                    </div>
                  </div>

                  {/* 저자 (선택) */}
                  <div className="mb-s-4">
                    <label
                      htmlFor="text-author"
                      className="mb-s-2 block font-mono text-[10px] font-semibold uppercase tracking-wider text-t3"
                    >
                      저자 <span className="text-t3">(선택)</span>
                    </label>
                    <input
                      id="text-author"
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      maxLength={120}
                      placeholder="예: F. Scott Fitzgerald"
                      className="w-full rounded-lg border border-bd bg-bg px-s-4 py-s-3 font-body text-sm text-t1 placeholder:text-t3 transition-all duration-normal focus:border-bdf focus:outline-none focus:ring-2 focus:ring-p/20"
                    />
                  </div>

                  {/* 본문 */}
                  <div className="mb-s-2">
                    <label
                      htmlFor="text-content"
                      className="mb-s-2 block font-mono text-[10px] font-semibold uppercase tracking-wider text-t3"
                    >
                      본문 <span className="text-error">*</span>{' '}
                      <span id="text-content-min" className="text-t3">최소 {CONTENT_MIN}자</span>
                    </label>
                    <TextInput id="text-content" describedBy="text-content-min" value={text} onChange={setText} onClear={() => setText('')} />
                  </div>

                  <div className="mb-s-6">
                    <SampleScripts
                      onSelect={(sampleText, sampleTitle) => {
                        setText(sampleText)
                        if (!trimmedTitle) setTitle(sampleTitle)
                        toast.success(`"${sampleTitle}" 적용됨`)
                      }}
                    />
                  </div>

                  {/* Phase 3A: 다축 VRL AI 단어 추출 — composite score + evaluation breakdown */}
                  <ExtractionPanel
                    text={trimmedContent.length >= CONTENT_MIN ? trimmedContent : ''}
                    onSaved={(count) =>
                      toast.success(`${count}개 단어를 내 단어장에 추가했어요`, {
                        title: 'AI 단어 추출 완료',
                      })
                    }
                  />
                </>
              )}

              {structure === 'book' && (
                <div className="mb-s-6">
                  <BookChapterInput
                    bookTitle={bookTitle}
                    onBookTitleChange={setBookTitle}
                    author={bookAuthor}
                    onAuthorChange={setBookAuthor}
                    chapters={chapters}
                    onChaptersChange={setChapters}
                  />
                </div>
              )}
            </>
          )}

          {(mode === 'file' || mode === 'url') && (
            <div className="mb-s-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-bd bg-bg2 px-s-6 py-s-12 text-center">
              <div className="mb-s-3 flex h-12 w-12 items-center justify-center rounded-full bg-bg3 text-t3">
                <Gwonjeom size={20} />
              </div>
              <p className="font-display text-base font-bold text-t1">
                이 입력 방식은 준비 중입니다
              </p>
              <p className="mt-s-1 font-body text-sm text-t2">
                곧 만나보실 수 있어요. 지금은 텍스트 직접 입력으로 시작해 보세요.
              </p>
              <button
                type="button"
                onClick={() => setMode('text')}
                className="mt-s-4 inline-flex items-center gap-s-1 rounded-md border border-bd bg-bg px-s-3 py-s-2 font-display text-[12px] font-semibold text-t2 transition-colors duration-normal hover:border-p hover:text-p"
              >
                직접 입력으로 이동
                <ArrowRight size={12} />
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-s-4 rounded-lg border border-error bg-error-light px-s-4 py-s-3 font-body text-sm text-error"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave || isSaving}
            className="group relative flex h-14 w-full items-center justify-center gap-s-3 overflow-hidden rounded-xl bg-p font-display text-base font-bold text-[var(--on-p)] shadow-sm transition-all duration-normal hover:bg-p-hover hover:shadow-lg active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-p"
          >
            {isSaving ? (
              <>
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-ti/40 border-t-ti"
                  aria-hidden="true"
                />
                <span>저장 중...</span>
              </>
            ) : (
              <>
                {structure === 'book' ? <BookOpen size={18} /> : <FileText size={18} />}
                <span>
                  {structure === 'book' && validChapters.length > 0
                    ? `저장하기 (${validChapters.length}개 챕터)`
                    : '저장하기'}
                </span>
                <ArrowRight
                  size={18}
                  className="transition-transform duration-normal group-hover:translate-x-1"
                />
              </>
            )}
          </button>

          <p className="pt-s-4 text-center font-mono text-[10px] uppercase tracking-[0.1em] text-t3">
            저장 후 내 라이브러리에서 바로 학습할 수 있어요
          </p>
        </div>
      </main>
    </>
  )
}

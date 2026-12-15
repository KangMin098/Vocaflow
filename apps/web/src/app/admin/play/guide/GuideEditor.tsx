// apps/web/src/app/admin/play/guide/GuideEditor.tsx
'use client'
// 「8. 이끎 꾸러미」 — 등급·섬·책 전체 재료·세 순간 재료·소리 클립 편집(PLAY_GUIDE_PACK_CURATION_DESIGN §2·§3).
// guide 는 큐레이터가 처음 손댈 때만 만든다(손대지 않은 꾸러미는 같은 바이트로 다시 저장된다).
// 옛 guardian 값은 읽기 전용으로만 보여 주고 지우지 않는다. 제작자·검수 기록은 서버가 정한다.
import {
  ABILITY_TAGS, LINK_KINDS, LOOP_KINDS, LOOP_RULES, MOMENTS, SAFETY_HAZARDS, guardianToGuideView, guideReadiness,
  type AbilityTag, type CheckMethod, type GuideGrade, type GuideLoop, type GuideMoment, type LinkKind, type LoopKind, type LoopValue, type MomentKey, type PlayGuidePack, type SafetyHazard,
} from '@/lib/play-factory/guide-pack'
import { PageNotesEditor } from './PageNotesEditor'

const input = 'min-h-11 w-full rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
export const MOMENT_LABEL: Record<MomentKey, string> = { open: '열기(읽기 전)', point: '짚기(읽은 뒤)', link: '잇기(화면 밖)' }
export const LOOP_LABEL: Record<LoopKind, string> = { find_count: '찾기·세기', sort_pattern: '모으기·잇기', compare_order: '견주기·차례', why: '까닭', compare_explain: '견주어 말하기', investigate: '알아보기' }
export const METHOD_LABEL: Record<CheckMethod, string> = { tap_count: '눌러 세기', tap_find: '눌러 찾기', drag_group: '끌어 모으기', page_turn: '다음 쪽 넘기기', side_by_side: '대어 보기', order_scenes: '차례 놓기', rechoose: '다시 고르기', table_place: '표에 놓기' }
const LINK_LABEL: Record<LinkKind, string> = { find: '찾아보기', draw: '그리기', move: '몸으로', together: '같이 해 보기' }
const HAZARD_LABEL: Record<SafetyHazard, string> = { fire: '불', knife: '칼', small_parts: '작은 물건', chemical: '약품' }
const ABILITY_LABEL: Record<AbilityTag, string> = { observe: '관찰', classify: '분류', infer: '추론', compare: '비교', count: '세기', measure: '재기', predict: '예측', sequence: '순서' }
const VOICE_KEYS = [['open', '영어 · 열기'], ['point', '영어 · 짚기'], ['link', '영어 · 잇기'], ['pipOpen', '핍 · 열기'], ['pipPoint', '핍 · 짚기'], ['pipLink', '핍 · 잇기'], ['misconception', '「정말일까?」']] as const

/** 「1, 3」(1부터) ↔ [0, 2](0부터) */
const toPages = (s: string) => s.split(/[,\s]+/).map((x) => Number(x) - 1).filter((n) => Number.isInteger(n) && n >= 0)
const fromPages = (p: readonly number[] | undefined) => (p ?? []).map((n) => n + 1).join(', ')

export function newGuide(level?: number): PlayGuidePack {
  return { version: 1, grade: 'B', island: level && level >= 1 && level <= 6 ? level : 1, learnKo: '' }
}

// 2판: 열기·짚기는 고리를 쓰므로 순간별 답 자리를 두지 않는다. 잇기만 「해 봤어요」.
const emptyMoment = (k: MomentKey): GuideMoment => ({ parentKo: '', parentTipKo: '', en: '', pipKo: '', ...(k === 'link' ? { answer: { kind: 'did_it' as const } } : {}), laterLineKo: '', replies: ['', '', ''] })

export function newLoop(kind: LoopKind, evidencePage = 1): GuideLoop {
  return { kind, question_en: '', options: [], evidence_page: evidencePage, check: { method: LOOP_RULES[kind].methods[0], answer: '' }, estimate_scored: false }
}
/** 「3, 4, 5」 → [3, 4, 5] · 「cat, dog」 → ['cat', 'dog'] — 수처럼 보이면 수로. */
const toValues = (s: string): LoopValue[] => s.split(',').map((x) => x.trim()).filter(Boolean).map((x) => (/^-?[0-9]+$/.test(x) ? Number(x) : x))

export function GuideEditor({ guide, onChange, pageCount, pages, storyWords, savedGuide, onConfirmNotes, guardian, level, disabled }: {
  guide: PlayGuidePack | undefined
  onChange: (g: PlayGuidePack) => void
  pageCount: number
  /** 책 쪽 그림(보관 삽화 주소) — 쪽 주석 편집기 */
  pages?: { image: string; text?: string }[]
  /** 이야기 낱말 관문 통과 낱말(서버 loadStoryWords) — 섬 1~3 영어 검사가 관문과 같게 본다 */
  storyWords?: readonly string[]
  /** 서버에 저장된 guide — 쪽 주석 확정 가능 여부 */
  savedGuide?: PlayGuidePack
  onConfirmNotes?: () => Promise<void>
  guardian?: { talkKo?: string; answerEn?: string; missionKo?: string }
  level?: number
  disabled?: boolean
}) {
  const legacy = guardianToGuideView(guardian)
  const legacyRows = MOMENTS.flatMap((k) => Object.entries(legacy[k] ?? {}).filter(([, v]) => v).map(([f, v]) => ({ k, f, v: String(v) })))

  if (!guide) {
    return (
      <fieldset className="space-y-3 rounded-lg border border-[var(--bd)] p-3">
        <legend className="px-2 font-semibold">8. 이끎 꾸러미</legend>
        <p className="text-sm text-[var(--t2)]">아직 이끎 꾸러미가 없습니다. 시작하기 전에는 꾸러미가 바뀌지 않습니다.</p>
        {legacyRows.length > 0 && <LegacyGuardian rows={legacyRows} />}
        <button type="button" className={button} disabled={disabled} onClick={() => onChange(newGuide(level))}>이끎 꾸러미 시작</button>
      </fieldset>
    )
  }

  const g = guide
  const set = (patch: Partial<PlayGuidePack>) => onChange({ ...g, ...patch })
  const setMoment = (k: MomentKey, patch: Partial<GuideMoment>) => set({ moments: { ...g.moments, [k]: { ...(g.moments?.[k] ?? emptyMoment(k)), ...patch } } })
  const ready = guideReadiness(g, { pageCount, bookWords: pages?.map((p) => p.text ?? ''), storyWords })
  const needsMoments = g.grade !== 'C'
  const toggle = <T,>(list: readonly T[] | undefined, v: T) => (list ?? []).includes(v) ? (list ?? []).filter((x) => x !== v) : [...(list ?? []), v]

  return (
    <fieldset className="space-y-4 rounded-lg border border-[var(--bd)] p-3">
      <legend className="px-2 font-semibold">8. 이끎 꾸러미</legend>
      <p className="text-sm text-[var(--t2)]">수업안·교사 안내의 문장은 옮기지 않습니다. 책 한 권에 고리 하나 — 열기는 고리의 질문·보기, 짚기는 고리의 확인, 잇기는 고리에 맞는 잇기만 씁니다. 「헷갈리는 생각」에는 근거 쪽이 있어야 합니다. 쪽 번호는 1부터 적습니다.</p>

      <div className="grid gap-3 md:grid-cols-3">
        <label className="space-y-1 text-sm"><span className="block">등급</span>
          <select className={input} disabled={disabled} value={g.grade} onChange={(e) => set({ grade: e.target.value as GuideGrade })}>
            <option value="A">A — 세 순간 + 사실 검수 필수</option><option value="B">B — 세 순간</option><option value="C">C — 배우는 것만(표본 검수)</option>
          </select>
        </label>
        <label className="space-y-1 text-sm"><span className="block">섬(1~6)</span>
          <select className={input} disabled={disabled} value={g.island} onChange={(e) => set({ island: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>섬 {n}</option>)}</select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" disabled={disabled} checked={!!g.hasFacts} onChange={(e) => set({ hasFacts: e.target.checked })} />사실 내용이 있는 책(사실 검수)</label>
        <label className="space-y-1 text-sm md:col-span-3"><span className="block">배우는 것 한 줄(「이 책으로 ○○를 만나요」)</span>
          <input className={input} disabled={disabled} value={g.learnKo} onChange={(e) => set({ learnKo: e.target.value })} />
        </label>
      </div>

      {legacyRows.length > 0 && <LegacyGuardian rows={legacyRows} />}

      {needsMoments && (
        <>
          <LoopEditor guide={g} pageCount={pageCount} disabled={disabled} onLoop={(loop) => set({ loop })} />
          {g.question && (
            <div className="rounded-lg border border-dashed border-[var(--bd)] p-3 text-sm">
              <p className="font-semibold">1판 미리 고르는 질문(읽기 전용 · 2판은 고리)</p>
              <p>{g.question.promptKo} {g.question.promptEn && <span lang="en">/ {g.question.promptEn}</span>} · 그림 {fromPages(g.question.pictures)}쪽 · 근거 {fromPages(g.question.evidencePages)}쪽</p>
            </div>
          )}
          {g.loop && LOOP_RULES[g.loop.kind]?.needsNotes && (
            <PageNotesEditor notes={g.page_notes} savedNotes={savedGuide?.page_notes} evidencePage={g.loop.evidence_page} imageUrl={pages?.[g.loop.evidence_page]?.image || undefined}
              method={g.loop.check?.method} disabled={disabled} onChange={(page_notes) => set({ page_notes })} onConfirm={savedGuide ? onConfirmNotes : undefined} />
          )}

          <div className="grid gap-3 rounded-lg border border-[var(--bd)] p-3 md:grid-cols-2">
            <h4 className="font-semibold md:col-span-2">헷갈리는 생각 {g.grade === 'A' && g.island >= 4 ? '(필수)' : '(있으면)'}</h4>
            {g.misconception ? (
              <>
                <label className="space-y-1 text-sm"><span className="block">아이용 「정말일까?」(영어)</span><input className={input} lang="en" disabled={disabled} value={g.misconception.childEn} onChange={(e) => set({ misconception: { ...g.misconception!, childEn: e.target.value } })} /></label>
                <label className="space-y-1 text-sm"><span className="block">부모용 한 줄</span><input className={input} disabled={disabled} value={g.misconception.parentKo} onChange={(e) => set({ misconception: { ...g.misconception!, parentKo: e.target.value } })} /></label>
                <PageList label="근거 쪽(바로잡는 문장)" value={g.misconception.evidencePages} disabled={disabled} onChange={(p) => set({ misconception: { ...g.misconception!, evidencePages: p } })} />
                <button type="button" className={button} disabled={disabled} onClick={() => set({ misconception: undefined })}>헷갈리는 생각 빼기</button>
              </>
            ) : <button type="button" className={button} disabled={disabled} onClick={() => set({ misconception: { childEn: '', parentKo: '', evidencePages: [] } })}>헷갈리는 생각 넣기</button>}
          </div>

          <div className="grid gap-3 rounded-lg border border-[var(--bd)] p-3 md:grid-cols-2">
            <h4 className="font-semibold md:col-span-2">잇기 · 준비물 · 능력 표시</h4>
            <label className="space-y-1 text-sm"><span className="block">잇기 유형</span>
              <select className={input} disabled={disabled} value={g.linkKind ?? ''} onChange={(e) => set({ linkKind: (e.target.value || undefined) as LinkKind | undefined })}>
                <option value="">고르세요</option>{LINK_KINDS.filter((k) => !g.loop || LOOP_RULES[g.loop.kind]?.links.includes(k) || g.linkKind === k).map((k) => <option key={k} value={k}>{LINK_LABEL[k]}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm"><span className="block">준비물(같이 해 보기일 때)</span><input className={input} disabled={disabled} value={g.materialsKo ?? ''} onChange={(e) => set({ materialsKo: e.target.value || undefined })} /></label>
            <div className="text-sm" role="group" aria-label="위험 표시"><span className="block">위험 표시(하나라도 있으면 A·B 발행 불가)</span>
              <div className="flex flex-wrap gap-3">{SAFETY_HAZARDS.map((h) => <label key={h} className="flex min-h-11 items-center gap-1"><input type="checkbox" disabled={disabled} checked={(g.hazards ?? []).includes(h)} onChange={() => set({ hazards: toggle(g.hazards, h) })} />{HAZARD_LABEL[h]}</label>)}</div>
            </div>
            <div className="text-sm" role="group" aria-label="능력 표시"><span className="block">능력 표시</span>
              <div className="flex flex-wrap gap-3">{ABILITY_TAGS.map((t) => <label key={t} className="flex min-h-11 items-center gap-1"><input type="checkbox" disabled={disabled} checked={(g.abilities ?? []).includes(t)} onChange={() => set({ abilities: toggle(g.abilities, t) })} />{ABILITY_LABEL[t]}</label>)}</div>
            </div>
            <label className="space-y-1 text-sm"><span className="block">인물 이름(쉼표로 · 여기 적은 이름만 섬 영어 검사에서 뺌)</span><input lang="en" className={input} disabled={disabled} value={(g.names ?? []).join(', ')} onChange={(e) => set({ names: e.target.value.split(',').map((n) => n.trimStart()) })} /></label>
            {g.grade === 'A' && (
              <>
                <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" disabled={disabled} checked={!!g.isExplorationUnit} onChange={(e) => set({ isExplorationUnit: e.target.checked })} />탐험 유닛</label>
                {g.isExplorationUnit && <label className="space-y-1 text-sm"><span className="block">탐험 걸음 수(5 필요)</span><input type="number" min={0} max={10} className={input} disabled={disabled} value={g.explorationSteps ?? 0} onChange={(e) => set({ explorationSteps: Number(e.target.value) })} /></label>}
              </>
            )}
          </div>

          {MOMENTS.map((k) => {
            const m = g.moments?.[k] ?? emptyMoment(k)
            return (
              <div key={k} className="grid gap-3 rounded-lg border border-[var(--bd)] p-3 md:grid-cols-2">
                <h4 className="font-semibold md:col-span-2">{MOMENT_LABEL[k]}</h4>
                <label className="space-y-1 text-sm"><span className="block">부모 대본(아이에게 하는 말)</span><input className={input} disabled={disabled} value={m.parentKo} onChange={(e) => setMoment(k, { parentKo: e.target.value })} /></label>
                <label className="space-y-1 text-sm"><span className="block">부모 도움말 한 줄</span><input className={input} disabled={disabled} value={m.parentTipKo} onChange={(e) => setMoment(k, { parentTipKo: e.target.value })} /></label>
                <label className="space-y-1 text-sm"><span className="block">영어 한 문장(6낱말 안팎)</span><input className={input} lang="en" disabled={disabled} value={m.en} onChange={(e) => setMoment(k, { en: e.target.value })} /></label>
                <label className="space-y-1 text-sm"><span className="block">핍 대사(한국어)</span><input className={input} disabled={disabled} value={m.pipKo} onChange={(e) => setMoment(k, { pipKo: e.target.value })} /></label>
                {k === 'link'
                  ? <p className="text-sm">아이의 답 자리: 「해 봤어요」(녹음·사진 없음) · 잇기 유형은 고리에 맞는 것만</p>
                  : (
                    <div className="text-sm">
                      <p>아이의 답 자리: {k === 'open' ? '고리의 질문·보기로 어림(채점 안 함)' : '고리의 확인 활동'}</p>
                      {m.answer?.kind === 'pick' && (
                        <p className="font-semibold">1판 자유 질문(그림 {fromPages(m.answer.pictures)}쪽)이 남아 있어 관문을 못 넘습니다.{' '}
                          <button type="button" className={button} disabled={disabled} onClick={() => { const { answer: _a, ...rest } = m; void _a; set({ moments: { ...g.moments, [k]: rest } }) }}>옛 자유 질문 빼기</button>
                        </p>
                      )}
                    </div>
                  )}
                <label className="space-y-1 text-sm"><span className="block">부모에게 가는 한 줄 틀</span><input className={input} disabled={disabled} value={m.laterLineKo ?? ''} onChange={(e) => setMoment(k, { laterLineKo: e.target.value })} /></label>
                <div className="grid gap-2 md:col-span-2 md:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <label key={i} className="space-y-1 text-sm"><span className="block">돌려줄 말 {i + 1}</span>
                      <input className={input} disabled={disabled} value={m.replies?.[i] ?? ''} onChange={(e) => { const r = [...(m.replies ?? ['', '', ''])]; r[i] = e.target.value; setMoment(k, { replies: r }) }} />
                    </label>
                  ))}
                </div>
              </div>
            )
          })}

          <div className="grid gap-3 rounded-lg border border-[var(--bd)] p-3 md:grid-cols-4">
            <h4 className="font-semibold md:col-span-4">소리 클립 id(받아 적기 검증 통과한 것만)</h4>
            {VOICE_KEYS.map(([key, label]) => (
              <label key={key} className="space-y-1 text-sm"><span className="block">{label}</span>
                <input className={input} disabled={disabled} value={g.voice?.[key] ?? ''} onChange={(e) => set({ voice: { ...g.voice, [key]: e.target.value.trim() || undefined } })} />
              </label>
            ))}
          </div>
        </>
      )}

      <div className="rounded-lg border border-[var(--bd)] p-3 text-sm" role="status" aria-live="polite">
        <p className="font-semibold">{ready.ok ? '재료가 모두 있습니다' : `모자란 재료 ${ready.missing.length}개`}</p>
        {!ready.ok && <ul className="mt-1 list-disc pl-5">{ready.missing.map((m) => <li key={m}><code>{m}</code></li>)}</ul>}
        {!!ready.warnings?.length && <p className="mt-1 text-[var(--t2)]">경고(책 글 낱말 — 이야기 낱말 관문 전 임시 허용): {ready.warnings.map((w) => <code key={w} className="mr-2">{w}</code>)}</p>}
      </div>
    </fieldset>
  )
}

function LoopEditor({ guide, pageCount, disabled, onLoop }: { guide: PlayGuidePack; pageCount: number; disabled?: boolean; onLoop: (l: GuideLoop) => void }) {
  const loop = guide.loop
  if (!loop) {
    return (
      <div className="space-y-2 rounded-lg border border-[var(--bd)] p-3 text-sm">
        <h4 className="font-semibold">고리(세 순간이 모두 여기서 나옵니다)</h4>
        <p>고리가 없습니다 — A·B 등급은 고리가 있어야 합니다.</p>
        <button type="button" className={button} disabled={disabled} onClick={() => onLoop(newLoop(guide.island >= 3 ? 'compare_order' : guide.island === 2 ? 'sort_pattern' : 'find_count', Math.min(1, Math.max(0, pageCount - 1))))}>고리 시작</button>
      </div>
    )
  }
  const rule = LOOP_RULES[loop.kind]
  const method = loop.check?.method ?? rule.methods[0]
  const ans = loop.check?.answer
  const set = (patch: Partial<GuideLoop>) => onLoop({ ...loop, ...patch, estimate_scored: false })
  const setAnswer = (answer: LoopValue | LoopValue[]) => set({ check: { method, answer } })
  const noteValues = [...new Set((guide.page_notes?.items ?? []).map((i) => (method === 'drag_group' ? i.group ?? '' : i.label)).filter(Boolean))]
  return (
    <div className="grid gap-3 rounded-lg border border-[var(--bd)] p-3 text-sm md:grid-cols-2">
      <h4 className="font-semibold md:col-span-2">고리(세 순간이 모두 여기서 나옵니다)</h4>
      <label className="space-y-1"><span className="block">고리 유형</span>
        <select className={input} disabled={disabled} value={loop.kind} onChange={(e) => { const kind = e.target.value as LoopKind; const r = LOOP_RULES[kind]; set({ kind, check: { method: r.methods.includes(method) ? method : r.methods[0], answer: ans ?? '' } }) }}>
          {LOOP_KINDS.map((k) => <option key={k} value={k}>{LOOP_LABEL[k]} — 섬 {LOOP_RULES[k].lowestIsland}부터</option>)}
        </select>
      </label>
      <label className="space-y-1"><span className="block">확인 방법(이 유형에 허용된 것만)</span>
        <select className={input} disabled={disabled} value={method} onChange={(e) => { const m = e.target.value as CheckMethod; set({ check: { method: m, answer: m === 'order_scenes' ? [] : '' } }) }}>
          {rule.methods.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
        </select>
      </label>
      {guide.island < rule.lowestIsland && <p className="font-semibold md:col-span-2">이 유형은 섬 {rule.lowestIsland}부터입니다 — 지금 섬 {guide.island}에는 배정할 수 없습니다.</p>}
      <label className="space-y-1 md:col-span-2"><span className="block">질문(영어 · 9낱말 이하 · 열기에서 씁니다)</span><input className={input} lang="en" disabled={disabled} value={loop.question_en} onChange={(e) => set({ question_en: e.target.value })} /></label>
      <label className="space-y-1"><span className="block">미리 답할 보기 2~3(쉼표 · 수·낱말 · 채점 안 함)</span>
        <input className={input} lang="en" disabled={disabled} defaultValue={loop.options.join(', ')} key={`opt-${loop.options.join(',')}`} onBlur={(e) => set({ options: toValues(e.target.value) })} />
      </label>
      <label className="space-y-1"><span className="block">근거 쪽(확인하는 그림)</span>
        <select className={input} disabled={disabled} value={loop.evidence_page} onChange={(e) => set({ evidence_page: Number(e.target.value) })}>
          {Array.from({ length: Math.max(pageCount, loop.evidence_page + 1) }, (_, i) => <option key={i} value={i}>{i + 1}쪽{i === 0 ? '(첫 쪽 — 답이 미리 보일 수 있음)' : ''}</option>)}
        </select>
      </label>
      {method === 'tap_count' ? (
        <label className="space-y-1"><span className="block">정답(센 수 = 쪽 주석의 수)</span>
          <input type="number" min={0} className={input} disabled={disabled} value={ans === '' || ans === undefined || Array.isArray(ans) ? '' : Number(ans)} onChange={(e) => setAnswer(e.target.value === '' ? '' : Number(e.target.value))} />
        </label>
      ) : method === 'order_scenes' ? (
        <label className="space-y-1"><span className="block">정답 차례(점 이름을 쉼표로 = 쪽 주석의 차례)</span>
          <input className={input} lang="en" disabled={disabled} defaultValue={Array.isArray(ans) ? ans.join(', ') : ''} key={`ord-${Array.isArray(ans) ? ans.join(',') : ''}`} onBlur={(e) => setAnswer(e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} />
        </label>
      ) : method === 'rechoose' ? (
        <label className="space-y-1"><span className="block">정답(보기 가운데 하나)</span>
          <select className={input} disabled={disabled} value={String(ans ?? '')} onChange={(e) => setAnswer(loop.options.find((o) => String(o) === e.target.value) ?? '')}>
            <option value="">고르세요</option>{loop.options.map((o) => <option key={String(o)} value={String(o)}>{String(o)}</option>)}
          </select>
        </label>
      ) : (
        <label className="space-y-1"><span className="block">{method === 'drag_group' ? '정답(모을 묶음 이름 = 쪽 주석의 묶음)' : '정답(점 이름 = 쪽 주석의 이름)'}</span>
          <input className={input} lang="en" disabled={disabled} value={Array.isArray(ans) ? ans.join(', ') : String(ans ?? '')} list="guide-note-values" onChange={(e) => setAnswer(e.target.value)} />
          <datalist id="guide-note-values">{noteValues.map((v) => <option key={v} value={v} />)}</datalist>
        </label>
      )}
      <p className="text-[var(--t2)] md:col-span-2">허용 잇기: {rule.links.map((l) => LINK_LABEL[l]).join(' · ')}{guide.linkKind && !rule.links.includes(guide.linkKind) ? ` — 지금 잇기(${LINK_LABEL[guide.linkKind]})는 이 고리에 맞지 않습니다` : ''}</p>
      {loop.signals?.length ? <p className="text-[var(--t2)] md:col-span-2">초안 판정 신호: {loop.signals.join(', ')}{loop.reason ? ` · ${loop.reason}` : ''}</p> : null}
    </div>
  )
}

function PageList({ label, value, onChange, disabled }: { label: string; value: readonly number[] | undefined; onChange: (p: number[]) => void; disabled?: boolean }) {
  return (
    <label className="space-y-1 text-sm"><span className="block">{label}</span>
      <input className={input} inputMode="numeric" disabled={disabled} defaultValue={fromPages(value)} key={fromPages(value)} onBlur={(e) => onChange(toPages(e.target.value))} />
    </label>
  )
}

function LegacyGuardian({ rows }: { rows: { k: MomentKey; f: string; v: string }[] }) {
  return (
    <div className="rounded-lg border border-dashed border-[var(--bd)] p-3 text-sm">
      <p className="font-semibold">옛 보호자 한 줄(guardian · 읽기 전용 · 지우지 않음)</p>
      <ul className="mt-1 space-y-1">{rows.map((r) => <li key={`${r.k}.${r.f}`}>{MOMENT_LABEL[r.k]} · {r.f}: <span lang={r.f === 'en' ? 'en' : undefined}>{r.v}</span></li>)}</ul>
    </div>
  )
}

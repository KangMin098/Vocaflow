// apps/web/src/app/admin/play/guide/GuideEditor.tsx
'use client'
// 「8. 이끎 꾸러미」 — 등급·섬·책 전체 재료·세 순간 재료·소리 클립 편집(PLAY_GUIDE_PACK_CURATION_DESIGN §2·§3).
// guide 는 큐레이터가 처음 손댈 때만 만든다(손대지 않은 꾸러미는 같은 바이트로 다시 저장된다).
// 옛 guardian 값은 읽기 전용으로만 보여 주고 지우지 않는다. 제작자·검수 기록은 서버가 정한다.
import {
  ABILITY_TAGS, LINK_KINDS, MOMENTS, SAFETY_HAZARDS, guardianToGuideView, guideReadiness,
  type AbilityTag, type GuideGrade, type GuideMoment, type LinkKind, type MomentKey, type PlayGuidePack, type SafetyHazard,
} from '@/lib/play-factory/guide-pack'

const input = 'min-h-11 w-full rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
export const MOMENT_LABEL: Record<MomentKey, string> = { open: '열기(읽기 전)', point: '짚기(읽은 뒤)', link: '잇기(화면 밖)' }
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

const emptyMoment = (k: MomentKey): GuideMoment => ({ parentKo: '', parentTipKo: '', en: '', pipKo: '', answer: k === 'link' ? { kind: 'did_it' } : { kind: 'pick', pictures: [] }, laterLineKo: '', replies: ['', '', ''] })

export function GuideEditor({ guide, onChange, pageCount, guardian, level, disabled }: {
  guide: PlayGuidePack | undefined
  onChange: (g: PlayGuidePack) => void
  pageCount: number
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
  const ready = guideReadiness(g, { pageCount })
  const needsMoments = g.grade !== 'C'
  const toggle = <T,>(list: readonly T[] | undefined, v: T) => (list ?? []).includes(v) ? (list ?? []).filter((x) => x !== v) : [...(list ?? []), v]

  return (
    <fieldset className="space-y-4 rounded-lg border border-[var(--bd)] p-3">
      <legend className="px-2 font-semibold">8. 이끎 꾸러미</legend>
      <p className="text-sm text-[var(--t2)]">수업안·교사 안내의 문장은 옮기지 않습니다. 질문과 「헷갈리는 생각」에는 근거 쪽이 있어야 합니다. 쪽 번호는 1부터 쉼표로 적습니다.</p>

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
          <div className="grid gap-3 rounded-lg border border-[var(--bd)] p-3 md:grid-cols-2">
            <h4 className="font-semibold md:col-span-2">미리 고르는 질문(열기·짚기 같은 질문)</h4>
            <label className="space-y-1 text-sm"><span className="block">질문(한국어)</span><input className={input} disabled={disabled} value={g.question?.promptKo ?? ''} onChange={(e) => set({ question: { pictures: [], answer: -1, evidencePages: [], ...g.question, promptKo: e.target.value } })} /></label>
            <label className="space-y-1 text-sm"><span className="block">질문(영어, 선택)</span><input className={input} lang="en" disabled={disabled} value={g.question?.promptEn ?? ''} onChange={(e) => set({ question: { promptKo: '', pictures: [], answer: -1, evidencePages: [], ...g.question, promptEn: e.target.value || undefined } })} /></label>
            <PageList label="보기 그림 쪽(2~3)" value={g.question?.pictures} disabled={disabled} onChange={(p) => set({ question: { promptKo: '', answer: -1, evidencePages: [], ...g.question, pictures: p } })} />
            <label className="space-y-1 text-sm"><span className="block">답 그림</span>
              <select className={input} disabled={disabled} value={g.question?.answer ?? -1} onChange={(e) => set({ question: { promptKo: '', pictures: [], evidencePages: [], ...g.question, answer: Number(e.target.value) } })}>
                <option value={-1}>고르세요</option>{(g.question?.pictures ?? []).map((p) => <option key={p} value={p}>{p + 1}쪽</option>)}
              </select>
            </label>
            <PageList label="근거 쪽(답이 나오는 쪽)" value={g.question?.evidencePages} disabled={disabled} onChange={(p) => set({ question: { promptKo: '', pictures: [], answer: -1, ...g.question, evidencePages: p } })} />
          </div>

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
                <option value="">고르세요</option>{LINK_KINDS.map((k) => <option key={k} value={k}>{LINK_LABEL[k]}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm"><span className="block">준비물(같이 해 보기일 때)</span><input className={input} disabled={disabled} value={g.materialsKo ?? ''} onChange={(e) => set({ materialsKo: e.target.value || undefined })} /></label>
            <div className="text-sm" role="group" aria-label="위험 표시"><span className="block">위험 표시(하나라도 있으면 A·B 발행 불가)</span>
              <div className="flex flex-wrap gap-3">{SAFETY_HAZARDS.map((h) => <label key={h} className="flex min-h-11 items-center gap-1"><input type="checkbox" disabled={disabled} checked={(g.hazards ?? []).includes(h)} onChange={() => set({ hazards: toggle(g.hazards, h) })} />{HAZARD_LABEL[h]}</label>)}</div>
            </div>
            <div className="text-sm" role="group" aria-label="능력 표시"><span className="block">능력 표시</span>
              <div className="flex flex-wrap gap-3">{ABILITY_TAGS.map((t) => <label key={t} className="flex min-h-11 items-center gap-1"><input type="checkbox" disabled={disabled} checked={(g.abilities ?? []).includes(t)} onChange={() => set({ abilities: toggle(g.abilities, t) })} />{ABILITY_LABEL[t]}</label>)}</div>
            </div>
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
                  ? <p className="text-sm">아이의 답 자리: 「해 봤어요」(녹음·사진 없음)</p>
                  : <PageList label="아이의 답 자리 — 고를 그림 쪽(2~3)" value={m.answer?.kind === 'pick' ? m.answer.pictures : []} disabled={disabled} onChange={(p) => setMoment(k, { answer: { kind: 'pick', pictures: p } })} />}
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
      </div>
    </fieldset>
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

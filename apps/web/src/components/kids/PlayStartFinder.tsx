// apps/web/src/components/kids/PlayStartFinder.tsx
'use client'
// 처음 여는 아이의 시작 정하기(M7 17 · 개발에 넣음).
// 차례: 아이 화면의 「어른 부르기」 → 보호자 확인(KidsParentGate) → 보호자 고르기(한국어 · 처음부터 / 조금 아는 아이)
//   → (조금 아는 아이) 아이 시작 섬 찾기(영어 · 듣고 고르기 → 읽고 고르기, 섬 1→4) → 같은 끝 화면.
// 아이 화면에는 점수·맞음·틀림·통과가 없다. 고른 뒤 바로 다음 문항으로 간다. 멈춤(두 번 놓침)은 서버가 정한다.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Ear, Heart, Home, Play, UserRound } from 'lucide-react'
import { usePlayNav } from '@/lib/play-port/nav'
import { PLAY_APP_PATH } from '@/lib/brand'
import type { PublicStartFinderItem } from '@/app/kids/_data/start-finder'
import type { QuizAnswer } from '@/app/kids/_data/curriculum'
import { KidsFigure } from './KidsFigure'
import { KidsParentGate } from './KidsJourney'
import { useKidsAudio } from './useKidsAudio'
import { AudioRecovery } from './AudioRecovery'
import { StartFinderWalk } from './papercut/motion/place/StartFinderWalk'
import './play-start-finder.css'

export type PlayStartFinderProps = {
  items: PublicStartFinderItem[]
  bundleIslands: number
  onStep: (responses: QuizAnswer[]) => Promise<{ stop: boolean }>
  onSubmit: (mode: 'fresh' | 'finder', responses: QuizAnswer[], requestId: string) => Promise<{ saved: true }>
}

/** 보호자 고르기 — 보호자 화면(한국어 허용). 꾸러미에 섬이 하나뿐이면 찾기 결과가 섬 1이 된다는 것을 미리 알린다. */
export function PlayStartGuardianChoice({ bundleIslands, busy, failed, onFresh, onFinder }: { bundleIslands: number; busy: boolean; failed: boolean; onFresh: () => void; onFinder: () => void }) {
  return <section className="play-start-guardian" aria-labelledby="play-start-guardian-title">
    <h2 id="play-start-guardian-title" className="break-keep">어디서 시작할까요?</h2>
    <p className="break-keep">처음 한 번만 고릅니다. 나중에 보호자 화면에서 시작 섬을 더 낮출 수 있어요.</p>
    <div className="play-start-guardian-choices">
      <button type="button" disabled={busy || !!end} onClick={onFresh}><strong>처음부터</strong><span className="break-keep">섬 1 첫 묶음부터 시작해요.</span></button>
      <button type="button" disabled={busy || !!end} onClick={onFinder}><strong>조금 아는 아이</strong><span className="break-keep">3분 안의 짧은 소리 찾기로 섬 1~4 가운데 시작 섬을 정해요. 아이 화면에는 점수가 나오지 않아요.</span></button>
    </div>
    {bundleIslands < 2 && <p className="break-keep">지금 꾸러미에는 섬 1만 있어 찾기 결과와 관계없이 섬 1에서 시작해요.</p>}
    <p className="break-keep">건너뛴 섬의 낱말은 「다시 만나기」에 조금씩 나와요. 배운 낱말로 세지 않아요.</p>
    {failed && <p role="alert" className="break-keep">저장하지 못했어요. 같은 단추로 다시 시도해 주세요.</p>}
  </section>
}

/** 아이 시작 섬 찾기 — 아이 화면(보이는 한국어 없음). 응답마다 서버에 멈출 때인지만 묻는다.
 *  D2 자리 찾기 장면(StartFinderWalk · 보드 §96 나)으로 감싼다: 답하면 끄덕이고, 섬의 물음을 마치면 다리를 건너고,
 *  멈추면 그 섬의 무리가 맞이한 뒤 onFinish. 걷는 길이 곧 차례라 몇 문제인지 세는 점은 두지 않는다. */
export function StartFinderPlay({ items, play, onStep, onFinish }: { items: PublicStartFinderItem[]; play: (src: string) => void; onStep: PlayStartFinderProps['onStep']; onFinish: (responses: QuizAnswer[]) => void }) {
  const [answers, setAnswers] = useState<QuizAnswer[]>([]), [selected, setSelected] = useState<string | null>(null), [begun, setBegun] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(false), [end, setEnd] = useState<QuizAnswer[] | null>(null)
  const sending = useRef(false)
  const item = items[answers.length]
  useEffect(() => { if (!items.length) onFinish([]) }, [items.length, onFinish])
  function prompt(next: PublicStartFinderItem | undefined) { if (next?.kind === 'listen' && next.promptAudio) play(next.promptAudio) }
  async function next() {
    if (sending.current || !selected || !item) return
    const result = [...answers, { questionId: item.id, choiceWord: selected }]
    sending.current = true; setBusy(true); setError(false)
    try {
      const { stop } = await onStep(result)
      if (stop) { setEnd(result); return }
      setAnswers(result); setSelected(null)
    } catch { setError(true) } finally { sending.current = false; setBusy(false) }
  }
  // 다음 섬에 닿은 뒤에야 그 물음의 소리를 튼다(onArrive). 멈추면 무리가 맞이하고 onSettled 에서 끝낸다.
  const walk = (node: ReactNode) => <StartFinderWalk at={answers.length} asking={begun} done={!!end} onArrive={at => prompt(items[at])} onSettled={() => onFinish(end ?? answers)}>{node}</StartFinderWalk>
  if (!item) return null
  if (!begun) return <>{walk(null)}<button type="button" className="kids-button kids-start" aria-label="Start" style={{ position: 'relative', zIndex: 4 }} onClick={() => { setBegun(true); prompt(item) }}><Play size={65} fill="currentColor" /></button></>
  return walk(<div className="play-start-finder" data-kind={item.kind}>
    {item.kind === 'listen'
      ? <button type="button" className="kids-button" aria-label="Listen again" onClick={() => play(item.promptAudio)}><Ear size={55} /></button>
      : <p className="play-start-word" lang="en">{item.text}</p>}
    <div className="kids-choices">{item.choices.map(word => <button type="button" className="kids-answer" key={word.word} aria-label={word.ko} aria-pressed={selected === word.word} disabled={busy || !!end} onClick={() => setSelected(word.word)}><KidsFigure word={word} quiz size={145} /></button>)}</div>
    {selected && <button type="button" className="kids-button kids-next" aria-label="Next" disabled={busy || !!end} onClick={() => void next()}><ArrowRight size={44} /></button>}
    {error && <span className="kids-sr" role="alert">저장하지 못했어요. 다음 단추를 다시 눌러 주세요.</span>}
  </div>)
}

/** 끝 화면 — 점수·통과 없이 같은 인사 하나. */
export function StartFinderFinish({ onHome }: { onHome: () => void }) {
  return <div className="play-start-finish">
    <Heart size={100} aria-hidden="true" />
    <p className="play-start-finish-line" lang="en">Let&apos;s go!</p>
    <button type="button" className="kids-button kids-start" aria-label="Go home" onClick={onHome}><Home size={56} /></button>
  </div>
}

type Phase = 'ask' | 'gate' | 'guardian' | 'finder' | 'saving' | 'done'

export function PlayStartFinderRoute({ items, bundleIslands, onStep, onSubmit }: PlayStartFinderProps) {
  const router = usePlayNav(), { play, stop, failed: audioFailed, retry } = useKidsAudio()
  const [phase, setPhase] = useState<Phase>('ask'), [failed, setFailed] = useState(false), [pending, setPending] = useState<{ mode: 'fresh' | 'finder'; responses: QuizAnswer[] } | null>(null)
  const request = useRef<string | null>(null), saving = useRef(false)
  async function save(mode: 'fresh' | 'finder', responses: QuizAnswer[]) {
    if (saving.current) return
    saving.current = true; setFailed(false); setPending({ mode, responses }); setPhase('saving')
    request.current ??= crypto.randomUUID()
    try { await onSubmit(mode, responses, request.current); stop(); setPhase('done') }
    catch { setFailed(true); setPhase(mode === 'fresh' ? 'guardian' : 'saving') }
    finally { saving.current = false }
  }
  const home = () => { stop(); router.push(PLAY_APP_PATH); router.refresh() }
  return <main className="play-start-route kids-world">
    {phase === 'ask' && <button type="button" className="kids-button kids-start" aria-label="Ask a grown-up" onClick={() => setPhase('gate')}><UserRound size={64} /></button>}
    {phase === 'gate' && <KidsParentGate onClose={() => setPhase('ask')} onPass={() => setPhase('guardian')} />}
    {phase === 'guardian' && <PlayStartGuardianChoice bundleIslands={bundleIslands} busy={saving.current} failed={failed} onFresh={() => void save('fresh', [])} onFinder={() => setPhase('finder')} />}
    {phase === 'finder' && <StartFinderPlay items={items} play={src => void play(src)} onStep={onStep} onFinish={responses => void save('finder', responses)} />}
    {phase === 'saving' && (failed && pending
      ? <button type="button" className="kids-button kids-next" aria-label="Try again" onClick={() => void save(pending.mode, pending.responses)}><ArrowRight size={44} /><span className="kids-sr" role="alert">저장하지 못했어요. 다시 보내요.</span></button>
      : <span className="kids-sr" role="status">Saving</span>)}
    {phase === 'done' && <StartFinderFinish onHome={home} />}
    {audioFailed && <AudioRecovery onRetry={retry} />}
  </main>
}

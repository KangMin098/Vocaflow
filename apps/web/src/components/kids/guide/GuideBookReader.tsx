// apps/web/src/components/kids/guide/GuideBookReader.tsx
'use client'
// 책 재생(B1~B4) — 네 방식(듣기·같이 읽기·따라 읽기·혼자 읽기), 문장 불빛, 문장·낱말 눌러 다시 듣기, 느리게, 따라 읽기 멈춤.
// 정본: PLAY_TTS_DESIGN §12·§15·§16. 낭독이 없는 쪽은 소리를 내지 않는다 — 기기 내장 음성으로 대신 읽지 않는다.
// 지금 꺼 두는 것(학습자 보완 「지금 꺼 두는 것」): 낱말 불빛·덩이 끊기·인물 목소리는 값이 올 때까지 단추를 그리지 않는다.
// 그 자리는 문장 불빛과 「낱말마다 짚어 읽기」(낱말 클립 차례 재생 — 그 쪽 낱말 클립이 하나라도 있을 때만 단추)가 맡는다.
// 두 벌(이야기·또렷한 낭독, narration_v2)이 있으면 처음 듣기 = story, 눌러 다시 듣기·따라 읽기 = clear. 없으면 한 벌(쪽 소리)로 두 자리를 채우고 data-single-voice 로 표시.
import { useEffect, useMemo, useRef, useState } from 'react'
import { koreanChildText } from '@/lib/play-content/scope'
import { ArrowLeftRight, BookOpen, ChevronLeft, ChevronRight, Ear, Image, Mic, Play, Pointer, Repeat, Snail, Square, Users } from 'lucide-react'
import { wordClipSrc } from '@/lib/play-content/voice'
import { GUIDE_FLOW } from '@/lib/play-content/guide-flow'
import { activeSentence, defaultReadMode, echoPauseMs, sentenceWords, splitSentences, type SentenceTiming } from '@/lib/play-content/sentences'
import { useVoiceRecorder } from '../useVoiceRecorder'
import { useCompareVoices } from '../activities/RepeatActivity'
import { SpeakCheck } from '../activities/SpeakCheck'
import type { BookReadMode, GuideReaderProps } from './guide-types'
import './guide-reader.css'
import { readingParts } from '@/lib/play-content/story-meet'
import { wordsOf } from '@/lib/play-content/guide-dictation'

const MODES: { mode: BookReadMode; label: string; icon: (size: number) => React.ReactNode; needsAudio: boolean }[] = [
  { mode: 'listen', label: '듣기', icon: size => <Ear size={size} aria-hidden />, needsAudio: true },
  { mode: 'together', label: '같이 읽기', icon: size => <Users size={size} aria-hidden />, needsAudio: false },
  { mode: 'echo', label: '따라 읽기', icon: size => <Mic size={size} aria-hidden />, needsAudio: true },
  { mode: 'alone', label: '혼자 읽기', icon: size => <BookOpen size={size} aria-hidden />, needsAudio: false },
  { mode: 'walk', label: '그림 산책', icon: size => <Image size={size} aria-hidden />, needsAudio: false },
]

/** 추가 props: 지금 재생 중인 소리(불빛·이어 듣기용), 문장 시각(계약 판 2 자리), 도움 기록. */
export type GuideBookReaderProps = GuideReaderProps & {
  playingAudio?: string | null
  /** 쪽 번호(0부터) → 문장 시각. 계약 판 2 전에는 없다 — 쪽 소리가 도는 동안 쪽 글 전체에 불이 켜진다. */
  sentenceTimings?: Record<number, SentenceTiming[]>
  position?: () => number
  onHelp?: (page: number, word: string) => void
}

/** 소리 길이(초) — 메타데이터만 읽는다. 못 읽으면 null(낱말 수로 어림). */
function useClipSeconds(src: string | null): number | null {
  const [seconds, setSeconds] = useState<number | null>(null)
  useEffect(() => {
    setSeconds(null)
    if (!src || typeof Audio === 'undefined') return
    let live = true
    try {
      const probe = new Audio()
      probe.preload = 'metadata'
      probe.onloadedmetadata = () => { if (live && Number.isFinite(probe.duration)) setSeconds(probe.duration) }
      probe.src = src
    } catch { /* 길이를 모르면 어림 */ }
    return () => { live = false }
  }, [src])
  return seconds
}

export function GuideBookReader({ book, island, play, stop, startPage = 0, onPage, onMode, onFinish, playingAudio, sentenceTimings, position, onHelp }: GuideBookReaderProps) {
  const anyAudio = book.pages.some(page => page.audio || page.voice?.length)
  // 두 벌 낭독: clear 가 빠진 문장이 있으면 섬 1~2 에서 듣기를 열지 않고(계약 §12), 따라 읽기는 clear 만 쓰므로 어느 섬이든 닫는다
  const clearShort = !!book.twoVoice && !!book.clearMissing
  const audioMode = (mode: BookReadMode) => {
    if (MODES.find(m => m.mode === mode)?.needsAudio && (book.narrationMissing || !anyAudio)) return false
    // 함께 읽기도 문장 짚기 소리가 clear 라 섬 1~2 에서는 듣기와 같이 닫는다(독립 검토)
    if (clearShort && (mode === 'echo' || ((mode === 'listen' || mode === 'together') && island <= 2))) return false
    return true
  }
  const preferred = defaultReadMode(island)
  const [mode, setMode] = useState<BookReadMode>(audioMode(preferred) ? preferred : (['together', 'alone', 'walk'] as BookReadMode[]).find(audioMode) ?? 'alone')
  const [page, setPage] = useState(Math.min(Math.max(0, startPage), book.pages.length - 1))
  // 나눠 읽기(STEM L6): 섬의 한 번 길이를 넘는 책은 부분마다 쉬어 가는 자리
  const parts = useMemo(() => readingParts(book.pages.map(p => wordsOf(p.text).length), island), [book.pages, island])
  const [resting, setResting] = useState<number | null>(null)
  const rested = useRef(new Set<number>())
  const [slow, setSlow] = useState(false)
  const [hideText, setHideText] = useState(false)
  const [echo, setEcho] = useState<'idle' | 'listen' | 'speak' | 'done'>('idle')
  const [lit, setLit] = useState<number | null>(null)
  // 두 벌: 낱말을 짚어 한 문장 clear 를 다시 들을 때 그 문장에 불
  const [tapped, setTapped] = useState<number | null>(null)
  const current = book.pages[page]
  const voice = current?.voice?.length ? current.voice : null
  const audio = current?.audio ?? null
  /** 이 쪽에 소리가 있나(옛 쪽 소리 한 벌 또는 두 벌 문장) */
  const hasSound = !!audio || !!voice?.some(v => v.story || v.clear)
  const clearSeconds = voice ? voice.reduce((n, v) => n + (v.clear?.seconds ?? 0), 0) + 0.35 * Math.max(0, voice.length - 1) : null
  const sentences = useMemo(() => splitSentences(current?.text ?? ''), [current?.text])
  const pageSeconds = useClipSeconds(audio)
  const clipSeconds = voice ? clearSeconds : pageSeconds
  const recorder = useVoiceRecorder()
  const compare = useCompareVoices(src => play(src), playingAudio)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rate = slow ? GUIDE_FLOW.slowRate : undefined
  // 두 벌 문장 차례 재생: first = 처음 듣기(story, 없으면 clear) · clear = 또렷한 낭독만(없는 문장은 건너뜀, story 로 대신하지 않음)
  const [queue, setQueue] = useState<{ set: 'first' | 'clear'; at: number } | null>(null)
  const queueHeard = useRef(false)
  const queueSrc = (set: 'first' | 'clear', i: number) => { const v = voice?.[i]; return v ? (set === 'first' ? v.story?.url ?? v.clear?.url : v.clear?.url) ?? null : null }
  const queueNext = (set: 'first' | 'clear', from: number) => { const i = (voice ?? []).findIndex((_, j) => j > from && !!queueSrc(set, j)); setQueue(i < 0 ? null : { set, at: i }) }
  useEffect(() => {
    if (!queue) return
    queueHeard.current = false
    const src = queueSrc(queue.set, queue.at)
    if (src) play(src, rate ? { rate } : undefined)
    // 재생 실패·해시 어긋남(소리 없음)에도 멈추지 않게 클립 길이 + 여유 뒤 다음 문장
    const v = voice?.[queue.at], seconds = (queue.set === 'first' ? v?.story?.seconds ?? v?.clear?.seconds : v?.clear?.seconds) ?? 3
    const at = queue
    const t = setTimeout(() => queueNext(at.set, at.at), (seconds / (rate ?? 1) + 1.5) * 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue])
  useEffect(() => {
    if (!queue) return
    if (playingAudio === queueSrc(queue.set, queue.at)) queueHeard.current = true
    else if (queueHeard.current) queueNext(queue.set, queue.at)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingAudio])
  useEffect(() => { setQueue(null); setTapped(null) }, [page, mode])
  const playPage = () => { if (voice) { stop(); queueNext('first', -1) } else if (audio) play(audio, rate ? { rate } : undefined) }
  const playClear = () => { if (voice) { stop(); queueNext('clear', -1) } else if (audio) play(audio, rate ? { rate } : undefined) }
  // 낱말마다 짚어 읽기: 쪽 낱말을 차례로 낱말 클립으로 들려주고 그 낱말에 불을 켠다. 클립 없는 낱말은 건너뛴다.
  const pageWords = useMemo(() => sentences.flatMap(sentence => sentenceWords(sentence)), [sentences])
  const wordClips = useMemo(() => pageWords.map(word => wordClipSrc(`word/${word.toLowerCase().replace(/[^a-z']/g, '')}`)), [pageWords])
  const canWalkWords = wordClips.some(Boolean)
  const [wordAt, setWordAt] = useState<number | null>(null)
  const wordHeard = useRef(false)
  const nextWord = (from: number) => { const i = wordClips.findIndex((src, j) => j > from && !!src); setWordAt(i < 0 ? null : i) }
  useEffect(() => {
    if (wordAt === null) return
    wordHeard.current = false
    const src = wordClips[wordAt]
    if (src) play(src)
    // 클립이 실패하거나 같은 낱말이 이어져 소리 상태가 바뀌지 않아도 멈추지 않게, 일정 시간 뒤 다음 낱말로 넘어간다.
    const at = wordAt
    const timer = setTimeout(() => nextWord(at), 4000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordAt])
  useEffect(() => {
    if (wordAt === null) return
    if (playingAudio === wordClips[wordAt]) wordHeard.current = true
    else if (wordHeard.current) nextWord(wordAt)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingAudio])
  useEffect(() => { setWordAt(null) }, [page, mode])

  useEffect(() => { onMode?.(mode) }, [mode, onMode])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  // 쪽에 들어오면: 듣기·같이 읽기는 이야기 소리를 한 번 들려준다(혼자 읽기는 소리 없음, 따라 읽기는 단추로).
  useEffect(() => {
    onPage?.(page)
    setEcho('idle')
    if (mode === 'listen' || mode === 'together') { if (voice) queueNext('first', -1); else if (audio) play(audio, rate ? { rate } : undefined) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, mode])
  // 문장 불빛: 쪽 소리가 도는 동안. 시각이 없으면 쪽 전체(-1).
  useEffect(() => {
    // 두 벌: 지금 도는 문장에 불(화면 문장 수와 꾸러미 문장 수가 같을 때만 문장 단위, 아니면 쪽 전체)
    if (voice) { setLit(queue ? (voice.length === sentences.length ? queue.at : -1) : tapped !== null && playingAudio ? tapped : null); return }
    if (!audio || playingAudio !== audio) { setLit(null); return }
    const timings = sentenceTimings?.[page]
    if (!timings || !position) { setLit(-1); return }
    let frame = 0
    const tick = () => { setLit(activeSentence(timings, position())); frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [audio, playingAudio, page, sentenceTimings, position, queue, voice, sentences.length, tapped])

  function go(next: number) {
    stop()
    setQueue(null)
    setWordAt(null) // 쉬어 가기·끝으로 빠질 때도 낱말 짚기 타이머를 멈춘다(독립 검토)
    if (timer.current) clearTimeout(timer.current)
    if (next >= book.pages.length) { onFinish(); return }
    // 나눠 읽기: 앞으로 넘겨 새 부분에 들어서면 쉬어 가는 자리를 한 번 보여 준다
    if (next > page && parts.includes(next) && !rested.current.has(next)) { rested.current.add(next); setResting(next); return }
    setPage(Math.max(0, next))
  }
  function choose(next: BookReadMode) { if (!audioMode(next)) return; stop(); setMode(next) }
  /** 문장·낱말 누르기 = 또렷한 낭독 자리(지금은 쪽 소리 한 벌). 혼자 읽기에서는 도움으로 기록. */
  function tapText(word: string, sentence: number) {
    if (mode === 'alone') onHelp?.(page, word)
    // 눌러 다시 듣기 = 또렷한 낭독(clear)만. 문장이 맞물리면 그 문장, 아니면 쪽 전체 clear. clear 가 없으면 소리 없음.
    if (voice) { stop(); setQueue(null); const v = voice.length === sentences.length ? voice[sentence] : null; if (v) { if (v.clear) { setTapped(sentence); play(v.clear.url, rate ? { rate } : undefined) } } else playClear(); return }
    playPage()
  }
  function startEcho() {
    if (!hasSound) return
    if (timer.current) clearTimeout(timer.current)
    setEcho('listen')
    playClear()
    const listenMs = (clipSeconds ?? sentenceWords(current.text).length * 0.45) * 1000 / (rate ?? 1)
    timer.current = setTimeout(() => {
      setEcho('speak')
      timer.current = setTimeout(() => setEcho('done'), echoPauseMs(clipSeconds, sentenceWords(current.text).length, GUIDE_FLOW.echoPauseRatio))
    }, listenMs)
  }

  if (!current) return null
  // 인식기 확인은 쪽 마지막 낱말 하나로(채점 아님 — 들으면 표시만)
  const checkWord = sentenceWords(sentences.at(-1) ?? '').map(w => w.replace(/[^A-Za-z']/g, '')).filter(Boolean).at(-1) ?? ''
  const recording = recorder.status === 'recording'
  if (resting !== null) {
    const part = parts.indexOf(resting) + 1
    return <section className="guide-reader guide-reader-rest" aria-label="쉬어 가기" data-part={part}>
      <p className={koreanChildText(island) ? 'break-keep' : 'kids-sr'} role="status">{parts.length}부분 중 {part - 1}부분을 읽었어. 여기서 쉬었다 가도 돼.</p>
      {!koreanChildText(island) && <p className="guide-reader-parts" aria-hidden>{Array.from({ length: parts.length }, (_, i) => <span key={i} data-done={i < part - 1 || undefined} />)}</p>}
      <button type="button" className="guide-next" aria-label="이어 읽기" onClick={() => { setPage(resting); setResting(null) }}>{koreanChildText(island) ? '이어 읽기' : <ChevronRight size={36} aria-hidden />}</button>
    </section>
  }
  return <section className="guide-reader" data-parts={parts.length > 1 ? parts.length : undefined} data-mode={mode} data-single-voice={book.twoVoice ? undefined : 'true'} data-narration-missing={book.narrationMissing || undefined} aria-label={`${book.title} 읽기`}>
    <div className="guide-reader-modes" role="radiogroup" aria-label="읽는 방식">
      {MODES.map(item => {
        const ok = audioMode(item.mode)
        return <button key={item.mode} type="button" role="radio" aria-checked={mode === item.mode} disabled={!ok} data-unavailable={!ok || undefined} className="guide-reader-mode" onClick={() => choose(item.mode)} aria-label={ok ? item.label : `${item.label} — 아직 소리가 없어요`}>
          {item.icon(36)}{koreanChildText(island) && <span aria-hidden>{item.label}</span>}
        </button>
      })}
    </div>
    <figure className="guide-reader-page">
      <img src={current.image} alt={current.imageAlt} className="guide-reader-picture" />
      {mode === 'walk' && (koreanChildText(island) ? <p className="guide-reader-walk break-keep" role="note">그림에서 무엇이 보여? 손가락으로 짚으며 말해 봐.</p>
        : <p className="guide-reader-walk" role="note" aria-label="그림에서 무엇이 보여? 손가락으로 짚으며 말해 봐."><Pointer size={40} aria-hidden /></p>)}
      {!(mode === 'listen' && hideText) && mode !== 'walk' && <figcaption className="guide-reader-text" lang="en" data-lit={lit === -1 || undefined}>
        {sentences.map((sentence, s) => <span key={s} className="guide-reader-sentence" data-lit={lit === s || undefined}>
          {sentenceWords(sentence).map((word, w) => <button key={w} type="button" data-word-lit={wordAt !== null && sentences.slice(0, s).reduce((n, x) => n + sentenceWords(x).length, 0) + w === wordAt || undefined} className="guide-reader-word" onClick={() => tapText(word, s)} disabled={!hasSound && mode !== 'alone'} aria-label={hasSound ? `${word} 다시 듣기` : word}>{word}</button>)}{' '}
        </span>)}
      </figcaption>}
    </figure>
    <div className="guide-reader-tools">
      <button type="button" className="guide-reader-tool" onClick={() => go(page - 1)} disabled={page === 0} aria-label="앞 쪽"><ChevronLeft size={40} aria-hidden /></button>
      {hasSound && mode !== 'alone' && mode !== 'echo' && <button type="button" className="guide-reader-tool" onClick={playPage} aria-label="이 쪽 다시 듣기"><Repeat size={36} aria-hidden /></button>}
      {canWalkWords && mode !== 'walk' && <button type="button" className="guide-reader-tool" aria-pressed={wordAt !== null} onClick={() => { stop(); if (wordAt !== null) setWordAt(null); else nextWord(-1) }} aria-label="낱말마다 짚어 읽기"><Pointer size={36} aria-hidden /></button>}
      {hasSound && <button type="button" className="guide-reader-tool" aria-pressed={slow} onClick={() => setSlow(value => !value)} aria-label="느리게"><Snail size={36} aria-hidden /></button>}
      {mode === 'listen' && <button type="button" className="guide-reader-tool" aria-pressed={hideText} onClick={() => setHideText(value => !value)} aria-label="글 가리기">{hideText ? <BookOpen size={36} aria-hidden /> : <Square size={36} aria-hidden />}</button>}
      {mode === 'echo' && hasSound && <>
        <button type="button" className="guide-reader-tool" data-echo={echo} onClick={startEcho} disabled={echo === 'listen' || echo === 'speak'} aria-label="한 문장 듣고 따라 말하기"><Play size={36} aria-hidden /></button>
        <button type="button" className="guide-reader-tool" data-recording={recording || undefined} onClick={() => { stop(); if (recording) recorder.stopRecording(); else void recorder.start() }} aria-label={recording ? '녹음 끝내기' : '내 목소리 녹음'}>{recording ? <Square size={36} aria-hidden /> : <Mic size={36} aria-hidden />}</button>
        {recorder.recording && !recording && playingAudio !== undefined && <button type="button" className="guide-reader-tool" disabled={compare.step !== null} onClick={() => { stop(); compare.start(voice?.find(v => v.clear)?.clear?.url ?? audio!, recorder.recording!) }} aria-label="책 소리 다음에 내 목소리 이어 듣기"><ArrowLeftRight size={36} aria-hidden /></button>}
        {!recording && checkWord && <SpeakCheck word={checkWord} replay={playClear} />}
      </>}
      <button type="button" className="guide-reader-tool guide-reader-next" onClick={() => go(page + 1)} aria-label={page === book.pages.length - 1 ? '다 읽었어요' : '다음 쪽'}><ChevronRight size={40} aria-hidden /></button>
    </div>
    <p className="kids-sr" role="status">{echo === 'speak' ? '이제 따라 말해 봐요' : book.narrationMissing ? '이 책은 아직 소리가 없어요. 글을 보며 읽어요.' : ''}</p>
    <p className="guide-reader-count" aria-hidden>{page + 1} / {book.pages.length}</p>
  </section>
}

// scripts/play-world/compare-crane-view.jsx
// 로컬 검사 전용. 정답을 계산하는 쪽은 화면 밖에서만 쓴다.
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { CraneOrder } from '@/components/kids/papercut/motion/crane/CraneOrder'
import { Round } from '@/components/kids/papercut/motion/crane/round'
import { playLength } from '@/components/kids/papercut/motion/crane/recordings'
import { ListenActivity } from '@/components/kids/activities/ListenActivity'
import { PaperScreenContext } from '@/components/kids/papercut/screen-context'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { voiceSrc } from '@/lib/play-content/voice'

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const check = (v, why) => { if (!v) throw Error(why) }
const clip = word => '/kids/media/expansion/' + word + '.wav'

function Listen({ questions, finish }) {
  const { play, stop, playing, activeSrc, position } = useKidsAudio()
  const [i, setIndex] = useState(-1)
  function next() {
    stop()
    if (i + 1 === questions.length) return finish()
    setIndex(i + 1)
    void play(questions[i + 1].target.audio)
  }
  if (i < 0) return <button id="start" onClick={next}>Start</button>
  return <PaperScreenContext.Provider value="activity">
    <ListenActivity key={i} activity={questions[i]} play={play} playingAudio={playing ? activeSrc : null}
      audioPosition={position} onComplete={({ firstCorrect }) => { check(firstCorrect === !questions[i].miss, 'wrong first response'); next() }} />
  </PaperScreenContext.Provider>
}

// 클릭만 보내면 무대가 장기 미입력으로 멎는다. 선택할 때만 실제 터치 순서대로 보낸다.
function tap(button) {
  for (const type of ['pointerdown', 'pointerup']) {
    button.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', isPrimary: true }))
  }
  button.click()
}

function draws(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// 두 화면에 같은 첫 질문과 첫 오답을 준다. 항구가 재시도 때 섞은 자리는 별도로 찾는다.
function plan(seed, bank, crane, mixed, balanced) {
  const random = draws(seed)
  const questions = [], steps = [], cues = []
  while (steps.length < 180) {
    const round = new Round(random)
    while (!round.done) {
      const choices = round.choices.map(({ word }) => ({ ...bank.get(word), audio: clip(word) }))
      check(choices.every(w => w.ko), 'missing course word')
      const slot = choices.findIndex(c => c.word === round.ask.goal)
      // 네 문항마다 순서를 뒤집어 두 배를 통틀어 각 자리에서 한 번씩만 틀린다.
      const reverse = balanced && Math.floor(questions.length / 4) % 2 === 1
      const miss = mixed && questions.length % 2 === (reverse ? 0 : 1)
      const q = { escort: round.escort, id: String(questions.length), kind: 'listen', target: choices[slot], choices, slot, miss }
      questions.push(q)
      for (const wrong of miss ? [true, false] : [false]) {
        const picked = choices[wrong ? 1 - slot : slot].word
        const pos = round.choices.findIndex(c => c.word === picked)
        const prompt = cues.length
        cues.push({ role: 'prompt', word: q.target.word })
        round.heardEnd()
        const answer = round.choose(pos)
        check(answer && !answer.result.hinted && (answer.bay === null) === wrong, 'invalid plan')
        const step = { q, picked, slot: crane ? pos : wrong ? 1 - slot : slot, prompt, wrong, first: wrong || !miss }
        steps.push(step)
        if (wrong) {
          check(!round.done, 'unresolved retry')
          if (crane) cues.push({ role: 'contrast', word: picked })
          continue
        }
        check(answer.confirm && !(round.done && round.cargo.length === 1), 'unexpected confirmation')
        cues.push({ role: 'confirmation', word: picked })
        if (round.readyToSail) {
          if (crane) {
            for (const word of round.cargo) {
              if (q.escort && word === picked) continue
              cues.push({ role: 'review', word })
            }
            step.departure = cues.length - 1
          }
          step.done = round.done
          round.nextCart()
        }
      }
    }
  }
  return { questions, steps, cues }
}

// 두 화면 모두 녹음 마지막 소리+180ms까지 실제 재생 위치가 도달해야 한 번으로 센다.
async function observe(words) {
  const context = new AudioContext()
  const events = []
  const samples = new Map()
  for (const word of words) {
    const bytes = await (await fetch(voiceSrc(clip(word)))).arrayBuffer()
    const buffer = await context.decodeAudioData(bytes.slice(0))
    samples.set(word, { bytes: new Uint8Array(bytes), length: playLength(buffer) })
  }
  await context.close()
  const names = new WeakMap()
  const decode = AudioContext.prototype.decodeAudioData
  AudioContext.prototype.decodeAudioData = async function (data) {
    const bytes = new Uint8Array(data)
    const word = words.find(w => {
      const raw = samples.get(w).bytes
      return bytes.length === raw.length && bytes.every((v, i) => raw[i] === v)
    })
    const buf = await decode.call(this, data)
    if (word) names.set(buf, word)
    return buf
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    const word = names.get(this.buffer)
    const at = this.context.currentTime
    start.apply(this, args)
    if (word) {
      const event = { word, ended: false, startedAt: performance.now(), endedAt: 0 }
      events.push(event)
      this.addEventListener('ended', () => {
        check(this.context.currentTime - at >= args[2] - .01, 'short recording')
        event.endedAt = performance.now()
        event.ended = true
      })
    }
  }
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    const word = words.find(w => this.src.endsWith(voiceSrc(clip(w))))
    if (word) {
      const audio = this
      events.push({ word, get ended() { return audio.currentTime >= samples.get(word).length } })
    }
    return play.call(this)
  }
  return events
}

window.compareCrane = async (mode, seed, choicesByWord, drag, mixed, balanced) => {
  const crane = mode === 'crane'
  const { questions, steps, cues } = plan(seed, new Map(choicesByWord), crane, mixed, balanced)
  const events = await observe([...new Set(questions.map(q => q.target.word))])
  const attempts = []
  const find = s => document.querySelector(s)
  const random = draws(seed)
  const start = crane ? 'button[aria-label="Play"]' : '#start'
  createRoot(find('#app')).render(crane
    ? <CraneOrder random={random} onAttempt={attempt => attempts.push(attempt)} />
    : <Listen questions={questions} finish={() => { throw Error('out of questions') }} />)
  const ready = performance.now()
  while (!find(start)) {
    check(performance.now() - ready < 20000, 'start')
    await sleep(15)
  }
  const t = performance.now()
  const words = []
  let heard = 0, next = 0, pickAfter = 0, rounds = 0, last = t, lastChoice = t
  const totals = [], picks = [], games = [], timings = []
  let gameStart = t, gameFirst = 0
  tap(find(start))
  while (performance.now() < t + 300000) {
    const now = performance.now()
    if (now >= last + 60000) { totals.push([heard, words.length]); last += 60000 }
    check(!document.querySelector('[role="alert"]') && !document.body.innerText.includes('Retry'), 'media failed')
    while (events[heard]?.ended) heard++
    const step = steps[words.length]
    if (crane && find('[aria-label="Play again"]')) {
      const end = words.length
      check(steps[end - 1].done && heard === step.prompt && attempts.length === end, 'incomplete cart')
      let lifts = 0, sailing = 0
      for (let i = gameFirst; i < end; i++) {
        const { prompt, departure, q, wrong, first } = steps[i]
        const { input, scheduled, down, up } = picks[i]
        const wait = events[prompt + 1].startedAt - up
        check(scheduled <= down && down <= up && wait >= 0, 'invalid input timing')
        timings.push({ input, escort: q.escort, wrong, first, dispatch: Math.round(down - scheduled),
          holding: Math.round(up - down), wait: Math.round(wait) })
        lifts += wait
        if (departure !== undefined) sailing += (events[departure + 1]?.startedAt ?? now) - events[departure].endedAt
      }
      const review = events.slice(0, heard).reduce((ms, event, i) =>
        event.startedAt >= gameStart && cues[i].role === 'review' ? ms + event.endedAt - event.startedAt : ms, 0)
      games.push({ ms: Math.round(now - gameStart), lifts: Math.round(lifts), sailing: Math.round(sailing),
        review: Math.round(review) })
      gameFirst = end
      gameStart = now
      rounds++
      tap(find('[aria-label="Play again"]'))
      await sleep(20)
      continue
    }
    if (!crane && next && heard >= next) {
      check(events[next - 1].word === words.at(-1), 'wrong confirmation')
      tap(find('.kids-next'))
      next = 0
    }
    const buttons = document.querySelectorAll(crane ? 'button[aria-label$=" cargo"]' : '.pc-standee')
    const { q, slot, prompt, wrong, picked, first } = step
    if (buttons.length === 2 && heard > prompt && !next) {
      if (!pickAfter) pickAfter = now + 1000
      if (now >= pickAfter) {
        const button = buttons[slot]
        check(events[prompt].word === q.target.word && !button.disabled, 'different question')
        if (crane) {
          check(button.dataset.escort === String(q.escort), 'boat mismatch')
          check(button.ariaLabel === picked + ' cargo' && button.dataset.hint === 'false', 'slot mismatch')
        } else if (!first) {
          check(button.dataset.choiceState === 'hint' && buttons[1 - slot].disabled, 'missing retry cue')
        }
        // 한 판마다 시작 손짓을 바꿔 같은 주문·정오답 자리를 두 조작 모두로 잰다.
        if (crane) {
          const tow = mixed ? (words.length + (balanced ? rounds : 0)) % 2 === 1 : drag
          const pick = { input: tow ? 'drag' : 'tap', scheduled: performance.now() }
          button.addEventListener('pointerdown', () => { pick.down = performance.now() }, { once: true })
          button.addEventListener('pointerup', () => { pick.up = performance.now() }, { once: true })
          if (tow) {
            const rect = button.getBoundingClientRect()
            await window.towToBoat(rect.x + rect.width / 2, rect.y + rect.height / 2)
            check(!button.isConnected, 'incomplete drag')
          } else tap(button)
          check(pick.down && pick.up, 'missing pointer event')
          if (pick.up >= t + 300000) break
          picks.push(pick)
        } else tap(button)
        lastChoice = performance.now()
        words.push(q.target.word)
        if (crane) {
          const actual = attempts.at(-1)
          check(attempts.length === words.length && actual.picked === picked && actual.ask.goal === q.target.word &&
            actual.heardFull && actual.firstTry === first && !actual.hinted, 'attempt mismatch')
        } else if (!wrong) next = prompt + 2
        pickAfter = 0
      }
    }
    check(now - lastChoice < 20000, [mode, 'stalled', words.length, heard, events.length, buttons.length].join(' '))
    await sleep(12)
  }
  totals.push([heard, words.length])
  check(totals.every((v, i) => v[1] > (totals[i - 1]?.[1] || 0)), 'stalled')
  const byRole = { prompt: 0, confirmation: 0, review: 0, contrast: 0 }
  for (let i = 0; i < heard; i++) {
    check(events[i].word === cues[i].word, 'unexpected word at ' + i)
    byRole[cues[i].role]++
  }
  const taken = steps.slice(0, words.length)
  const firstChoices = taken.filter(s => s.first).length
  const independentHits = taken.filter(s => s.first && !s.wrong).length
  const retries = taken.length - firstChoices
  return { mode, input: crane && mixed ? 'mixed' : crane && drag ? 'drag' : 'tap', ms: Math.round(performance.now() - t),
    heard, words, rounds, totals, byRole, games, firstChoices, independentHits, retries,
    balanced, ...(crane && {
      timings,
      escortChoices: taken.filter(s => s.first && s.q.escort).length,
      escortHits: taken.filter(s => s.first && s.q.escort && !s.wrong).length,
    }) }
}

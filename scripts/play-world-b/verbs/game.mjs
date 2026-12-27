// scripts/play-world-b/verbs/game.mjs
import { draw } from './motion.mjs'
import { bird, stock } from './bird.mjs'
const one = (s) => document.querySelector(s)
const options = [...document.querySelectorAll('.bay')]
const readout = one('output'),
  replay = one('#again'),
  hint = one('#help'),
  next = one('#next')
const reduce = matchMedia('(prefers-reduced-motion:reduce)')
one('main').insertAdjacentHTML('afterbegin', stock)
let round,
  phase,
  frame,
  attempts = 0,
  replays = 0,
  assisted = false,
  rounds = 0,
  drag = null
function lock(state) {
  phase = state
  options.forEach((b) => b.setAttribute('aria-disabled', String(state !== 'choose')))
  replay.disabled = state !== 'choose'
  hint.disabled = state !== 'choose' || attempts < 2 || assisted
  next.hidden = !['right', 'wrong'].includes(state)
}
function paint(t, index) {
  options.forEach((b, i) => {
    if (index === undefined || i === index) b.firstElementChild.innerHTML = bird(round.choices[i], t)
  })
}
function animate(index, end) {
  lock('moving')
  const start = performance.now()
  const tick = (now) => {
    const t = reduce.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 1000))
    paint(t, index)
    if (t < 1) frame = requestAnimationFrame(tick)
    else end()
  }
  tick(start)
}
function play(newWord) {
  if (newWord) {
    attempts = replays = 0
    assisted = false
    rounds++
  }
  round = draw(Math.random, newWord ? undefined : round.goal)
  options.forEach((b) => b.classList.remove('picked', 'guide'))
  one('h1').textContent = round.goal
  readout.textContent = '움직임을 살펴봐요'
  animate(undefined, () => {
    lock('choose')
    readout.textContent = '낱말에 맞는 새를 골라요'
    if (assisted) options[round.choices.indexOf(round.goal)].classList.add('guide')
    options[0].focus({ preventScroll: true })
  })
}
function pick(i) {
  if (phase !== 'choose' || drag) return
  const word = round.choices[i]
  const right = round.goal === word
  attempts++
  options[i].classList.add('picked')
  readout.textContent = word
  document.dispatchEvent(
    new CustomEvent('practice', {
      detail: {
        round: rounds,
        attempt: attempts,
        first: attempts === 1,
        independent: attempts === 1 && !assisted && !replays,
        replays,
        assisted,
        right,
        heardFull: false,
      },
    })
  )
  animate(i, () => {
    lock(right ? 'right' : 'wrong')
    readout.textContent = right ? word + ' · 맞았어요' : word + ' · 다시 살펴봐요'
    next.textContent = right
      ? rounds >= 4
        ? '마치기'
        : '다음 낱말'
      : attempts >= 3
        ? '마치기'
        : '다시 해 보기'
    next.focus({ preventScroll: true })
  })
}
function exit() {
  cancelAnimationFrame(frame)
  lock('closed')
  drag = null
  one('main').hidden = true
  one('aside').hidden = false
  one('#start').focus()
}
options.forEach((b, i) => {
  b.onclick = (e) => {
    if (e.detail === 0) pick(i)
  }
  b.onpointerdown = (e) => {
    if (phase !== 'choose' || drag || e.button !== 0) return
    drag = { id: e.pointerId, i }
    b.setPointerCapture(e.pointerId)
    b.classList.add('press')
  }
  b.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) drag = null
    b.classList.remove('press')
  }
  b.onpointerup = (e) => {
    if (phase !== 'choose' || drag?.id !== e.pointerId || drag.i !== i) return
    const over = (el) => {
      const r = el.getBoundingClientRect()
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    }
    drag = null
    if (over(b) || over(one('h1'))) pick(i)
  }
})
hint.onclick = () => {
  if (phase !== 'choose' || drag) return
  assisted = true
  hint.disabled = true
  options[round.choices.indexOf(round.goal)].classList.add('guide')
  readout.textContent = '테두리 안의 움직임을 봐요'
}
replay.onclick = () => {
  if (phase !== 'choose' || drag) return
  replays++
  animate(undefined, () => {
    lock('choose')
    readout.textContent = '다시 살펴봐요'
  })
}
next.onclick = () => {
  if ((phase === 'right' && rounds >= 4) || (phase === 'wrong' && attempts >= 3)) return exit()
  if (phase === 'wrong' || phase === 'right') play(phase === 'right')
}
one('#leave').onclick = exit
one('#start').onclick = () => {
  one('main').hidden = false
  one('aside').hidden = true
  rounds = 0
  play(true)
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') exit()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) exit()
})
play(true)

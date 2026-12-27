// apps/web/src/lib/play-world/scene-core.mjs
// 살아 있는 세계 장면 자료의 공용 핵심(순수 함수, DOM·three 없음).
// 같은 파일을 world-src/scene-schema/check.mjs(node)와 웹 개발 화면(3D · 2.5D)이 함께 쓴다 —
// 그래서 두 표현의 판정이 갈릴 자리가 「어느 자리에 가까운가」 하나뿐이다.

/** 문장 틀(미리 적어 둔 규칙). 실시간으로 말을 만들지 않는다. */
const SAY_RULES = [
  { re: /^Put the ([a-z]+) (on|in|under) the ([a-z]+)\.$/, map: (m) => ({ thing: m[1], rel: m[2], place: m[3] }) },
  { re: /^Put the ([a-z]+) on Pip\.$/, map: (m) => ({ thing: m[1], rel: 'on', place: 'pip' }) },
  { re: /^Give the ([a-z]+) to Pip\.$/, map: (m) => ({ thing: m[1], rel: 'with', place: 'pip' }) },
  { re: /^The ([a-z]+) is (on|in|under) the ([a-z]+)\.$/, map: (m) => ({ thing: m[1], rel: m[2], place: m[3] }) },
  { re: /^The ([a-z]+) is (on|with) Pip\.$/, map: (m) => ({ thing: m[1], rel: m[2], place: 'pip' }) },
]

export function parseSay(say) {
  for (const r of SAY_RULES) {
    const m = r.re.exec(say)
    if (m) return r.map(m)
  }
  return null
}

/** 뜻(물건 · 관계 · 곳)에 맞는 자리 이름. 없으면 null. */
export function slotForMeaning(scene, meaning) {
  const hits = Object.entries(scene.slots).filter(([, s]) => s.host === meaning.place && s.rel === meaning.rel)
  return hits.length === 1 ? hits[0][0] : null
}

export function thingWord(scene, id) {
  const t = scene.things.find((x) => x.id === id)
  return t ? t.word : null
}

/** 장면 자료 검사. setHosts = 세트가 가진 주인 이름(예: desk). 문제 목록을 돌려준다(빈 배열 = 통과). */
export function checkScene(scene, setHosts = []) {
  const errs = []
  const need = ['scene', 'set', 'camera', 'places', 'pip', 'things', 'slots', 'tasks', 'narrate']
  for (const k of need) if (!(k in scene)) errs.push(`빠진 칸: ${k}`)
  if (errs.length) return errs
  const ids = new Set(scene.things.map((t) => t.id))
  if (ids.size !== scene.things.length) errs.push('물건 id 가 겹친다')
  const hosts = new Set([...ids, 'pip', ...setHosts])
  const slotNames = Object.keys(scene.slots)
  if (!scene.places[scene.pip.at]) errs.push(`핍 자리 ${scene.pip.at} 가 places 에 없다`)
  for (const [name, s] of Object.entries(scene.slots)) {
    if (!/^[a-z]+\.[a-z]+$/.test(name)) errs.push(`자리 이름 ${name} 은 host.rel 꼴이어야 한다`)
    if (!hosts.has(s.host)) errs.push(`자리 ${name} 의 주인 ${s.host} 가 없다`)
    if (name.split('.')[0] !== s.host) errs.push(`자리 ${name} 의 앞말이 주인 ${s.host} 와 다르다`)
    for (const a of s.accepts || []) if (!ids.has(a)) errs.push(`자리 ${name} 가 받는 ${a} 가 물건에 없다`)
    if (!s.phrase) errs.push(`자리 ${name} 에 phrase 가 없다`)
    const host = scene.things.find((t) => t.id === s.host)
    if (host && !host.fixed) errs.push(`자리 ${name} 의 주인 ${s.host} 는 움직이는 물건이다(G0 은 고정 주인만)`)
  }
  for (const t of scene.things) {
    const okAt = t.at in scene.places || slotNames.includes(t.at)
    if (!okAt) errs.push(`물건 ${t.id} 의 처음 자리 ${t.at} 가 없다`)
    if (slotNames.includes(t.at) && !(scene.slots[t.at].accepts || []).includes(t.id)) errs.push(`물건 ${t.id} 의 처음 자리 ${t.at} 가 그 물건을 받지 않는다`)
  }
  const start = initialState(scene)
  scene.tasks.forEach((task, i) => {
    const where = `문장 ${i + 1} 「${task.say}」`
    const m = parseSay(task.say)
    if (!m) {
      errs.push(`${where}: 문장 틀에 맞지 않는다`)
      return
    }
    const goalEntries = Object.entries(task.goal)
    if (goalEntries.length !== 1) errs.push(`${where}: 목표는 물건 하나`)
    const [thing, slot] = goalEntries[0]
    if (thing !== m.thing) errs.push(`${where}: 문장의 물건 ${m.thing} ≠ 목표의 물건 ${thing}`)
    const want = slotForMeaning(scene, m)
    if (want !== slot) errs.push(`${where}: 문장이 말하는 자리 ${want} ≠ 표의 자리 ${slot}`)
    if (!scene.slots[slot]) errs.push(`${where}: 자리 ${slot} 가 없다`)
    else if (!(scene.slots[slot].accepts || []).includes(thing)) errs.push(`${where}: 자리 ${slot} 가 ${thing} 를 받지 않는다`)
    if (judge(task, start)) errs.push(`${where}: 처음부터 참이다(할 일이 없다)`)
    if (task.mode === 'make') {
      const words = task.say.replace(/\.$/, '').split(' ')
      for (const w of words) if (!task.tiles.includes(w)) errs.push(`${where}: 낱말 조각에 ${w} 가 없다`)
    }
    // 이야기 틀이 목표 상태에서 같은 뜻의 문장을 내는가
    if (scene.slots[slot]) {
      const said = narrate(scene, thing, slot)
      const back = parseSay(said)
      if (!back || slotForMeaning(scene, back) !== slot) errs.push(`${where}: 이야기 「${said}」 가 같은 자리로 돌아오지 않는다`)
    }
  })
  return errs
}

export function initialState(scene) {
  const st = {}
  for (const t of scene.things) st[t.id] = t.at
  return st
}

export function judge(task, state) {
  return Object.entries(task.goal).every(([thing, slot]) => state[thing] === slot)
}

export function narrate(scene, thing, slot) {
  const s = scene.slots[slot]
  return scene.narrate.moved.replace('{thing}', thingWord(scene, thing)).replace('{phrase}', s.phrase)
}

/** 자리를 받을 수 있는가: 받는 물건이고, 다른 물건이 차지하지 않았다. */
export function canPlace(scene, state, thing, slot) {
  const s = scene.slots[slot]
  if (!s || !(s.accepts || []).includes(thing)) return false
  return !Object.entries(state).some(([other, at]) => other !== thing && at === slot)
}

/**
 * 놓은 점에서 가장 가까운 자리. points = { 자리: [x, y] } (3D 는 바닥 xy, 2.5D 는 화면 px).
 * 받을 수 있는 자리 중 반지름 안에서 가장 가까운 것. 같은 거리면 이름 차례(결정적).
 */
export function nearestSlot(scene, state, thing, points, p, radius) {
  let best = null
  let bestD = Infinity
  for (const name of Object.keys(points).sort()) {
    if (!canPlace(scene, state, thing, name)) continue
    const q = points[name]
    const d = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (d <= radius && d < bestD - 1e-9) {
      best = name
      bestD = d
    }
  }
  return best
}

/** 놓기 한 번: 자리가 있으면 상태를 바꾸고 이야기 문장을, 없으면 그대로(원래 자리로 돌아감). */
export function drop(scene, state, thing, slot) {
  if (!slot || !canPlace(scene, state, thing, slot)) return { state, said: null, moved: false }
  const next = { ...state, [thing]: slot }
  return { state: next, said: narrate(scene, thing, slot), moved: true }
}

/** 빌드가 쓴 묶음(scene.bundle.json) 검사: 자리마다 받는 물건의 3D 점과 화면 점, 조각과 깊이. */
export function checkBundle(bundle) {
  const errs = []
  const scene = bundle.scene
  for (const [name, s] of Object.entries(scene.slots)) {
    for (const t of s.accepts) {
      const r = bundle.resolved?.[name]?.[t]
      if (!r) errs.push(`묶음: ${name}/${t} 의 놓일 점이 없다`)
      else {
        if (!Array.isArray(r.pos) || r.pos.length !== 3) errs.push(`묶음: ${name}/${t} pos`)
        if (!Array.isArray(r.screen) || r.screen.length !== 2) errs.push(`묶음: ${name}/${t} screen`)
        if (typeof r.depth !== 'number') errs.push(`묶음: ${name}/${t} depth`)
      }
    }
  }
  for (const t of scene.things) {
    if (!bundle.pieces?.[t.id]) errs.push(`묶음: 조각 ${t.id} 가 없다`)
  }
  if (!bundle.pieces?.pip) errs.push('묶음: 조각 pip 가 없다')
  if (!bundle.background) errs.push('묶음: 배경이 없다')
  if (!bundle.truth || bundle.truth.some((r) => !r.ok)) errs.push('묶음: 문장–상태 기하 검사가 모두 참이 아니다')
  return errs
}

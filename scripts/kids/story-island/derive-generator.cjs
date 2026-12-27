// scripts/kids/story-island/derive-generator.cjs
// 이야기 섬(섬 6) 코스 생성기를 섬 5 생성기(sentence-island.draft.ts)에서 만든다(52차 · M6) — 섬 4 → 섬 5 와 같은 길.
// 바꾸는 것:
//  · 낱말 표 story-island-words.ts(교육과정 375 · 사이트 워드 · 자주 쓰는 낱말 몫 없음).
//  · 앞 섬 그림 낱말에 섬 5 를 더하고, 앞 섬 낱말을 빌릴 때 그 섬 문장 · 소리 경로를 쓴다(earlierLine).
//  · 안내 음성은 섬 5 녹음을 다시 쓴다(새 종류 다시 말하기 · 다시 쓰기만 새 경로).
//  · 다시 말하기 · 다시 쓰기(보완 설계 10.3): 차례 놓기로 끝나는 날은 따라 말하기 칸을 빼고
//    차례 놓기 → 다시 말하기(say-frame retell · 장면 셋) → 다시 쓰기(write-frame · 장면 문장 하나를 낱말 조각으로) 로 마친다(코스 7칸).
//    채점 없음 — 두 칸은 「들림」으로만 잰다(measureOf).
// 실행(저장소 루트): node scripts/kids/story-island/derive-generator.cjs
const fs = require('node:fs')
const SRC = 'apps/web/src/lib/play-content/sentence-island.draft.ts'
const OUT = 'apps/web/src/lib/play-content/story-island.draft.ts'
let s = fs.readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n')
const once = (from, to) => {
  const n = s.split(from).length - 1
  if (n !== 1) throw new Error(`자리 ${n}곳(1곳이어야 함): ${from.slice(0, 90)}`)
  s = s.replace(from, () => to)
}

// 1) 머리말
const headEnd = s.indexOf("import { KIDS_COURSES")
s = `// apps/web/src/lib/play-content/story-island.draft.ts
// 이야기 섬(섬 6 · 레벨 26~30) 코스 생성 초안 — 52차 M6. scripts/kids/story-island/derive-generator.cjs 가 섬 5 생성기에서 만든다(손으로 고치지 않는다).
// 섬 5(sentence-island.draft.ts)와 같은 꼴: curriculum-plan.ts 의 story-island 30 유닛 × 5일 활동 + 5문항 확인을 공장(assemblePlayUnit → appendFactoryUnit)에 지나게 한다.
// 섬 5 와 다른 것:
//  · 낱말 표는 story-island-words.ts(교육과정 375 · 사이트 워드 · 자주 쓰는 낱말 몫 없음).
//  · 다시 말하기 · 다시 쓰기(보완 설계 10.3): 차례 놓기로 끝나는 날은 따라 말하기 칸을 빼고 차례 놓기 → 다시 말하기(장면 셋) → 다시 쓰기(장면 문장 하나) 로 마친다. 채점 없음.
//  · 앞 섬 그림 낱말에 섬 5 를 더하고, 빌린 낱말은 그 섬 문장 · 소리 경로를 쓴다. 안내 음성은 섬 5 녹음을 다시 쓴다.
// 순수·결정적: 시계·난수를 읽지 않는다. 이 파일은 초안이라 꾸러미 목록(KIDS_*)에 넣지 않는다.
` + s.slice(headEnd)

// 2) 낱말 표 · 섬 5 별칭(이름 바꾸기에서 지킨다)
once("import { SENTENCE_ISLAND_FREQUENT_EXCLUDED as FREQUENT_EXCLUDED_DATA, SENTENCE_ISLAND_FREQUENT_SENTENCES as FREQUENT_SENTENCE_DATA, SENTENCE_ISLAND_FREQUENT_TABLE as FREQUENT_DATA, SENTENCE_ISLAND_SIGHT_TABLE as SIGHT_DATA, SENTENCE_ISLAND_TABLE as TABLE_DATA } from './sentence-island-words'",
  "import { SENTENCE_ISLAND_FREQUENT_SENTENCES as FREQUENT_SENTENCE_DATA, SENTENCE_ISLAND_FREQUENT_TABLE as FREQUENT_DATA, SENTENCE_ISLAND_SIGHT_TABLE as SIGHT_DATA, SENTENCE_ISLAND_TABLE as TABLE_DATA } from './sentence-island-words'\n@@KEEP5@@")
const KEEP5 = "import { SENTENCE_ISLAND_ART_ORDER as ISLAND5_ART, SENTENCE_ISLAND_MEDIA as ISLAND5_MEDIA, sentenceIslandPictureFile as island5Picture, sentenceIslandSentence as island5Sentence, sentenceIslandWord as island5Word } from './sentence-island.draft'"
once('wordIslandPictureFile as island4Picture }', 'wordIslandPictureFile as island4Picture, WORD_ISLAND_MEDIA as ISLAND4_MEDIA }')
once('const FIRST_LEVEL = 21', 'const FIRST_LEVEL = 26')
once("const LEVEL_TITLES = ['좋아하는 것·가진 것', '묻고 찾기', '수·마음·함께', '때·날씨·지금', '사람·장소·약속'] as const", "const LEVEL_TITLES = ['이야기의 뼈대', '마음과 까닭', '설명하는 글', '여러 갈래 글', '나의 글'] as const")

// 3) 자주 쓰는 낱말 몫 없음 — 가르치는 유닛도 그 자리를 바꾸지 않는다.
once('new Map([...frequentWordsByUnit(5)].map(([unit, list]) => [unit, list.filter(entry => !FREQUENT_EXCLUDED_DATA.has(entry.word))]))', 'new Map<string, FrequentWord[]>() // 섬 6 몫 없음(자주 쓰는 낱말 300 은 섬 3~5)')
once("import { frequentFromSlug, frequentSlug, frequentWordsByUnit, type FrequentWord } from './frequent-words'", "import { frequentFromSlug, frequentSlug, type FrequentWord } from './frequent-words'")
once("    if (unit.kind === 'teach') {\n      if (!frequent) throw new Error(`${unit.id}: 자주 쓰는 낱말 넷이 frequent-words.json 에 없습니다.`)\n", "    if (unit.kind === 'teach' && frequent) {\n")

// 4) 앞 섬 그림 낱말 · 그림 경로 · 문장 경로
once('const EARLIER: readonly KidsWord[] = uniqueByWord([\n', 'const EARLIER: readonly KidsWord[] = uniqueByWord([\n  ...ISLAND5_ART.filter(w => island5Sentence(w)).map(island5Word),\n')
once('ISLAND4_ART_SET.has(w.word) ? island4Picture(w.word) :', 'ISLAND5_ART_SET.has(w.word) ? island5Picture(w.word) : ISLAND4_ART_SET.has(w.word) ? island4Picture(w.word) :')
once('/** 차례 놓기 장면 소리', `/** 섬 5 그림 낱말 — 그림 파일은 섬 5 경로. */
const ISLAND5_ART_SET: ReadonlySet<string> = new Set(ISLAND5_ART)
/** 그림 문장과 그 소리: 이 섬 → 섬 5 → 섬 4 → 섬 3(앞 섬에서 빌린 그림 낱말은 그 섬의 문장 · 소리). */
function earlierLine(w: KidsWord): { text: string; audio: string } | null {
  const own = sentenceIslandSentence(w.word)
  if (own) return { text: own, audio: sentenceAudio(w.word) }
  const five = island5Sentence(w.word)
  if (five) return { text: five, audio: \`\${ISLAND5_MEDIA}/sent-\${w.word}.wav\` }
  const four = island4Sentence(w.word)
  if (four) return { text: four, audio: \`\${ISLAND4_MEDIA}/sent-\${w.word}.wav\` }
  const three = phonicsSentence(w.word)
  return three ? { text: three, audio: \`\${PHONICS_MEDIA}/sent-\${w.word}.wav\` } : null
}
/** 차례 놓기 장면 소리`)
once('  const line = sentenceIslandSentence(target.word) ?? phonicsSentence(target.word)\n', '  const line = earlierLine(target)?.text\n')
once('audio: ART[target.word] ? sentenceAudio(target.word) : `${PHONICS_MEDIA}/sent-${target.word}.wav`, image: image(target)', 'audio: earlierLine(target)!.audio, image: image(target)')
once('      const line = (w: KidsWord) => sentenceIslandSentence(w.word) ?? island4Sentence(w.word) ?? phonicsSentence(w.word)\n', '      const line = (w: KidsWord) => earlierLine(w)?.text ?? null\n')

// 5) 안내 음성: 섬 5 녹음을 다시 쓴다 · 새 종류 둘
s = s.split('g(`${SENTENCE_ISLAND_MEDIA}/guide-').join('g(`${ISLAND5_MEDIA}/guide-')
once("  'scene-order': g(`${ISLAND5_MEDIA}/guide-scene-order.wav`, '이야기를 듣고 장면을 차례로 놓아요.'),\n", "  'scene-order': g(`${ISLAND5_MEDIA}/guide-scene-order.wav`, '이야기를 듣고 장면을 차례로 놓아요.'),\n  'say-frame': g(`${SENTENCE_ISLAND_MEDIA}/guide-retell.wav`, '장면을 하나씩 보고 한 문장으로 말해요. 마이크를 누르면 이 기기에서만 내 목소리를 들어 볼 수 있어요.'),\n  'write-frame': g(`${SENTENCE_ISLAND_MEDIA}/guide-rewrite.wav`, '그림을 보고 낱말 조각을 차례로 놓아 이야기 한 문장을 써요.'),\n")

// 6) 다시 말하기 · 다시 쓰기
once("const DAY_OBJECTIVES = ", `/* ── 다시 말하기 · 다시 쓰기(보완 설계 10.3) ──────────────────────────────── */
/** 차례 놓기 장면 셋으로: 다시 말하기(한 장에 한 문장 · 핵심 낱말이 들렸는지만) → 다시 쓰기(한 장면 문장을 낱말 조각으로). 채점 없음. */
function retellSteps(order: Extract<KidsActivity, { kind: 'scene-order' }>, ctx: UnitContext, day: number, slot: number): [KidsActivity, KidsActivity] {
  const known = uniqueByWord([...ctx.core, ...ctx.pool, ...EARLIER])
  const words = order.scenes.map(scene => scene.imageAlt.replace(/ scene$/, ''))
  const choices = words.map(word => known.find(w => w.word === word)).filter((w): w is KidsWord => !!w)
  if (choices.length !== 3) throw new Error(\`\${ctx.unit.id} \${day + 1}일: 다시 말하기 장면 낱말이 셋이 아닙니다(\${words.join(',')}).\`)
  const say = guideFor('say-frame')
  const retell: KidsActivity = { id: \`draft-\${day}-\${slot}\`, kind: 'say-frame', instruction: say.text, instructionAudio: say.audio, frame: 'First ___.', choices, retell: order.scenes.map((scene, k) => ({ image: scene.image, imageAlt: scene.imageAlt, keywords: [words[k]] })) }
  const pick = order.scenes[(ctx.index + day) % order.scenes.length]
  const text = SCENE_TEXT.get(pick.audio)
  if (!text) throw new Error(\`\${ctx.unit.id} \${day + 1}일: 다시 쓰기 장면 문장이 없습니다.\`)
  const pieces = text.split(' ')
  const shown = rotate(pieces.map((_, i) => i), 1 + ((ctx.index + day) % (pieces.length - 1)))
  const write = guideFor('write-frame')
  const rewrite: KidsActivity = { id: \`draft-\${day}-\${slot + 1}\`, kind: 'write-frame', instruction: write.text, instructionAudio: write.audio, frame: pieces.map(() => '___').join(' '), pieces, shown, allowed: [text], picture: { image: pick.image, imageAlt: pick.imageAlt } }
  return [retell, rewrite]
}
/** 차례 놓기로 끝나는 날을 다시 말하기 · 다시 쓰기로 마친다 — 따라 말하기 칸 하나를 뺀다(코스 상한 7칸). */
function addRetell(ctx: UnitContext, dayPlans: { objective: string; activities: KidsActivity[] }[]): void {
  for (const [day, plan] of dayPlans.entries()) {
    const last = plan.activities.at(-1)
    if (last?.kind !== 'scene-order') continue
    const at = plan.activities.findIndex(a => a.kind === 'repeat')
    if (at < 0) throw new Error(\`\${ctx.unit.id} \${day + 1}일: 다시 말하기 자리에 뺄 따라 말하기가 없습니다.\`)
    const slot = plan.activities.length
    plan.activities = [...plan.activities.slice(0, at), ...plan.activities.slice(at + 1), ...retellSteps(last, ctx, day, slot)]
    plan.objective += ' · 다시 말하기 · 다시 쓰기'
  }
}

const DAY_OBJECTIVES = `)
once("    const dayPlans = unit.activities.map((kinds, day) => ({ objective: `${unit.title} ${objectives[day]}`, activities: kinds.map((kind, slot) => activityFor(kind, ctx, day, slot, contrast)) }))\n",
  "    const dayPlans = unit.activities.map((kinds, day) => ({ objective: `${unit.title} ${objectives[day]}`, activities: kinds.map((kind, slot) => activityFor(kind, ctx, day, slot, contrast)) }))\n    addRetell(ctx, dayPlans)\n")
// 잼: 다시 말하기 · 다시 쓰기는 채점하지 않는다 — 들림.
once("const HEARD_KINDS: ReadonlySet<Kind> = new Set(['picture-card', 'chant', 'repeat', 'book'])", "const HEARD_KINDS: ReadonlySet<Kind> = new Set(['picture-card', 'chant', 'repeat', 'book', 'say-frame', 'write-frame'])")

// 7) 이름 바꾸기(섬 5 별칭 줄은 지킨다)
s = s.replace(/sentence-island-words/g, 'story-island-words').replace(/sentence-level-/g, 'story-level-').replace(/'sentence-island-draft'/g, "'story-island-draft'").replace(/'sentence-island-launch'/g, "'story-island-launch'")
s = s.replace(/'sentence-island'/g, "'story-island'").replace(/\/kids\/media\/sentence-island/g, '/kids/media/story-island').replace(/`sentence-island-\$\{/g, '`story-island-${')
s = s.replaceAll('SENTENCE_ISLAND', 'STORY_ISLAND').replaceAll('SentenceIsland', 'StoryIsland').replaceAll('sentenceIsland', 'storyIsland')
s = s.replaceAll("title: '문장 섬'", "title: '이야기 섬'").replaceAll('문장 섬 ', '이야기 섬 ').replaceAll('섬 5 ', '섬 6 ')
s = s.replace('@@KEEP5@@', KEEP5)
// 8) 섬 5 이름이 남지 않았는지(별칭 줄 · 섬 5 경로 별칭만 허용)
const left = s.split('\n').filter(line => /sentence-level-|'sentence-island'|\/kids\/media\/sentence-island|frequentWordsByUnit/.test(line))
if (left.length) throw new Error('섬 5 이름이 남았다: ' + left.join(' | '))
fs.writeFileSync(OUT, s)
console.log(`wrote ${OUT} (${s.split('\n').length} lines)`)

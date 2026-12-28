// scripts/kids/sentence-island/derive-generator.cjs
// 51차 M5: 섬 4 생성기(word-island.draft.ts — 발행됨 · 손대지 않는다)에서 섬 5 생성기(sentence-island.draft.ts)를 만든다.
// 바꾸는 것: 섬 id · 매체 경로 · 레벨 · 낱말 표(sentence-island-words.ts) · 관계 말 대조 없음 · 자주 쓰는 낱말 섬 5 몫(뺀 말 둘) ·
//   차례 놓기(scene-order) 칸 · 사이트 워드 풍선 8글자 한도 · 앞 섬 그림 낱말에 섬 4 를 더함. 고정 자리가 없으면 멈춘다.
// 실행(저장소 루트): node scripts/kids/sentence-island/derive-generator.cjs
const fs = require('node:fs')
const SRC = 'apps/web/src/lib/play-content/word-island.draft.ts'
const OUT = 'apps/web/src/lib/play-content/sentence-island.draft.ts'
let s = fs.readFileSync(SRC, 'utf8')
if (s.includes('\r\n')) throw new Error('CRLF 원본은 다루지 않는다')
const once = (from, to) => { const n = s.split(from).length - 1; if (n !== 1) throw new Error(`자리 ${n}곳: ${from.slice(0, 70)}`); s = s.replace(from, () => to) }
const between = (start, end, to) => { const a = s.indexOf(start), b = s.indexOf(end, a); if (a < 0 || b < 0) throw new Error(`구간 없음: ${start.slice(0, 50)}`); s = s.slice(0, a) + to + s.slice(b) }

// 1) 머리말
between('// apps/web/src/lib/play-content/word-island.draft.ts', "import { KIDS_COURSES", `// apps/web/src/lib/play-content/sentence-island.draft.ts
// 문장 섬(섬 5 · 레벨 21~25) 코스 생성 초안 — 51차 M5. scripts/kids/sentence-island/derive-generator.cjs 가 섬 4 생성기에서 만든다(손으로 고치지 않는다).
// 섬 4(word-island.draft.ts)와 같은 꼴: curriculum-plan.ts 의 sentence-island 30 유닛 × 5일 활동 + 5문항 확인을 공장(assemblePlayUnit → appendFactoryUnit)에 지나게 한다.
// 섬 4 와 다른 것:
//  · 낱말 표는 sentence-island-words.ts(교육과정 · 사이트 워드 · 자주 쓰는 낱말 섬 5 몫). spear · wound 는 싣지 않는다(5~8세 그림 낱말로 맞지 않는 뜻).
//  · 차례 놓기(scene-order): 그 유닛 그림 낱말 문장 세 장면을 듣고 차례로 놓는다 — 장면 그림 scenes/<유닛>-d<날>-<n>.webp · 소리 scene-<유닛>-d<날>-<n>.wav.
//  · 관계 말 대조 장면 없음(섬 4 가 맡았다). 앞 섬 그림 낱말에 섬 4 를 더한다.
// 순수·결정적: 시계·난수를 읽지 않는다. 이 파일은 초안이라 꾸러미 목록(KIDS_*)에 넣지 않는다.
`)
// 2) 낱말 표 → 자료 파일
between('const TABLE = `', '\ntype Pos = ', `const TABLE = TABLE_DATA
const SIGHT_TABLE = SIGHT_DATA
const FREQUENT_TABLE = FREQUENT_DATA
/** 그림 아닌 자주 쓰는 낱말의 문장(빈칸 고르기 · 문장 안에 그 낱말이 한 번). */
export const WORD_ISLAND_FREQUENT_SENTENCES: Readonly<Record<string, string>> = FREQUENT_SENTENCE_DATA
`)
once("import { CURRICULUM_UNITS, type CurriculumUnitPlan } from './curriculum-plan'", "import { CURRICULUM_UNITS, type CurriculumUnitPlan } from './curriculum-plan'\nimport { SENTENCE_ISLAND_FREQUENT_EXCLUDED as FREQUENT_EXCLUDED_DATA, SENTENCE_ISLAND_FREQUENT_SENTENCES as FREQUENT_SENTENCE_DATA, SENTENCE_ISLAND_FREQUENT_TABLE as FREQUENT_DATA, SENTENCE_ISLAND_SIGHT_TABLE as SIGHT_DATA, SENTENCE_ISLAND_TABLE as TABLE_DATA } from './sentence-island-words'\nimport { WORD_ISLAND_ART_ORDER as ISLAND4_ART, wordIslandSentence as island4Sentence, wordIslandWord as island4Word, wordIslandPictureFile as island4Picture } from './word-island.draft'")
once("spellPickActivity, wordChangeActivity } from './letter-frames'", "spellPickActivity, sceneOrderActivity, wordChangeActivity } from './letter-frames'")
// 3) 관계 말 · 대조 없음
{
  const a = s.indexOf('export const WORD_ISLAND_RELATION: ReadonlySet<string> = new Set([')
  const b = s.indexOf('\n', a)
  s = s.slice(0, a) + 'export const WORD_ISLAND_RELATION: ReadonlySet<string> = new Set<string>()' + s.slice(b)
}
between('export const WORD_ISLAND_CONTRAST: Readonly<Record<string, { say: string; scene: string; others: readonly string[] }>> = {', '\nexport const contrastImage', 'export const WORD_ISLAND_CONTRAST: Readonly<Record<string, { say: string; scene: string; others: readonly string[] }>> = {}')
// 4) 자주 쓰는 낱말 섬 5 몫(뺀 말 빼기) · 유닛당 3~4
once('export const WORD_ISLAND_FREQUENT = frequentWordsByUnit(4)', 'export const WORD_ISLAND_FREQUENT = new Map([...frequentWordsByUnit(5)].map(([unit, list]) => [unit, list.filter(entry => !FREQUENT_EXCLUDED_DATA.has(entry.word))]))')
once("if (frequent.length !== 4) throw new Error(`${unitId}: 자주 쓰는 낱말은 넷이어야 합니다(${frequent.length}).`)", "if (frequent.length < 3 || frequent.length > 4) throw new Error(`${unitId}: 자주 쓰는 낱말은 셋 또는 넷이어야 합니다(${frequent.length}).`)")
// 5) 안내 · 차례 놓기 칸
once("  'word-sort': g(`${WORD_ISLAND_MEDIA}/guide-word-sort.wav`, '낱말을 읽고 물건 바구니와 동작 바구니에 나눠 넣어요.'),\n", "  'word-sort': g(`${WORD_ISLAND_MEDIA}/guide-word-sort.wav`, '낱말을 읽고 물건 바구니와 동작 바구니에 나눠 넣어요.'),\n  'scene-order': g(`${WORD_ISLAND_MEDIA}/guide-scene-order.wav`, '이야기를 듣고 장면을 차례로 놓아요.'),\n")
once("    case 'book': {\n      const words = core.length", `    case 'scene-order': {
      // 이 유닛 그림 낱말 문장 세 장면(섬 5 · 섬 4 · 섬 3 문장 틀) — 들은 차례대로 놓는다. 장면 그림 · 소리는 새 파일(요청 목록).
      const line = (w: KidsWord) => wordIslandSentence(w.word) ?? island4Sentence(w.word) ?? phonicsSentence(w.word)
      const picked = uniqueByWord([...rotate(core, day + slot), ...rotate(pool, day)]).filter(w => line(w)).slice(0, 3)
      const scenes = picked.map((w, k) => {
        const name = \`\${ctx.unit.id}-d\${day + 1}-\${k + 1}\`
        const audio = \`\${WORD_ISLAND_MEDIA}/scene-\${name}.wav\`
        SCENE_TEXT.set(audio, line(w)!)
        return { image: \`\${WORD_ISLAND_MEDIA}/scenes/\${name}.webp\`, imageAlt: \`\${w.word} scene\`, audio }
      })
      const made = sceneOrderActivity(scenes, id, base.instructionAudio)
      if (!made) break
      return { ...made, instruction: base.instruction }
    }
    case 'book': {
      const words = core.length`)
once('/* ── 공통 ─', '/** 차례 놓기 장면 소리 → 문장(소리 목록이 읽는다). */\nconst SCENE_TEXT = new Map<string, string>()\n\n/* ── 공통 ─')
// 6) 사이트 워드 풍선은 8글자까지(validSightPop)
//    이 유닛 말이 8글자를 넘으면(yesterday · understand …) 섬 4 에서 만난 사이트 워드를 다시 터뜨린다(소리는 섬 4 경로).
once('      const target = ctx.sight[popAt % ctx.sight.length]\n', '      const fit = ctx.sight.filter(w => /^[a-z]{1,8}$/.test(w))\n      const target = fit.length ? fit[popAt % fit.length] : ISLAND4_SIGHT[(ctx.index * 3 + popAt) % ISLAND4_SIGHT.length]\n      const known = fit.length ? ctx.sightKnown : ISLAND4_SIGHT\n')
once("      const others = rotate(ctx.sightKnown.filter(w => w !== target && w.length <= 8), seed(target) + turn).slice(0, 3)", "      const others = rotate(known.filter(w => w !== target && w.length <= 8), seed(target) + turn).slice(0, 3)")
once("      return { ...base, kind, audio: wordIslandWord(target).audio, bubbles:", "      return { ...base, kind, audio: (fit.includes(target) ? wordIslandWord(target) : island4Word(target)).audio, bubbles:")
once('/** 차례 놓기 장면 소리', "/** 섬 4 사이트 워드(8글자까지) — 이 유닛 말이 풍선에 못 들어갈 때 다시 터뜨린다. */\nconst ISLAND4_SIGHT: readonly string[] = [...new Set(CURRICULUM_UNITS.filter(u => u.island === 4).flatMap(u => u.sightWords ?? []))].filter(w => /^[a-z]{1,8}$/.test(w))\n/** 차례 놓기 장면 소리")
// 7) 앞 섬 그림 낱말에 섬 4
once('const EARLIER: readonly KidsWord[] = uniqueByWord([\n', 'const EARLIER: readonly KidsWord[] = uniqueByWord([\n  ...ISLAND4_ART.filter(w => island4Sentence(w)).map(island4Word),\n')
// 7b) 섬 4 그림 낱말(EARLIER)의 그림은 섬 4 그림 파일 — 섬 3 경로(phonics pics/break.webp 없음)로 떨어지지 않게.
once('  const image = (w: KidsWord) => (ART[w.word] ? wordIslandPictureFile(w.word) : `${PHONICS_MEDIA}/pics/${w.word}.webp`)', '  const image = (w: KidsWord) => (ART[w.word] ? wordIslandPictureFile(w.word) : ISLAND4_ART_SET.has(w.word) ? island4Picture(w.word) : `${PHONICS_MEDIA}/pics/${w.word}.webp`)')
once('/** 차례 놓기 장면 소리', '/** 섬 4 그림 낱말 — 그림 파일은 섬 4 경로. */\nconst ISLAND4_ART_SET: ReadonlySet<string> = new Set(ISLAND4_ART)\n/** 차례 놓기 장면 소리')
// 7c) 잼: 차례 놓기는 장면 문장의 뜻(차례)을 잰다 — 장면을 만든 낱말(imageAlt '<word> scene')이 잰 말.
once("    case 'sight-pop': return { ...base, judge: 'form'", "    case 'scene-order': return { ...base, judge: 'meaning', tests: activity.scenes.map(s => s.imageAlt.replace(/ scene$/, '')), heard: [] }\n    case 'sight-pop': return { ...base, judge: 'form'")
// 8) 소리 목록: 차례 놓기 장면
once("    if (name.startsWith('sent-')) return", "    if (name.startsWith('scene-')) return { id, path, lang: 'en', text: need(SCENE_TEXT.get(path), '장면 문장'), role: 'book' }\n    if (name.startsWith('sent-')) return")
// 9) 이름 바꾸기(자리 고정 뒤)
const rename = [
  ["'word-island-draft'", "'sentence-island-draft'"], ["'word-island-launch'", "'sentence-island-launch'"], ['`word-level-${levelOrder}`', '`sentence-level-${levelOrder}`'],
  ["export const WORD_ISLAND_ID = 'word-island'", "export const WORD_ISLAND_ID = 'sentence-island'"], ["export const WORD_ISLAND_MEDIA = '/kids/media/word-island'", "export const WORD_ISLAND_MEDIA = '/kids/media/sentence-island'"],
  ['const FIRST_LEVEL = 16', 'const FIRST_LEVEL = 21'], ["const LEVEL_TITLES = ['자주 보는 말 1 · 여럿', '자주 보는 말 2 · 동작', '낱말 짜임', '생활 낱말 무리', '교과 낱말 무리'] as const", "const LEVEL_TITLES = ['좋아하는 것·가진 것', '묻고 찾기', '수·마음·함께', '때·날씨·지금', '사람·장소·약속'] as const"],
  ["title: '낱말 섬'", "title: '문장 섬'"], ['`word-island-${name', '`sentence-island-${name'],
]
for (const [from, to] of rename) { if (!s.includes(from)) throw new Error(`이름 자리 없음: ${from}`); s = s.split(from).join(to) }
s = s.replaceAll('word-island.draft.ts 표', 'sentence-island-words.ts 표').replaceAll('낱말 섬', '문장 섬').replaceAll('섬 4 ', '섬 5 ')
// import 줄(섬 4 생성기 이름)은 바꾸지 않는다 — 별칭으로 들여왔다.
const keep = s.match(/^import \{ WORD_ISLAND_ART_ORDER as ISLAND4_ART.*$/m)[0]
s = s.replace(keep, '@@KEEP@@').replaceAll('WORD_ISLAND', 'SENTENCE_ISLAND').replaceAll('WordIsland', 'SentenceIsland').replaceAll('wordIsland', 'sentenceIsland').replace('@@KEEP@@', keep)
// 10) 섬 5 단독 생성의 레벨 id 가 섬 4 와 겹치지 않는지
if (/word-level-|'word-island'|\/kids\/media\/word-island/.test(s)) throw new Error('섬 4 이름이 남았다: ' + s.match(/.*(word-level-|'word-island'|\/kids\/media\/word-island).*/)[0])
fs.writeFileSync(OUT, s)
console.log(`wrote ${OUT} (${s.split('\n').length} lines)`)

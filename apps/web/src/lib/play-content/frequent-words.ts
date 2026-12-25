// apps/web/src/lib/play-content/frequent-words.ts
// 자주 쓰는 낱말 300 확정안(16차 · scripts/play/open-books/reviews/r16/frequent-300-final.json 의 바이트 그대로 사본 frequent-words.json).
// 섬 3~5 가르치는 유닛 75개 × 넷. 이 파일은 목록을 읽고, 섬 3 몫(100낱말)에 아이 화면용 짧은 뜻과 「문장 속 듣고 고르기」 문장을 붙인다.
// 순수·결정적: 시계·난수를 읽지 않는다.
import list from './frequent-words.json'

/** P 그림 카드 · S 문장 속 듣고 고르기 · R 따라 말하기+짝 잇기 · A 동작 · C 두 장면 비교 · F 가족·부름말 · N 소리 흉내. */
export type FrequentKind = 'P' | 'S' | 'R' | 'A' | 'C' | 'F' | 'N'
export type FrequentWord = { word: string; island: 3 | 4 | 5; unit: string; unit_label: string; unit_title: string; format: string; kind: FrequentKind; books: number; tokens: number; rank: number; replaced_from?: string }

/** 확정 목록 sha256(파일 바이트 · LF). 바뀌면 커리큘럼 반영을 다시 한다. */
export const FREQUENT_WORDS_SHA256 = '1f5238b4ac5134d7f992e3a0073b580aefc4c4801261b93d502258f8aa60c6d6'
export const FREQUENT_WORDS: readonly FrequentWord[] = list as FrequentWord[]

/** 그 섬의 유닛별 넷(목록 순서 그대로). */
export function frequentWordsByUnit(island: 3 | 4 | 5, words: readonly FrequentWord[] = FREQUENT_WORDS): Map<string, FrequentWord[]> {
  const byUnit = new Map<string, FrequentWord[]>()
  for (const entry of words) if (entry.island === island) byUnit.set(entry.unit, [...(byUnit.get(entry.unit) ?? []), entry])
  return byUnit
}

/**
 * 섬 3 몫 100낱말의 아이 화면용 짧은 뜻(띄어쓰기는 _). 그림은 P 낱말만 받는다(나머지는 그림으로 뜻이 서지 않는 말).
 * die 는 교육과정 목록에서 「죽음 — 5~8세 부적합」으로 뺀 낱말이라(curriculum-plan KCURR1_EXCLUSIONS) 섬 3 활동에 아예 싣지 않는다(FREQUENT_EXCLUDED) — 목록(sha 고정)에는 남아 있고 최종 처리는 사용자 결정 거리.
 * colour·favourite 은 목록(책 말뭉치) 철자 그대로다(교육과정은 color·favorite 로 가르침).
 */
const KO_TABLE = `me:나 them:그들 him:그 don't:하지_않다 oh:오(놀람) more:더 us:우리 i'm:나는_~이다 everyone:모두 these:이것들 teacher:선생님 can't:할_수_없다
best:가장_좋은 something:무언가 through:지나서 different:다른 mama:엄마 colour:색깔 birthday:생일 special:특별한 beautiful:아름다운 didn't:하지_않았다 really:정말 mr:~씨(남자)
i'll:나는_~할_거야 you're:너는_~이다 ma:엄마 sometimes:가끔 most:가장 crocodile:악어 goat:염소 turtle:거북 hen:암탉 outside:밖에서 grandpa:할아버지 scold:꾸짖다
tortoise:땅거북 mango:망고 those:저것들 papa:아빠 mistake:실수 everything:모든_것 angry:화난 butterfly:나비 grandma:할머니 better:더_좋은 bigger:더_큰 snail:달팽이
lay:누워_있었다 quickly:빨리 later:나중에 suddenly:갑자기 anything:아무것 himself:그_자신 horn:뿔 finally:마침내 crow:까마귀 feather:깃털 pumpkin:호박 couldn't:할_수_없었다
firefly:반딧불이 creature:생물 feeling:기분 someone:누군가 cannot:할_수_없다 dear:사랑하는 grandmother:할머니 coconut:코코넛 sparrow:참새 herself:그녀_자신 won't:하지_않을_거야 golden:금빛의
enjoy:즐기다 trunk:코끼리_코 splash:첨벙 flap:퍼덕이다 eagle:독수리 ha:하(웃음) doesn't:하지_않다 bicycle:자전거 favourite:가장_좋아하는 kitten:새끼_고양이 bucket:양동이 warthog:혹멧돼지
yard:마당 happily:즐겁게 everywhere:어디에나 hungry:배고픈 die:죽다 i've:나는_~했다 okay:괜찮은 glow:빛나다 wonderful:멋진 carefully:조심히 roar:으르렁거리다 loudly:크게
farmer:농부 giggle:킥킥_웃다 aren't:~이_아니다 faster:더_빠른`
export const FREQUENT_KO: Readonly<Record<string, string>> = Object.fromEntries(KO_TABLE.split(/\s+/).filter(Boolean).map(cell => { const at = cell.indexOf(':'); return [cell.slice(0, at), cell.slice(at + 1).replace(/_/g, ' ')] }))

/**
 * 「문장 속 듣고 고르기」 문장 — 그림 아닌 낱말 전부(die 제외 68). 5일째 과녁 = 유닛의 그림 아닌 낱말 중 빈도 순위가 높은 것(그림 낱말이 있는 유닛 1개 · 없는 유닛 2개),
 * 나머지 36은 그 레벨 되짚기 유닛(자리가 모자라면 다음 레벨 되짚기)의 과녁이다(phonics-island.ts reviewFrequent).
 * 문장은 짧은 생활 문형(Look at ___ · I ___ … · 부름말 + 명령)으로 쓰고, 정답은 문장 소리로 하나로 정해진다(보기 낱말이 문장 틀에 맞아도 들은 낱말이 정답).
 */
export const FREQUENT_SENTENCES: Readonly<Record<string, string>> = {
  me: 'Look at me.', them: 'I see them.',
  oh: 'Oh, it is a big ship!', more: 'I want more cake.',
  everyone: 'Everyone can sing.',
  best: 'You are my best friend.', something: 'I see something in the box.',
  mama: 'Mama, look at the moon!',
  "didn't": "I didn't see the cat.",
  "i'll": "I'll help you.", "you're": "You're my friend.",
  most: 'I like this one the most.',
  outside: "Let's play outside.",
  those: 'Look at those birds.',
  everything: 'I can see everything.',
  grandma: 'Grandma, come and see!',
  lay: 'The cat lay in the sun.', quickly: 'Run quickly!',
  anything: 'I do not see anything.',
  "couldn't": "I couldn't find my hat.",
  feeling: 'I am feeling happy.',
  cannot: 'I cannot reach it.',
  herself: 'She can do it herself.',
  enjoy: 'I enjoy my lunch.',
  ha: 'Ha, that is funny!',
  favourite: 'Red is my favourite colour.',
  happily: 'The dog wags its tail happily.',
  "i've": "I've got a new hat.", okay: 'Are you okay?',
  wonderful: 'What a wonderful day!', carefully: 'Hold the cup carefully.',
  giggle: 'The babies giggle and play.',
  // 되짚기 유닛 과녁(5일째 과녁이 아닌 그림 아닌 낱말) — 유닛 순.
  him: 'I gave him a hat.', "don't": "I don't like rain.",
  us: 'Come with us.', "i'm": "I'm happy.",
  these: 'These are my shoes.', "can't": "I can't find my bag.",
  through: 'The cat ran through the door.', different: 'The two hats are different.',
  special: 'Today is a special day.',
  really: 'I really like you.', mr: 'Hello, Mr. Brown!',
  ma: 'Ma, I am home!', sometimes: 'Sometimes I eat fish.',
  grandpa: 'Grandpa, look at my kite!', scold: 'Please do not scold the dog.',
  papa: 'Papa, look at the bird!',
  mistake: 'Oops, I made a mistake.',
  better: 'This one is better.', bigger: 'The dog is bigger than the cat.',
  later: 'See you later!', suddenly: 'Suddenly, it began to rain.',
  himself: 'He did it himself.', finally: 'We are finally home.',
  someone: 'Someone is at the door.',
  dear: 'Dear Mom, I love you.', grandmother: 'My grandmother bakes bread.',
  "won't": "I won't be late.",
  splash: 'Splash! The frog jumps in.', flap: 'Birds flap their wings.',
  "doesn't": "She doesn't like milk.",
  everywhere: 'There are toys everywhere.',
  glow: 'The stars glow at night.',
  roar: 'The lion can roar.', loudly: 'The dog barks loudly.',
  "aren't": "We aren't sleepy.", faster: 'I can run faster.',
}
/** 섬 3 활동에 싣지 않는 낱말(과녁·보기 모두) — die(교육과정 제외 낱말 · 사용자 결정 거리). */
export const FREQUENT_EXCLUDED: ReadonlySet<string> = new Set(['die'])

/** 파일 이름용(isKidsAsset 은 ' 를 받지 않는다): don't → don_t. 섬 3 낱말에 _ 는 없다. */
export const frequentSlug = (word: string) => word.replace(/'/g, '_')
export const frequentFromSlug = (slug: string) => slug.replace(/_/g, "'")

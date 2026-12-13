// apps/web/src/lib/play-content/expedition.ts
// 「탐험」: 지금 함께하는 동료를 여섯 곳 중 한 곳으로 여행 보낸다(Finch 모험 방식).
// 떠난 뒤 놀이 횟수가 5만큼 늘고, 출발한 다음 날이 되면(둘 중 늦은 쪽) 돌아와 기념품과 영어 엽서 한 장을 가져온다.
// 기념품은 곳마다 다섯 종 — 그 여행 동안 가장 많이 한 기능(듣기·말하기·읽기·쓰기 실제 기록)·동료 단계·고른 갈림길로 정한다(뽑기 없음).
// 원칙: 잃는 것 없음(엽서는 앨범에 쌓이기만 한다) · 금화를 쓰지 않음 · 값은 모두 주입(시계를 읽지 않는다 — 오늘은 today 인자).
// 먼 곳 네 곳(무지개 정원·메아리 동굴·공룡 계곡·달 도서관)은 기억한 낱말 사다리(60·150·300·600)로 열린다 — 한 번 열린 곳은 다시 잠기지 않는다(opened).
// 엽서 장면 컷: 여행 동안 실제로 한 놀이 종류(기능)마다 한 컷 — 엽서 그림이 아이의 실제 학습을 그대로 보여 준다(뽑기 없이 결정적).
// 엽서 목소리: 아이가 엽서 문장을 읽어 녹음 — 기기에만 보관(서버 전송 없음), 같은 곳 첫 녹음과 최근 녹음을 「그때 vs 지금」으로.
// 엽서 낱말: 이 아이가 한 번이라도 기억한 낱말(learnedWords) 중 지금 흐려진 낱말을 먼저, 그다음 장소 주제 낱말 — 실제 기록만, 없으면 장소 기본 낱말.
// 앨범 접기: 저장할 때 오래된 엽서는 한 줄 요약(번호·기념품·날짜·낱말 둘·손님)으로 접는다 — 장수·기념품 수·배지·시장 기념품·손님 스티커는 그대로(줄지 않음).
// 짐 꾸리기: 떠나기 전 동료가 영어로 말한 준비물 둘(곳·방문 순번으로 결정)을 여섯 보기 중 골라 가방에 담는다 — 담은 물건은 여행 이야기 줄에,
// 맞게 챙긴 물건은 엽서 소품·엽서 영어 한 줄에 나온다. 틀리게 담거나 비워도 그대로 떠난다(벌 없음, 엽서 소품만 기본값).
// 집에 남은 손님: 여행 중 GUEST_STEP 걸음부터 다른 동료가 집에 들러 영어 쪽지 한 줄과 엽서 스티커를 두고 간다 — 여행 순번으로 결정(확률 없음), 엽서에 붙어 앨범에 쌓인다. 금화는 없다.

import { availableCompanions, COMPANIONS } from './companions'
import { eul, euro, iga, josa } from './josa'
import { SKILLS, type PlayGrowth, type Skill, learnedCount, thenAndNow } from './growth'

export type PlaceId = 'word-forest' | 'sound-beach' | 'story-castle' | 'letter-mountain' | 'star-sky' | 'song-village'
  | 'rainbow-garden' | 'echo-cave' | 'dino-valley' | 'moon-library'

/** 기념품을 정하는 규칙 — 그 여행에서 가장 많이 한 기능, 또는 반짝 기념품(동료 3단계 이상 + 갈림길 모두) */
export type SouvenirRule = Skill | 'special'
export interface Souvenir { id: string; name: string; en: string; rule: SouvenirRule }

export interface Postcard { en: string; ko: string }
export interface Place {
  id: PlaceId
  name: string
  /** 한 줄 소개 — 어떤 곳인지 */
  intro: string
  /** 처음부터 있던 기념품(옛 엽서·기능 기록이 없는 여행이 가져온다) */
  souvenir: string
  /** 처음부터 있던 기념품의 영어 이름 */
  souvenirEn: string
  /** 이 곳의 기념품 다섯 종(듣기·말하기·읽기·쓰기·반짝 순) — 처음 기념품도 그중 하나 */
  souvenirs: readonly Souvenir[]
  color: string
  /** 동료 단계 1–2: 짧고 쉬운 문장 */
  easy: readonly Postcard[]
  /** 동료 단계 3 이상: 조금 긴 문장 */
  hard: readonly Postcard[]
}

/** 돌아오기까지 필요한 놀이 횟수(걸음 수) */
export const TRIP_LENGTH = 5
/** 출발한 날에서 이만큼 날이 바뀌어야 돌아온다 — 「하룻밤 자고 내일」 */
export const TRIP_NIGHTS = 1
/** 반짝 기념품을 부르는 동료 단계 */
export const SPECIAL_STAGE = 3

const S = (id: string, name: string, en: string, rule: SouvenirRule): Souvenir => ({ id, name, en, rule })

export const PLACES: readonly Place[] = [
  { id: 'word-forest', name: '낱말 숲', intro: '나뭇잎마다 낱말이 적힌 숲', souvenir: '낱말 나뭇잎', souvenirEn: 'a word leaf', color: '#5fbf7a',
    souvenirs: [S('bird-nest', '새 둥지', 'a bird nest', 'listen'), S('grass-whistle', '풀피리', 'a grass whistle', 'speak'), S('word-leaf', '낱말 나뭇잎', 'a word leaf', 'read'), S('twig-pencil', '나뭇가지 연필', 'a twig pencil', 'write'), S('golden-pinecone', '황금 솔방울', 'a golden pinecone', 'special')],
    easy: [
      { en: 'I see a big tree.', ko: '큰 나무가 보여.' },
      { en: 'The leaf is green.', ko: '나뭇잎이 초록색이야.' },
      { en: 'I hear a bird.', ko: '새 소리가 들려.' },
      { en: 'A bug is on the leaf.', ko: '나뭇잎 위에 벌레가 있어.' },
      { en: 'I like this forest.', ko: '나는 이 숲이 좋아.' },
    ],
    hard: [
      { en: 'I found a word on every leaf.', ko: '나뭇잎마다 낱말을 찾았어.' },
      { en: 'A little bird sang in the forest.', ko: '작은 새가 숲에서 노래했어.' },
      { en: 'I sat under a tall tree and read words.', ko: '키 큰 나무 아래 앉아서 낱말을 읽었어.' },
      { en: 'A squirrel showed me its favorite word.', ko: '다람쥐가 제일 좋아하는 낱말을 보여 줬어.' },
      { en: 'The leaves danced when the wind blew.', ko: '바람이 불자 나뭇잎들이 춤을 췄어.' },
    ] },
  { id: 'sound-beach', name: '소리 바닷가', intro: '파도가 영어 소리를 들려주는 바닷가', souvenir: '소리 조개껍데기', souvenirEn: 'a sound shell', color: '#4fb3e8',
    souvenirs: [S('sound-shell', '소리 조개껍데기', 'a sound shell', 'listen'), S('conch-horn', '소라 나팔', 'a conch horn', 'speak'), S('message-bottle', '편지 병', 'a message bottle', 'read'), S('gull-feather', '갈매기 깃털 펜', 'a feather pen', 'write'), S('shiny-pearl', '반짝 진주', 'a shiny pearl', 'special')],
    easy: [
      { en: 'I like the sea.', ko: '나는 바다가 좋아.' },
      { en: 'The sand is warm.', ko: '모래가 따뜻해.' },
      { en: 'I see a crab.', ko: '게가 보여.' },
      { en: 'The water is blue.', ko: '물이 파래.' },
      { en: 'I made a sand castle.', ko: '모래성을 만들었어.' },
    ],
    hard: [
      { en: 'I can hear the waves say hello.', ko: '파도가 안녕 하는 소리가 들려.' },
      { en: 'I put a shell to my ear.', ko: '조개껍데기를 귀에 대 봤어.' },
      { en: 'A crab walked sideways next to me.', ko: '게가 내 옆에서 옆으로 걸어갔어.' },
      { en: 'I found a pink shell in the sand.', ko: '모래 속에서 분홍 조개껍데기를 찾았어.' },
      { en: 'The sun went down over the sea.', ko: '해가 바다 너머로 졌어.' },
    ] },
  { id: 'story-castle', name: '이야기 성', intro: '방마다 이야기책이 가득한 성', souvenir: '작은 열쇠', souvenirEn: 'a tiny key', color: '#b08cff',
    souvenirs: [S('music-box', '오르골', 'a music box', 'listen'), S('hand-puppet', '손 인형', 'a hand puppet', 'speak'), S('tiny-key', '작은 열쇠', 'a tiny key', 'read'), S('wax-seal', '편지 도장', 'a wax seal', 'write'), S('dragon-scale', '용의 비늘', 'a dragon scale', 'special')],
    easy: [
      { en: 'The castle is tall.', ko: '성이 높아.' },
      { en: 'I read a book.', ko: '책을 읽었어.' },
      { en: 'I see a big door.', ko: '큰 문이 보여.' },
      { en: 'The room is full of books.', ko: '방에 책이 가득해.' },
      { en: 'The queen is kind.', ko: '여왕님은 친절해.' },
    ],
    hard: [
      { en: 'I opened a door with a tiny key.', ko: '작은 열쇠로 문을 열었어.' },
      { en: 'The king told me a funny story.', ko: '왕이 재미있는 이야기를 해 줬어.' },
      { en: 'Every room had a different story.', ko: '방마다 다른 이야기가 있었어.' },
      { en: 'A friendly dragon lives in the tower.', ko: '친절한 용이 탑에 살아.' },
      { en: 'I read a story about a brave cat.', ko: '용감한 고양이 이야기를 읽었어.' },
    ] },
  { id: 'letter-mountain', name: '글자 산', intro: '돌마다 알파벳이 새겨진 산', souvenir: '알파벳 돌', souvenirEn: 'an alphabet stone', color: '#e0a526',
    souvenirs: [S('wind-chime', '바람 풍경', 'a wind chime', 'listen'), S('summit-flag', '꼭대기 깃발', 'a summit flag', 'speak'), S('trail-map', '산길 지도', 'a trail map', 'read'), S('alphabet-stone', '알파벳 돌', 'an alphabet stone', 'write'), S('snow-crystal', '눈꽃 수정', 'a snow crystal', 'special')],
    easy: [
      { en: 'The hill is high.', ko: '언덕이 높아.' },
      { en: 'I see the letter A.', ko: 'A 글자가 보여.' },
      { en: 'I see a big rock.', ko: '큰 바위가 보여.' },
      { en: 'It is cold up here.', ko: '여기 위는 추워.' },
      { en: 'I can see far away.', ko: '멀리까지 보여.' },
    ],
    hard: [
      { en: 'I climbed to the top today.', ko: '오늘 꼭대기까지 올라갔어.' },
      { en: 'I wrote my name on a stone.', ko: '돌에 내 이름을 썼어.' },
      { en: 'Every stone had a letter on it.', ko: '돌마다 글자가 하나씩 있었어.' },
      { en: 'I made the word CAT with three stones.', ko: '돌 세 개로 CAT이라는 낱말을 만들었어.' },
      { en: 'The clouds were below my feet.', ko: '구름이 내 발아래에 있었어.' },
    ] },
  { id: 'star-sky', name: '별빛 하늘', intro: '밤마다 별이 반짝이는 하늘 섬', souvenir: '별 조각', souvenirEn: 'a star piece', color: '#5b6fe0',
    souvenirs: [S('firefly-jar', '반딧불 병', 'a firefly jar', 'listen'), S('moon-balloon', '달 풍선', 'a moon balloon', 'speak'), S('star-piece', '별 조각', 'a star piece', 'read'), S('star-chart', '별자리 카드', 'a star chart', 'write'), S('rainbow-comet', '무지개 혜성', 'a rainbow comet', 'special')],
    easy: [
      { en: 'The moon is bright.', ko: '달이 밝아.' },
      { en: 'I see a star.', ko: '별이 보여.' },
      { en: 'The sky is dark.', ko: '하늘이 깜깜해.' },
      { en: 'I can fly here.', ko: '여기서는 날 수 있어.' },
      { en: 'Good night, stars!', ko: '잘 자, 별들아!' },
    ],
    hard: [
      { en: 'I made a wish on a falling star.', ko: '별똥별에 소원을 빌었어.' },
      { en: 'The stars look like tiny lights.', ko: '별들이 작은 불빛 같아.' },
      { en: 'I counted ten stars before I fell asleep.', ko: '잠들기 전에 별을 열 개 셌어.' },
      { en: 'A star told me a secret word.', ko: '별이 비밀 낱말 하나를 알려 줬어.' },
      { en: 'I rode a cloud across the night sky.', ko: '구름을 타고 밤하늘을 건넜어.' },
    ] },
  { id: 'song-village', name: '노래 마을', intro: '모두가 영어 노래를 부르는 마을', souvenir: '작은 종', souvenirEn: 'a little bell', color: '#ff8f6b',
    souvenirs: [S('little-bell', '작은 종', 'a little bell', 'listen'), S('little-mic', '작은 마이크', 'a little microphone', 'speak'), S('song-book', '노래책', 'a songbook', 'read'), S('note-stamp', '음표 도장', 'a music note stamp', 'write'), S('golden-trumpet', '황금 트럼펫', 'a golden trumpet', 'special')],
    easy: [
      { en: 'I can sing.', ko: '나는 노래할 수 있어.' },
      { en: 'We clap our hands.', ko: '우리는 손뼉을 쳐.' },
      { en: 'I hear a drum.', ko: '북소리가 들려.' },
      { en: 'The music is fun.', ko: '음악이 재미있어.' },
      { en: 'We sing together.', ko: '우리는 함께 노래해.' },
    ],
    hard: [
      { en: 'Everyone danced to a happy song.', ko: '모두 신나는 노래에 맞춰 춤췄어.' },
      { en: 'I learned a new song with friends.', ko: '친구들과 새 노래를 배웠어.' },
      { en: 'A little bell rang at the end of the song.', ko: '노래 끝에 작은 종이 울렸어.' },
      { en: 'The children sang the ABC song with me.', ko: '아이들이 나와 함께 ABC 노래를 불렀어.' },
      { en: 'I played the drum, and everyone clapped.', ko: '내가 북을 치자 모두 박수를 쳤어.' },
    ] },
  /* 먼 곳 — 기억한 낱말 사다리로 열린다(PLACE_UNLOCKS) */
  { id: 'rainbow-garden', name: '무지개 정원', intro: '꽃마다 색깔 이름이 피어나는 정원', souvenir: '씨앗 봉투', souvenirEn: 'a seed packet', color: '#ef6f9a',
    souvenirs: [S('bellflower', '초롱꽃', 'a bellflower', 'listen'), S('morning-glory', '나팔꽃', 'a morning glory', 'speak'), S('seed-packet', '씨앗 봉투', 'a seed packet', 'read'), S('paintbrush', '물감 붓', 'a paintbrush', 'write'), S('rainbow-rose', '무지개 장미', 'a rainbow rose', 'special')],
    easy: [
      { en: 'The flower is red.', ko: '꽃이 빨개.' },
      { en: 'I see a bee.', ko: '벌이 보여.' },
      { en: 'I smell a rose.', ko: '장미 냄새를 맡아.' },
      { en: 'The grass is soft.', ko: '풀이 부드러워.' },
      { en: 'I water the flowers.', ko: '꽃에 물을 줘.' },
    ],
    hard: [
      { en: 'I found a flower in every color.', ko: '색깔마다 꽃을 하나씩 찾았어.' },
      { en: 'A bee flew from flower to flower.', ko: '벌이 이 꽃 저 꽃으로 날아다녔어.' },
      { en: 'I planted a seed and watered it.', ko: '씨앗을 심고 물을 줬어.' },
      { en: 'A butterfly landed on my hand.', ko: '나비가 내 손에 앉았어.' },
      { en: 'The garden smelled sweet after the rain.', ko: '비가 온 뒤 정원에서 달콤한 냄새가 났어.' },
    ] },
  { id: 'echo-cave', name: '메아리 동굴', intro: '말하면 메아리가 영어로 대답하는 동굴', souvenir: '메아리 돌', souvenirEn: 'an echo stone', color: '#2fa39a',
    souvenirs: [S('echo-stone', '메아리 돌', 'an echo stone', 'listen'), S('cave-drum', '동굴 북', 'a cave drum', 'speak'), S('glow-map', '빛나는 지도', 'a glowing map', 'read'), S('chalk-stick', '분필', 'a piece of chalk', 'write'), S('crystal-gem', '수정 보석', 'a crystal gem', 'special')],
    easy: [
      { en: 'It is dark here.', ko: '여기는 깜깜해.' },
      { en: 'I hear my voice.', ko: '내 목소리가 들려.' },
      { en: 'I see a bat.', ko: '박쥐가 보여.' },
      { en: 'Hello, hello, hello!', ko: '안녕, 안녕, 안녕!' },
      { en: 'The rocks are wet.', ko: '바위가 젖어 있어.' },
    ],
    hard: [
      { en: 'I said hello, and the cave said it back.', ko: '내가 안녕 하자 동굴이 따라 말했어.' },
      { en: 'Shiny crystals grew on the walls.', ko: '벽에 반짝이는 수정이 자라 있었어.' },
      { en: 'A sleepy bat hung upside down.', ko: '졸린 박쥐가 거꾸로 매달려 있었어.' },
      { en: 'I drew a map on the wall with chalk.', ko: '분필로 벽에 지도를 그렸어.' },
      { en: 'My lantern lit up a long tunnel.', ko: '내 등불이 긴 굴을 밝혔어.' },
    ] },
  { id: 'dino-valley', name: '공룡 계곡', intro: '착한 공룡들이 영어 이름을 알려 주는 계곡', souvenir: '화석', souvenirEn: 'a fossil', color: '#d98a3a',
    souvenirs: [S('bone-whistle', '뼈 피리', 'a bone whistle', 'listen'), S('dino-mask', '공룡 가면', 'a dino mask', 'speak'), S('fossil', '화석', 'a fossil', 'read'), S('footprint-stamp', '발자국 도장', 'a footprint stamp', 'write'), S('golden-egg', '황금 알', 'a golden egg', 'special')],
    easy: [
      { en: 'The dinosaur is big.', ko: '공룡이 커.' },
      { en: 'I see a long neck.', ko: '긴 목이 보여.' },
      { en: 'The egg is round.', ko: '알이 동그래.' },
      { en: 'I found a bone.', ko: '뼈를 찾았어.' },
      { en: 'The dinosaur is my friend.', ko: '공룡은 내 친구야.' },
    ],
    hard: [
      { en: 'A baby dinosaur came out of an egg.', ko: '아기 공룡이 알에서 나왔어.' },
      { en: 'I walked in giant footprints.', ko: '커다란 발자국을 따라 걸었어.' },
      { en: 'A tall dinosaur ate leaves from the treetop.', ko: '키 큰 공룡이 나무 꼭대기 잎을 먹었어.' },
      { en: 'I found a fossil in a rock.', ko: '바위 속에서 화석을 찾았어.' },
      { en: 'The old volcano was quiet and sleepy.', ko: '오래된 화산은 조용하고 졸려 보였어.' },
    ] },
  { id: 'moon-library', name: '달 도서관', intro: '달 위에 세상의 책이 모두 모인 도서관', souvenir: '달 책', souvenirEn: 'a moon book', color: '#3f6fc4',
    souvenirs: [S('moon-radio', '달 라디오', 'a moon radio', 'listen'), S('tin-phone', '깡통 전화기', 'a tin can phone', 'speak'), S('moon-book', '달 책', 'a moon book', 'read'), S('comet-pen', '혜성 펜', 'a comet pen', 'write'), S('golden-bookmark', '황금 책갈피', 'a golden bookmark', 'special')],
    easy: [
      { en: 'The moon is quiet.', ko: '달은 조용해.' },
      { en: 'I read a big book.', ko: '큰 책을 읽었어.' },
      { en: 'I float in the air.', ko: '나는 공중에 둥둥 떠 있어.' },
      { en: 'I can see the Earth.', ko: '지구가 보여.' },
      { en: 'The books are very old.', ko: '책들이 아주 오래됐어.' },
    ],
    hard: [
      { en: 'Every book here tells a different story.', ko: '여기 있는 책은 저마다 다른 이야기를 들려줘.' },
      { en: 'I read a book while I floated.', ko: '둥둥 떠서 책을 읽었어.' },
      { en: 'I could see the blue Earth from the window.', ko: '창밖으로 파란 지구가 보였어.' },
      { en: 'The librarian was a kind old robot.', ko: '사서는 친절한 할아버지 로봇이었어.' },
      { en: 'I wrote my own story and put it on a shelf.', ko: '내 이야기를 써서 책꽂이에 꽂았어.' },
    ] },
]

/**
 * 사진 엽서 바탕 — 이미 있는 장면 원화(public/kids/scene). band는 아래 띠 그림이라 하늘색 위에 깐다.
 * 2026-12-14 장소마다 전용 장면 원화(ChatGPT, public/kids/scene/place-*.webp)를 둔다 — art:true 면 원화가 이미 그 곳이라
 *   자체 SVG 풍경·랜드마크를 겹치지 않는다(겹치면 성이 두 채가 된다).
 * dark: 바탕 원화가 이미 밤이면 밤 색조를 다시 덧입히지 않는다.
 */
export interface PlaceScene { src: string; sky: string; fit: 'cover' | 'band'; dark?: boolean; art?: boolean }
export const PLACE_SCENES: Readonly<Record<PlaceId, PlaceScene>> = {
  'word-forest': { src: '/kids/scene/place-word-forest.webp', sky: '#5ec8f2', fit: 'cover', art: true },
  'sound-beach': { src: '/kids/scene/place-sound-beach.webp', sky: '#5ec8f2', fit: 'cover', art: true },
  'story-castle': { src: '/kids/scene/place-story-castle.webp', sky: '#cfe4ff', fit: 'cover', art: true },
  'letter-mountain': { src: '/kids/scene/place-letter-mountain.webp', sky: '#ffe7ad', fit: 'cover', art: true },
  'star-sky': { src: '/kids/scene/place-star-sky.webp', sky: '#2c2a4a', fit: 'cover', dark: true, art: true },
  'song-village': { src: '/kids/scene/place-song-village.webp', sky: '#ffd8c2', fit: 'cover', art: true },
  'rainbow-garden': { src: '/kids/scene/place-rainbow-garden.webp', sky: '#8fd8f4', fit: 'cover', art: true },
  'echo-cave': { src: '/kids/scene/place-echo-cave.webp', sky: '#a9bccb', fit: 'cover', art: true },
  'dino-valley': { src: '/kids/scene/place-dino-valley.webp', sky: '#ffdca6', fit: 'cover', art: true },
  'moon-library': { src: '/kids/scene/place-moon-library.webp', sky: '#2c2a4a', fit: 'cover', dark: true, art: true },
}

/** 엽서 구도 — 동료 자리·기분 표시·소품·시간대(아침·노을·밤 색조). 같은 곳을 다시 가면 다음 구도로(결정적). */
export type ShotPose = 'left' | 'center' | 'right'
export type ShotMood = 'smile' | 'wow' | 'sing' | 'sleepy' | 'heart'
export type ShotProp = 'backpack' | 'camera' | 'lantern' | 'umbrella' | 'kite' | 'map' | 'flag' | 'balloon'
export type ShotTime = 'morning' | 'sunset' | 'night'
export interface PostcardShot { pose: ShotPose; mood: ShotMood; prop: ShotProp; time: ShotTime }
const shot = (pose: ShotPose, mood: ShotMood, prop: ShotProp, time: ShotTime): PostcardShot => ({ pose, mood, prop, time })
export const PLACE_SHOTS: Readonly<Record<PlaceId, readonly PostcardShot[]>> = {
  'word-forest': [shot('left', 'smile', 'backpack', 'morning'), shot('right', 'wow', 'camera', 'sunset'), shot('center', 'sleepy', 'lantern', 'night')],
  'sound-beach': [shot('left', 'heart', 'umbrella', 'morning'), shot('right', 'wow', 'kite', 'sunset'), shot('center', 'sing', 'lantern', 'night')],
  'story-castle': [shot('center', 'wow', 'map', 'morning'), shot('left', 'smile', 'lantern', 'night'), shot('right', 'heart', 'flag', 'sunset')],
  'letter-mountain': [shot('right', 'wow', 'flag', 'morning'), shot('left', 'smile', 'map', 'sunset'), shot('center', 'sleepy', 'lantern', 'night')],
  'star-sky': [shot('center', 'wow', 'lantern', 'night'), shot('left', 'heart', 'balloon', 'sunset'), shot('right', 'sleepy', 'camera', 'night')],
  'song-village': [shot('left', 'sing', 'balloon', 'morning'), shot('right', 'heart', 'kite', 'sunset'), shot('center', 'sing', 'lantern', 'night')],
  'rainbow-garden': [shot('left', 'heart', 'umbrella', 'morning'), shot('right', 'smile', 'camera', 'sunset'), shot('center', 'wow', 'balloon', 'morning')],
  'echo-cave': [shot('center', 'wow', 'lantern', 'night'), shot('left', 'sing', 'map', 'morning'), shot('right', 'sleepy', 'lantern', 'sunset')],
  'dino-valley': [shot('right', 'wow', 'backpack', 'morning'), shot('left', 'smile', 'camera', 'sunset'), shot('center', 'heart', 'flag', 'morning')],
  'moon-library': [shot('center', 'wow', 'lantern', 'night'), shot('left', 'smile', 'map', 'night'), shot('right', 'sleepy', 'balloon', 'sunset')],
}

/**
 * 이 엽서의 구도 — 같은 곳 몇 번째 엽서인지(앨범 순번 n 기준)로 고른다. 앨범에 없는 카드는 첫 구도.
 * 짐 꾸리기에서 동료가 말한 준비물을 맞게 챙겼으면(card.packed) 그 첫 물건이 엽서 소품이 된다 — 못 챙겼으면 구도 기본 소품(packed: false).
 */
export function postcardShot(card: Pick<AlbumCard, 'place' | 'n' | 'packed'>, album: readonly Pick<AlbumCard, 'place' | 'n'>[]): PostcardShot & { index: number; packed: boolean } {
  const shots = PLACE_SHOTS[card.place] ?? PLACE_SHOTS['word-forest']
  const visit = album.filter(item => item.place === card.place && item.n < card.n).length
  const index = visit % shots.length
  const own = cleanPacked(card.packed)[0]
  return own ? { ...shots[index], prop: own, index, packed: true } : { ...shots[index], index, packed: false }
}

/* ── 짐 꾸리기 — 출발 전에 동료가 영어로 말한 준비물 둘을 여섯 개 중 골라 가방에 담는다(틀려도 출발, 벌 없음) ── */

/** 가방에 담을 수 있는 물건 — 엽서 소품 그림(ShotPropArt)을 그대로 쓴다. 가방(backpack)은 담는 그릇이라 빠진다. */
export type PackItem = Exclude<ShotProp, 'backpack'>
export interface PackThing { id: PackItem; name: string; en: string; use: string }
export const PACK_ITEMS: readonly PackThing[] = [
  { id: 'umbrella', name: '우산', en: 'umbrella', use: '비를 피했어요' },
  { id: 'camera', name: '사진기', en: 'camera', use: '사진을 찍었어요' },
  { id: 'lantern', name: '등불', en: 'lantern', use: '어두운 길을 밝혔어요' },
  { id: 'kite', name: '연', en: 'kite', use: '바람에 날렸어요' },
  { id: 'map', name: '지도', en: 'map', use: '보고 길을 찾았어요' },
  { id: 'flag', name: '깃발', en: 'flag', use: '언덕 위에 꽂았어요' },
  { id: 'balloon', name: '풍선', en: 'balloon', use: '하늘 높이 띄웠어요' },
]
const PACK_IDS: readonly PackItem[] = PACK_ITEMS.map(item => item.id)
/** 가방 칸 수 = 동료가 말하는 준비물 수 */
export const PACK_SLOTS = 2
/** 고르는 보기 수 */
export const PACK_OPTIONS = 6
/** 곳마다 어울리는 준비물 셋 — 같은 곳을 다시 가면 그중 다른 두 개(방문 순번으로 결정, 뽑기 없음) */
export const PACK_NEEDS: Readonly<Record<PlaceId, readonly [PackItem, PackItem, PackItem]>> = {
  'word-forest': ['camera', 'map', 'lantern'],
  'sound-beach': ['umbrella', 'kite', 'camera'],
  'story-castle': ['map', 'lantern', 'flag'],
  'letter-mountain': ['flag', 'map', 'lantern'],
  'star-sky': ['lantern', 'balloon', 'camera'],
  'song-village': ['balloon', 'kite', 'flag'],
  'rainbow-garden': ['umbrella', 'camera', 'balloon'],
  'echo-cave': ['lantern', 'map', 'camera'],
  'dino-valley': ['camera', 'map', 'flag'],
  'moon-library': ['lantern', 'map', 'balloon'],
}
export function packThing(id: PackItem): PackThing { return PACK_ITEMS.find(item => item.id === id) ?? PACK_ITEMS[0] }

export interface PackList { need: PackItem[]; options: PackItem[]; en: string; ko: string }
/**
 * 이 곳 n번째 여행(같은 곳 앞선 엽서 수)의 준비물 — 동료가 영어로 말하는 두 개와 여섯 보기(결정적).
 * 보기 여섯 = 준비물 둘 + 다른 물건 넷, 자리는 곳·순번으로 정해진다.
 */
export function packList(place: PlaceId, n: number): PackList {
  const pool = PACK_NEEDS[place] ?? PACK_NEEDS['word-forest']
  const k = ((Math.floor(Number.isFinite(n) ? n : 0) % pool.length) + pool.length) % pool.length
  const need: PackItem[] = [pool[k], pool[(k + 1) % pool.length]]
  const h = seed(`pack:${place}:${k}`)
  const others = rotate(PACK_IDS.filter(id => !need.includes(id)), h).slice(0, PACK_OPTIONS - PACK_SLOTS)
  const options = [...need, ...others].sort((a, b) => seed(`pack:${place}:${k}:${a}`) - seed(`pack:${place}:${k}:${b}`))
  const [a, b] = need.map(packThing)
  return { need, options, en: `Take your ${a.en} and your ${b.en}!`, ko: `${a.name}${josa(a.name, '과', '와')} ${eul(b.name)} 챙겨 가자!` }
}

/** 가방 정리 — 아는 물건만, 겹치지 않게, 칸 수까지 */
function cleanPacked(raw: unknown): PackItem[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter((id): id is PackItem => typeof id === 'string' && (PACK_IDS as readonly string[]).includes(id)))].slice(0, PACK_SLOTS)
}

/** 이 여행에서 동료가 말한 준비물 중 맞게 챙긴 것(챙긴 순서) — 엽서 소품·엽서 이야기 줄에 쓴다 */
export function packedRight(trip: Pick<Trip, 'place' | 'packed'>, visits: number): PackItem[] {
  const need = packList(trip.place, visits).need
  return cleanPacked(trip.packed).filter(id => need.includes(id))
}

/** 엽서 이야기 한 줄 — 맞게 챙긴 준비물을 여행에서 썼다(영어). 챙긴 것이 없으면 null. */
export function postcardPackLine(card: Pick<AlbumCard, 'packed'>): { en: string; ko: string } | null {
  const items = cleanPacked(card.packed).map(packThing)
  if (!items.length) return null
  const en = items.length > 1 ? `I used my ${items[0].en} and my ${items[1].en}.` : `I used my ${items[0].en}.`
  const ko = items.length > 1 ? `${items[0].name}${josa(items[0].name, '과', '와')} ${eul(items[1].name)} 챙겨 가서 잘 썼어.` : `${eul(items[0].name)} 챙겨 가서 잘 썼어.`
  return { en, ko }
}

/** 갈림길 선택 — 걸음(1~TRIP_LENGTH)마다 0 또는 1. 아직 고르지 않은 걸음은 null. */
export type PathChoice = 0 | 1 | null
export interface Trip {
  place: PlaceId; companionId: string; stage: number; startDays: number; startPlays: number; choices?: PathChoice[]
  /** 출발한 날(일 번호, 주입된 today). 옛 여행에는 없다 — 없으면 날짜 조건 없이 놀이 5번이면 돌아온다. */
  startDay?: number
  /** 출발할 때 기능별 누적 놀이 수 — 여행 동안 가장 많이 한 기능을 센다. 옛 여행에는 없다(처음 기념품). */
  startSkills?: Record<Skill, number>
  /** 짐 꾸리기에서 가방에 담은 물건(담은 순서, 최대 PACK_SLOTS) — 여행 이야기 줄에 나온다. 빈 가방으로 떠나면 [], 짐 꾸리기 전 옛 여행에는 없다. */
  packed?: PackItem[]
}
export interface AlbumCard {
  place: PlaceId; companionId: string; souvenir: string; en: string; ko: string; n: number
  /** 가져온 기념품 종류(그 곳 souvenirs 의 id). 옛 카드에는 없다 — 처음 기념품으로 읽는다. */
  souvenirId?: string
  /** 이 여행에서 가장 많이 한 기능(기념품을 정한 기록). 옛 카드·기록 없는 여행에는 없다. */
  skill?: Skill
  /** 고른 길에서 덧붙은 한 문장(없으면 갈림길을 고르지 않은 여행) */
  pathEn?: string; pathKo?: string
  /** 고른 길 스티커(길 이름) */
  stickers?: string[]
  /** 떠날 때 동료 단계(1~5) — 사진 엽서의 동료 그림. 예전 카드에는 없다. */
  stage?: number
  /** 이 여행 동안 기능별로 실제로 한 놀이 수(0인 기능은 빠진다) — 엽서 장면 컷. 옛 카드에는 없다. */
  plays?: Partial<Record<Skill, number>>
  /** 엽서를 받은 날(일 번호, 주입된 today). 옛 카드·날짜를 모른 채 받은 카드에는 없다. */
  day?: number
  /** 엽서에 적어 온 낱말(소문자) — 앞의 mine 개는 이 아이의 기억 낱말, 나머지는 장소 기본 낱말. 옛 카드에는 없다. */
  words?: string[]
  /** words 앞쪽 중 이 아이의 실제 기억 기록에서 온 낱말 수 */
  mine?: number
  /** words 앞쪽 중 지금 흐려진(다시 만날) 낱말 수 — 늘 mine 이하 */
  faded?: number
  /** 짐 꾸리기에서 동료가 말한 준비물을 맞게 챙긴 것 — 첫 물건이 엽서 소품, 엽서 이야기 줄(postcardPackLine). 옛 카드·못 챙긴 여행에는 없다. */
  packed?: PackItem[]
  /** 여행 중 집에 들른 손님(동료 id) — 쪽지·스티커는 엽서 번호 n 으로 정해진다(cardGuest). 옛 카드에는 없다. */
  guest?: string
  /** 저장 때 접힌 오래된 엽서 — 요약(곳·기념품·날짜·낱말·손님)만 남아 있다. 장수·기념품 수는 그대로 센다. */
  folded?: true
}

/** 갈림길에 나오는 길 — 어느 쪽도 손해가 없다(같은 엽서·같은 기념품 + 길마다 다른 한 문장·스티커). */
export interface TrailPath { id: string; name: string; sticker: string; en: string; ko: string }
export const TRAILS: readonly TrailPath[] = [
  { id: 'brook', name: '반짝이는 개울', sticker: '물방울 스티커', en: 'The water was cold and shiny.', ko: '물이 차갑고 반짝였어.' },
  { id: 'hill', name: '바람 부는 언덕', sticker: '바람개비 스티커', en: 'The wind blew my hair.', ko: '바람이 내 머리카락을 날렸어.' },
  { id: 'bridge', name: '흔들 다리', sticker: '다리 스티커', en: 'I walked across a long bridge.', ko: '긴 다리를 건너갔어.' },
  { id: 'meadow', name: '꽃 핀 들판', sticker: '꽃 스티커', en: 'I smelled pretty flowers.', ko: '예쁜 꽃 냄새를 맡았어.' },
  { id: 'cave', name: '반딧불 동굴', sticker: '반딧불 스티커', en: 'Little lights danced in the cave.', ko: '동굴에서 작은 불빛들이 춤췄어.' },
  { id: 'lake', name: '거울 호수', sticker: '오리 스티커', en: 'A duck said hello to me.', ko: '오리가 나에게 인사했어.' },
  { id: 'orchard', name: '사과 과수원', sticker: '사과 스티커', en: 'I picked a red apple.', ko: '빨간 사과를 하나 땄어.' },
  { id: 'rainbow', name: '무지개 길', sticker: '무지개 스티커', en: 'I saw a rainbow after the rain.', ko: '비가 온 뒤 무지개를 봤어.' },
]

/** 작은 결정적 해시 — 같은 곳·같은 걸음이면 늘 같은 값 */
function seed(text: string): number {
  let h = 7
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0
  return h
}

/** 이 곳·이 걸음(1~TRIP_LENGTH)의 갈림길 두 갈래 — 결정적이고 서로 다르다. */
export function forkAt(place: PlaceId, step: number): [TrailPath, TrailPath] {
  const h = seed(`${place}:${step}`)
  const a = h % TRAILS.length
  const b = (a + 1 + ((h >>> 8) % (TRAILS.length - 1))) % TRAILS.length
  return [TRAILS[a], TRAILS[b]]
}

/** 지금 골라야 할 갈림길 걸음(1~progress 중 아직 안 고른 첫 걸음), 없으면 null */
export function pendingFork(trip: Trip, progress: number): number | null {
  for (let step = 1; step <= Math.min(progress, TRIP_LENGTH); step++) {
    const choice = trip.choices?.[step - 1]
    if (choice !== 0 && choice !== 1) return step
  }
  return null
}

/** 길 고르기 — 이미 고른 걸음은 바꾸지 않는다. 고르지 않아도 여행은 그대로 돌아온다(잃는 것 없음). */
export function chooseFork(state: TripState, step: number, choice: 0 | 1): TripState {
  const trip = state.trip
  if (!trip || !Number.isInteger(step) || step < 1 || step > TRIP_LENGTH || (choice !== 0 && choice !== 1)) return state
  const choices: PathChoice[] = Array.from({ length: TRIP_LENGTH }, (_, i) => trip.choices?.[i] ?? null)
  if (choices[step - 1] !== null) return state
  choices[step - 1] = choice
  return { ...state, trip: { ...trip, choices } }
}

/** 고른 길 목록(걸음 순) */
export function chosenTrails(trip: Trip): TrailPath[] {
  const out: TrailPath[] = []
  ;(trip.choices ?? []).forEach((choice, i) => { if (choice === 0 || choice === 1) out.push(forkAt(trip.place, i + 1)[choice]) })
  return out
}

const STORY: readonly ((who: string, place: string) => string)[] = [
  (who, place) => `${iga(who)} 가방을 메고 ${euro(place)} 출발했어요`,
  (who) => `${iga(who)} 다리를 건넜어요`,
  (who) => `${iga(who)} 나무 그늘에서 쉬며 물을 마셨어요`,
  (who) => `${iga(who)} 길에서 새 친구를 만났어요`,
  (who, place) => `${iga(who)} 저 멀리 ${eul(place)} 보았어요`,
  (who, place) => `${iga(who)} ${place}에 도착했어요`,
]

/** 가방에서 꺼내 쓰는 걸음 — 첫 물건은 2걸음, 둘째 물건은 4걸음(결정적) */
export const PACK_STEPS: readonly number[] = [2, 4]

/**
 * 걸음(0~TRIP_LENGTH)마다 짧은 이야기 한 줄 — 곳과 걸음으로 결정적으로 고른다.
 * 가방에 담은 물건(packed)이 있으면 PACK_STEPS 걸음에 그 물건을 꺼내 쓰는 줄이 나온다(맞게 챙겼든 아니든 — 벌 없음).
 */
export function storyLine(place: PlaceId, step: number, who: string, packed: readonly PackItem[] = []): string {
  const s = Math.max(0, Math.min(TRIP_LENGTH, Math.floor(step)))
  const name = placeOf(place).name
  if (s === 0) return STORY[0](who, name)
  if (s >= TRIP_LENGTH) return STORY[STORY.length - 1](who, name)
  const bag = cleanPacked(packed)
  const used = bag[PACK_STEPS.indexOf(s)]
  if (used) { const thing = packThing(used); return `${iga(who)} 가방에서 ${eul(thing.name)} 꺼내 ${thing.use}` }
  const middle = STORY.slice(1, -1)
  return middle[(seed(place) + s) % middle.length](who, name)
}
export interface TripState {
  trip: Trip | null; album: AlbumCard[]
  /** 한 번 열린 곳(처음부터 열린 곳 제외) — 성장 기록이 어떤 이유로 낮게 와도 다시 잠그지 않는다. 옛 저장값에는 없다. */
  opened?: PlaceId[]
}

export const EMPTY_TRIP: TripState = { trip: null, album: [] }

/** 지금까지 논 횟수(네 기능 누적) */
export function totalPlays(growth: PlayGrowth): number {
  return Object.values(growth.skills).reduce((sum, item) => sum + item.total, 0)
}

/** 떠난 뒤 늘어난 논 날·놀이 횟수 중 큰 쪽(0~TRIP_LENGTH). 기록이 줄어도 음수가 되지 않는다. */
export function tripProgress(trip: Trip, growth: PlayGrowth): number {
  const days = (growth.playDays ?? 0) - trip.startDays
  const plays = totalPlays(growth) - trip.startPlays
  return Math.max(0, Math.min(TRIP_LENGTH, Math.max(days, plays)))
}

/** 돌아오는 날(일 번호) — 출발 다음 날. 옛 여행(출발 날 기록 없음)은 null: 날짜 조건 없이 걸음만 채우면 돌아온다. */
export function tripReturnDay(trip: Trip): number | null {
  return Number.isFinite(trip.startDay) ? Number(trip.startDay) + TRIP_NIGHTS : null
}

/** 돌아오기까지 기다릴 날 수(0이면 날짜 조건 충족). today 를 모르면(시계 전) 하룻밤 남은 것으로 본다. */
export function tripWaitDays(trip: Trip, today: number | null): number {
  const back = tripReturnDay(trip)
  if (back === null) return 0
  if (today === null || !Number.isFinite(today)) return TRIP_NIGHTS
  return Math.max(0, back - Math.floor(today))
}

/** 돌아왔는가 — 놀이 5번과 출발 다음 날 중 늦게 충족되는 쪽 기준. 옛 여행은 놀이(걸음)만 본다. */
export function tripDone(trip: Trip, growth: PlayGrowth, today: number | null): boolean {
  return tripProgress(trip, growth) >= TRIP_LENGTH && tripWaitDays(trip, today) === 0
}

export function placeOf(id: PlaceId): Place { return PLACES.find(place => place.id === id) ?? PLACES[0] }

function skillTotals(growth: PlayGrowth): Record<Skill, number> {
  return Object.fromEntries(SKILLS.map(skill => [skill, growth.skills[skill]?.total ?? 0])) as Record<Skill, number>
}

/**
 * 떠나기 — 이미 여행 중이면 그대로 둔다(덮어써서 잃지 않는다). today 는 주입된 오늘(일 번호).
 * packed: 짐 꾸리기에서 가방에 담은 물건 — 틀리게 담았거나 비어 있어도 그대로 떠난다(벌 없음). 짐을 꾸렸으면 빈 가방도 [] 로 남는다(짐 꾸리기 전 여행과 구별).
 */
export function startTrip(state: TripState, place: PlaceId, companionId: string, stage: number, growth: PlayGrowth, today: number, packed?: readonly PackItem[]): TripState {
  if (state.trip || !PLACES.some(item => item.id === place) || !Number.isFinite(today)) return state
  const trip: Trip = { place, companionId, stage, startDays: growth.playDays ?? 0, startPlays: totalPlays(growth), startDay: Math.floor(today), startSkills: skillTotals(growth) }
  if (packed) trip.packed = cleanPacked(packed)
  return { ...state, trip }
}

/** 이 곳에 앞서 다녀온 엽서 수 — 짐 꾸리기 준비물(packList)의 순번. 떠날 때와 돌아올 때 같은 값(여행 중에는 앨범이 늘지 않는다). */
export function placeVisits(album: readonly Pick<AlbumCard, 'place'>[], place: PlaceId): number {
  return album.filter(card => card.place === place).length
}

/* ── 집에 남은 손님 — 여행 중(GUEST_STEP 걸음부터) 다른 동료가 집에 들러 영어 쪽지 한 줄과 엽서 스티커를 두고 간다 ── */

/** 손님이 다녀가는 걸음 */
export const GUEST_STEP = 2
export interface GuestNote { en: string; ko: string }
export const GUEST_NOTES: readonly GuestNote[] = [
  { en: 'I came to say hi!', ko: '안녕 하러 왔어!' },
  { en: 'I watered your flowers.', ko: '네 꽃에 물을 줬어.' },
  { en: 'Have a fun trip!', ko: '즐거운 여행 해!' },
  { en: 'I left a little gift for you.', ko: '작은 선물을 두고 갈게.' },
  { en: 'Your house is so cozy.', ko: '너희 집 정말 아늑하다.' },
  { en: 'See you soon, friend!', ko: '곧 또 보자, 친구야!' },
  { en: 'I miss you. Come back soon!', ko: '보고 싶어. 빨리 돌아와!' },
]
/** 손님 선물 — 엽서에 붙는 스티커(엽서 기분 그림 ShotMoodArt 를 그대로 쓴다) */
export type GuestStickerId = Exclude<ShotMood, 'sleepy'>
export interface GuestSticker { id: GuestStickerId; name: string; en: string }
export const GUEST_STICKERS: readonly GuestSticker[] = [
  { id: 'heart', name: '하트 스티커', en: 'a heart sticker' },
  { id: 'wow', name: '별 스티커', en: 'a star sticker' },
  { id: 'sing', name: '음표 스티커', en: 'a music sticker' },
  { id: 'smile', name: '웃음 스티커', en: 'a smiley sticker' },
]
export interface TripGuest { id: string; name: string; note: GuestNote; sticker: GuestSticker; n: number }

/** n번째 여행의 쪽지·스티커 — 여행 순번으로만 정한다(확률 없음). 쪽지와 스티커는 주기가 달라 조합이 돌아간다. */
function guestGift(n: number): { note: GuestNote; sticker: GuestSticker } {
  const i = Math.max(0, Math.floor(n) - 1)
  return { note: GUEST_NOTES[i % GUEST_NOTES.length], sticker: GUEST_STICKERS[i % GUEST_STICKERS.length] }
}

/**
 * 아이가 이미 만난 동료 id — 실제 기록으로 알 이상(stage ≥ 1)이고 원화가 있는 동료만(COMPANIONS 순서).
 * 「만났는지」는 첫 단계라 레벨과 무관하다(드래곤도 첫 놀이면 알) — 그래서 레벨 없이 growth 만으로 정한다.
 */
export function metCompanionIds(growth: PlayGrowth): string[] {
  return availableCompanions(growth, null).map(state => state.companion.id)
}

/**
 * 이번 여행에 집에 들르는 손님 — 여행 순번(이번에 받을 엽서 번호)으로 정한다(확률 없음).
 * 여행 떠난 동료가 아닌, 아이가 이미 만난 동료(met — metCompanionIds) 중 순번 차례. 아직 못 만난 동료는 손님으로 오지 않는다
 * (해금 전에 얼굴을 미리 보여 주지 않고 「누구지?」 하게 만들지 않는다). 만난 다른 동료가 없으면 손님 없음(null).
 * 걸음이 GUEST_STEP 이상일 때 화면에 보인다(보일지는 부르는 쪽이 걸음으로 판단).
 */
export function tripVisitor(trip: Pick<Trip, 'companionId'>, album: readonly AlbumCard[], met: readonly string[]): TripGuest | null {
  const others = COMPANIONS.filter(item => item.id !== trip.companionId && met.includes(item.id))
  if (!others.length) return null
  const n = nextCardNumber(album)
  const who = others[(n - 1) % others.length]
  return { id: who.id, name: who.name, n, ...guestGift(n) }
}

/** 엽서에 남은 손님 — 손님 id 가 있는 카드만(옛 카드는 null). 쪽지·스티커는 엽서 번호로 다시 정해진다. */
export function cardGuest(card: Pick<AlbumCard, 'guest' | 'n'>): TripGuest | null {
  if (typeof card.guest !== 'string' || !Number.isInteger(card.n) || card.n < 1) return null
  const who = COMPANIONS.find(item => item.id === card.guest)
  return { id: card.guest, name: who?.name ?? '친구', n: card.n, ...guestGift(card.n) }
}

/** 손님 스티커 모음 — 앨범(접힌 엽서 포함)에서 바로 센다. 쌓이기만 한다(엽서는 지워지지 않는다). */
export function guestBook(album: readonly AlbumCard[]): { total: number; stickers: (GuestSticker & { count: number })[] } {
  const guests = album.map(cardGuest).filter((guest): guest is TripGuest => guest !== null)
  return { total: guests.length, stickers: GUEST_STICKERS.map(sticker => ({ ...sticker, count: guests.filter(guest => guest.sticker.id === sticker.id).length })) }
}

/** 이 여행 동안 기능별로 늘어난 놀이 수(실제 기록). 옛 여행(출발 기록 없음)은 null. */
export function tripSkillCounts(trip: Trip, growth: PlayGrowth): Record<Skill, number> | null {
  const start = trip.startSkills
  if (!start) return null
  const now = skillTotals(growth)
  return Object.fromEntries(SKILLS.map(skill => [skill, Math.max(0, now[skill] - (start[skill] ?? 0))])) as Record<Skill, number>
}

function foundIds(album: readonly AlbumCard[], place: Place): Set<string> {
  return new Set(album.filter(card => card.place === place.id).map(card => cardSouvenir(card).id))
}

/**
 * 이 여행에서 가장 많이 한 기능 — 같은 수면 이 곳에서 아직 못 찾은 기능 기념품 쪽, 그것도 같으면 듣기·말하기·읽기·쓰기 순.
 * 여행 동안 한 놀이가 없거나 기록이 없으면 null.
 */
export function tripLeadSkill(trip: Trip, growth: PlayGrowth, album: readonly AlbumCard[] = []): Skill | null {
  const counts = tripSkillCounts(trip, growth)
  if (!counts) return null
  const top = Math.max(...SKILLS.map(skill => counts[skill]))
  if (top <= 0) return null
  const tied = SKILLS.filter(skill => counts[skill] === top)
  if (tied.length === 1) return tied[0]
  const place = placeOf(trip.place)
  const found = foundIds(album, place)
  return tied.find(skill => !found.has(place.souvenirs.find(item => item.rule === skill)?.id ?? '')) ?? tied[0]
}

/** 처음부터 있던 기념품(옛 카드·기록 없는 여행) */
export function baseSouvenir(place: Place): Souvenir {
  return place.souvenirs.find(item => item.name === place.souvenir) ?? place.souvenirs[0]
}

/** 카드가 가져온 기념품 종류 — 옛 카드(souvenirId 없음)는 처음 기념품 */
export function cardSouvenir(card: Pick<AlbumCard, 'place' | 'souvenirId'>): Souvenir {
  const place = placeOf(card.place)
  return place.souvenirs.find(item => item.id === card.souvenirId) ?? baseSouvenir(place)
}

/**
 * 이 여행이 가져올 기념품 — 뽑기 없이 결정적으로:
 * 1) 여행 동안 가장 많이 한 기능의 기념품
 * 2) 그 기념품을 이미 찾았고, 동료가 3단계 이상이며 갈림길을 모두 골랐다면 반짝 기념품
 * 3) 기능 기록이 없는 옛 여행은 처음 기념품
 */
export function souvenirFor(trip: Trip, growth: PlayGrowth, album: readonly AlbumCard[]): Souvenir {
  const place = placeOf(trip.place)
  const skill = tripLeadSkill(trip, growth, album)
  if (!skill) return baseSouvenir(place)
  const pick = place.souvenirs.find(item => item.rule === skill) ?? baseSouvenir(place)
  const special = place.souvenirs.find(item => item.rule === 'special')
  const explorer = trip.stage >= SPECIAL_STAGE && chosenTrails(trip).length >= TRIP_LENGTH
  return special && explorer && foundIds(album, place).has(pick.id) ? special : pick
}

/** 이 여행이 가져올 엽서 — 단계로 난이도를, 같은 곳 방문 순번으로 문장을 고른다(결정적). */
export function postcardFor(trip: Trip, n: number): Postcard {
  const place = placeOf(trip.place)
  const list = trip.stage >= 3 ? place.hard : place.easy
  return list[n % list.length]
}

/** 동료 그림 단계는 1~5 */
function cardStage(stage: number): number { return Math.max(1, Math.min(5, Math.floor(stage))) }

/** 돌아온 동료 맞이하기 — 다 돌아왔을 때만(놀이 5번 + 출발 다음 날) 엽서를 앨범 끝에 더한다. */
export function collectTrip(state: TripState, growth: PlayGrowth, today: number | null): { state: TripState; card: AlbumCard | null } {
  const trip = state.trip
  if (!trip || !tripDone(trip, growth, today)) return { state, card: null }
  const visits = placeVisits(state.album, trip.place)
  const postcard = postcardFor(trip, visits)
  const trails = chosenTrails(trip)
  const last = trails[trails.length - 1]
  const souvenir = souvenirFor(trip, growth, state.album)
  const skill = tripLeadSkill(trip, growth, state.album)
  const n = nextCardNumber(state.album)
  const card: AlbumCard = { place: trip.place, companionId: trip.companionId, souvenir: souvenir.name, souvenirId: souvenir.id, en: postcard.en, ko: postcard.ko, n, stage: cardStage(trip.stage) }
  if (today !== null && Number.isFinite(today)) card.day = Math.floor(today)
  const chosen = postcardWords(growth, trip.place, n)
  if (chosen.words.length) { card.words = chosen.words; card.mine = chosen.mine; card.faded = chosen.faded }
  if (skill) card.skill = skill
  const counts = tripSkillCounts(trip, growth)
  const plays = counts ? cleanPlays(counts) : null
  if (plays) card.plays = plays
  const right = packedRight(trip, visits)
  if (right.length) card.packed = right
  // 다 돌아온 여행은 늘 GUEST_STEP 걸음을 지났다 — 그때 다녀간 손님의 쪽지·스티커를 엽서에 붙여 앨범에 쌓는다(만난 동료만)
  const guest = tripVisitor(trip, state.album, metCompanionIds(growth))
  if (guest) card.guest = guest.id
  if (last) { card.pathEn = last.en; card.pathKo = last.ko; card.stickers = trails.map(trail => trail.sticker) }
  return { state: { ...state, trip: null, album: [...state.album, card] }, card }
}

/** 다음 엽서 번호 — 장수와 가장 큰 번호 중 큰 쪽 + 1(번호가 겹치면 시장의 기념품 칸이 섞이므로 늘 새 번호) */
function nextCardNumber(album: readonly AlbumCard[]): number {
  return album.reduce((max, card) => (Number.isInteger(card.n) && card.n > max ? card.n : max), album.length) + 1
}

/* ── 엽서 낱말 — 이 아이의 실제 기억 기록에서 흐려진 낱말 먼저, 그다음 장소 주제 낱말 ── */

/** 엽서 한 장에 적는 낱말 수 */
export const POSTCARD_WORDS = 3
/** 곳마다 주제 낱말(장소 기본 낱말) — 이 낱말이 아이의 기억 기록에 있으면 그 곳 엽서에 먼저 적는다 */
export const PLACE_WORDS: Readonly<Record<PlaceId, readonly string[]>> = {
  'word-forest': ['tree', 'leaf', 'bird', 'bug', 'forest', 'green', 'squirrel', 'wind'],
  'sound-beach': ['sea', 'sand', 'crab', 'shell', 'wave', 'water', 'sun', 'blue'],
  'story-castle': ['castle', 'book', 'door', 'key', 'king', 'queen', 'story', 'dragon'],
  'letter-mountain': ['hill', 'rock', 'stone', 'cloud', 'top', 'cold', 'letter', 'climb'],
  'star-sky': ['star', 'moon', 'sky', 'night', 'dark', 'wish', 'light', 'cloud'],
  'song-village': ['song', 'sing', 'drum', 'bell', 'music', 'dance', 'clap', 'friend'],
  'rainbow-garden': ['flower', 'rose', 'bee', 'grass', 'seed', 'red', 'butterfly', 'color'],
  'echo-cave': ['cave', 'echo', 'bat', 'dark', 'rock', 'wet', 'voice', 'lantern'],
  'dino-valley': ['dinosaur', 'egg', 'bone', 'fossil', 'big', 'neck', 'leaves', 'volcano'],
  'moon-library': ['moon', 'book', 'robot', 'shelf', 'earth', 'read', 'quiet', 'float'],
}
const WORD_PATTERN = /^[a-z][a-z'-]{0,23}$/
/** 저장·전송할 수 있는 낱말(소문자 영어 한 낱말)만 */
function cleanWord(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const word = raw.trim().toLowerCase()
  return WORD_PATTERN.test(word) ? word : null
}
function cleanWords(raw: unknown): string[] {
  return Array.isArray(raw) ? [...new Set(raw.map(cleanWord).filter((word): word is string => word !== null))] : []
}
/** 결정적 돌리기 — 같은 곳·같은 번호면 같은 순서 */
function rotate<T>(list: readonly T[], h: number): T[] {
  if (!list.length) return []
  const k = h % list.length
  return [...list.slice(k), ...list.slice(0, k)]
}

export interface PostcardWords { words: string[]; mine: number; faded: number }
/**
 * 이 엽서에 적을 낱말 — 실제 기록만:
 * 1) 이 아이가 한 번이라도 기억한 낱말(learnedWords) 중 지금 기억 목록(knownWords)에 없는 흐려진 낱말 — 장소 주제 낱말 먼저
 * 2) 흐려지지 않은 기억 낱말 — 장소 주제 낱말 먼저
 * 3) 모자라면 장소 기본 낱말로 채운다(아이 낱말이라고 하지 않는다 — mine 밖).
 * knownWords 가 없으면(서버 기록 없음) 흐려졌는지 모르므로 faded 는 0.
 */
export function postcardWords(growth: Pick<PlayGrowth, 'learnedWords' | 'knownWords'>, place: PlaceId, n: number): PostcardWords {
  const theme = PLACE_WORDS[place] ?? []
  const h = seed(`words:${place}:${n}`)
  const learned = cleanWords(growth.learnedWords)
  const known = growth.knownWords ? new Set(cleanWords(growth.knownWords)) : null
  const fading = (word: string) => known !== null && !known.has(word)
  const inTheme = (word: string) => theme.includes(word)
  const buckets = [
    learned.filter(word => fading(word) && inTheme(word)),
    learned.filter(word => fading(word) && !inTheme(word)),
    learned.filter(word => !fading(word) && inTheme(word)),
    learned.filter(word => !fading(word) && !inTheme(word)),
  ]
  const own = buckets.flatMap(bucket => rotate(bucket, h)).slice(0, POSTCARD_WORDS)
  const filler = rotate(theme.filter(word => !own.includes(word)), h >>> 3).slice(0, POSTCARD_WORDS - own.length)
  return { words: [...own, ...filler], mine: own.length, faded: own.filter(fading).length }
}

/** 엽서 낱말 확인에 쓰는 다른 보기 — 장소 기본 낱말, 그다음 늘 있는 쉬운 낱말 */
const CHECK_FALLBACK = ['apple', 'house', 'happy', 'water', 'small', 'jump'] as const
export interface PostcardWordCheck { target: string; options: string[] }
/**
 * 엽서를 받을 때 한 번 하는 낱말 확인 — 이 아이의 기억 낱말(words 첫 낱말, 흐려진 낱말이 먼저)을 듣고 셋 중 고른다.
 * 아이 기록에서 온 낱말이 없으면(장소 기본 낱말뿐) null — 만난 적 없는 낱말은 묻지 않는다. 보기 자리는 결정적.
 */
export function postcardWordCheck(card: Pick<AlbumCard, 'place' | 'n' | 'words' | 'mine'>): PostcardWordCheck | null {
  const words = cleanWords(card.words)
  if (!words.length || !card.mine || card.mine < 1) return null
  const target = words[0]
  const h = seed(`check:${card.place}:${card.n}`)
  const pool = [...new Set([...words.slice(1), ...rotate(PLACE_WORDS[card.place] ?? [], h), ...CHECK_FALLBACK])].filter(word => word !== target)
  const options = pool.slice(0, 2)
  options.splice((h >>> 5) % 3, 0, target)
  return { target, options }
}

/** 엽서 낱말 한 줄(영어) — 아이 낱말이면 「다시 만났어」, 장소 기본 낱말이면 「여기서 본 낱말」 */
export function postcardWordLine(card: Pick<AlbumCard, 'words' | 'mine'>): { en: string; ko: string } | null {
  const words = cleanWords(card.words)
  if (!words.length) return null
  const list = words.join(', ')
  return (card.mine ?? 0) > 0
    ? { en: `I met my words again: ${list}.`, ko: '내가 기억한 낱말을 여행에서 다시 만났어.' }
    : { en: `I saw these words here: ${list}.`, ko: '여기서 이 낱말들을 봤어.' }
}

/* ── 앨범 접기 — 오래된 엽서는 한 줄 요약으로 저장한다(저장 문자열이 끝없이 커지지 않게) ── */

/** 저장할 때 그대로 두는 최근 엽서 수(이 밖에 곳마다 가장 최근 엽서는 늘 그대로 — 녹음·「그때 vs 지금」 자리) */
export const ALBUM_FULL = 8
/** 접힌 엽서에 남기는 낱말 수 */
export const FOLDED_WORDS = 2

/**
 * 접힌 엽서 한 줄 — `번호|곳 순번.기념품 순번|날짜|낱말,낱말`.
 * 곳 순번은 PLACES 순서, 기념품 순번은 그 곳 souvenirs 순서(듣기·말하기·읽기·쓰기·반짝) — 둘 다 뒤에 덧붙이기만 한다(순서를 바꾸지 않는다).
 */
function foldRow(card: AlbumCard): string {
  const placeIndex = PLACES.findIndex(place => place.id === card.place)
  const place = PLACES[placeIndex]
  const souvenirIndex = Math.max(0, place.souvenirs.findIndex(item => item.id === cardSouvenir(card).id))
  const day = Number.isInteger(card.day) ? String(card.day) : ''
  const row = `${card.n}|${placeIndex}.${souvenirIndex}|${day}|${cleanWords(card.words).slice(0, FOLDED_WORDS).join(',')}`
  // 손님(동료 id)은 다섯째 칸 — 없으면 칸을 두지 않는다(옛 줄과 같은 모양)
  return cleanGuest(card.guest) ? `${row}|${card.guest}` : row
}

/** 접힌 줄 읽기 — 모양이 틀리면 null */
function unfoldRow(raw: unknown): AlbumCard | null {
  if (typeof raw !== 'string' || raw.length > 120) return null
  const [nText, where, dayText = '', wordText = '', guestText = ''] = raw.split('|')
  const n = Number(nText)
  const [placeText, souvenirText] = (where ?? '').split('.')
  const place = PLACES[Number(placeText)]
  const souvenir = place?.souvenirs[Number(souvenirText)]
  if (!Number.isInteger(n) || n < 1 || !place || !souvenir || !/^\d+$/.test(placeText) || !/^\d+$/.test(souvenirText ?? '')) return null
  const card: AlbumCard = { place: place.id, companionId: '', souvenir: souvenir.name, souvenirId: souvenir.id, en: '', ko: '', n, folded: true }
  if (/^\d{1,7}$/.test(dayText)) card.day = Number(dayText)
  const words = cleanWords(wordText ? wordText.split(',') : []).slice(0, FOLDED_WORDS)
  if (words.length) card.words = words
  const guest = cleanGuest(guestText)
  if (guest) card.guest = guest
  return card
}

/** 손님 id — 아는 동료 id 만 */
function cleanGuest(raw: unknown): string | null {
  return typeof raw === 'string' && COMPANIONS.some(item => item.id === raw) ? raw : null
}

/** 저장 모양 — 앨범은 그대로 둔 엽서만, 접힌 엽서는 folded 줄로 */
export type StoredTrip = Omit<TripState, 'album'> & { album: AlbumCard[]; folded?: string[] }

/**
 * 저장하기 전에 접는다 — 최근 ALBUM_FULL 장과 곳마다 가장 최근 엽서는 그대로, 나머지는 한 줄 요약.
 * 읽을 때(cleanTrip) 접힌 줄은 요약 카드로 다시 펼쳐 앨범에 들어간다: 장수·기념품 수·배지·시장 기념품 번호가 그대로다.
 * 번호가 없는 옛 카드는 접지 않는다(번호로 찾는 시장 칸이 흔들리지 않게).
 */
export function packTrip(state: TripState): StoredTrip {
  const album = state.album
  const keep = new Set<number>()
  album.forEach((card, index) => { if (index >= album.length - ALBUM_FULL) keep.add(index) })
  for (const place of PLACES) {
    for (let i = album.length - 1; i >= 0; i--) if (album[i].place === place.id && !album[i].folded) { keep.add(i); break }
  }
  const full: AlbumCard[] = []
  const folded: string[] = []
  album.forEach((card, index) => {
    const foldable = Number.isInteger(card.n) && card.n > 0 && PLACES.some(place => place.id === card.place)
    if (foldable && (card.folded || !keep.has(index))) folded.push(foldRow(card))
    else if (!card.folded) full.push(card)
  })
  const { album: _album, ...rest } = state
  void _album
  return folded.length ? { ...rest, album: full, folded } : { ...rest, album: full }
}

/** 일 번호(로컬 자정 기준 1970-01-01 = 0)를 달·날로 — 시계를 읽지 않는 순수 계산 */
export function dayDate(day: number): { year: number; month: number; date: number } {
  const z = Math.floor(day) + 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365)
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const date = doy - Math.floor((153 * mp + 2) / 5) + 1
  const month = mp < 10 ? mp + 3 : mp - 9
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, date }
}

/** 기능별 놀이 수 정리 — 0보다 큰 정수만 남긴다. 남는 것이 없으면 null. */
function cleanPlays(raw: unknown): Partial<Record<Skill, number>> | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  const out: Partial<Record<Skill, number>> = {}
  for (const skill of SKILLS) {
    const n = Number(value[skill])
    if (Number.isFinite(n) && n >= 1) out[skill] = Math.floor(n)
  }
  return Object.keys(out).length ? out : null
}

function cleanSkills(raw: unknown): Record<Skill, number> | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  return SKILLS.every(skill => Number.isFinite(value[skill])) ? Object.fromEntries(SKILLS.map(skill => [skill, Number(value[skill])])) as Record<Skill, number> : null
}

/** 저장값 정리 — 알 수 없는 모양은 걸러 읽는다. 옛 여행·옛 카드(출발 날·기념품 종류 없음)는 그대로 읽힌다. */
export function cleanTrip(raw: unknown): TripState {
  if (!raw || typeof raw !== 'object') return EMPTY_TRIP
  const value = raw as { trip?: unknown; album?: unknown; folded?: unknown }
  const ids = new Set<string>(PLACES.map(place => place.id))
  const t = value.trip as Partial<Trip> | null | undefined
  let trip: Trip | null = null
  if (t && typeof t === 'object' && ids.has(String(t.place)) && typeof t.companionId === 'string'
    && Number.isFinite(t.stage) && Number.isFinite(t.startDays) && Number.isFinite(t.startPlays)) {
    trip = { place: t.place as PlaceId, companionId: t.companionId, stage: Number(t.stage), startDays: Number(t.startDays), startPlays: Number(t.startPlays),
      ...(Array.isArray(t.choices) ? { choices: Array.from({ length: TRIP_LENGTH }, (_, i) => { const c = (t.choices as unknown[])[i]; return c === 0 || c === 1 ? c : null }) } : {}) }
    if (Number.isFinite(t.startDay)) trip.startDay = Math.floor(Number(t.startDay))
    const skills = cleanSkills(t.startSkills)
    if (skills) trip.startSkills = skills
    if (Array.isArray(t.packed)) trip.packed = cleanPacked(t.packed)
  }
  const album = Array.isArray(value.album)
    ? value.album.filter((card): card is AlbumCard => !!card && typeof card === 'object'
      && ids.has(String((card as AlbumCard).place)) && typeof (card as AlbumCard).en === 'string' && typeof (card as AlbumCard).ko === 'string')
      .map(card => {
        const { pathEn, pathKo, stickers, stage, souvenirId, skill, plays: rawPlays, day, words: rawWords, mine, faded, packed: rawPacked, guest: rawGuest, folded: _folded, ...rest } = card
        void _folded
        const out: AlbumCard = { ...rest }
        if (Number.isFinite(stage)) out.stage = cardStage(Number(stage))
        if (Number.isInteger(day)) out.day = Number(day)
        const words = cleanWords(rawWords).slice(0, POSTCARD_WORDS)
        if (words.length) {
          out.words = words
          const own = Number.isInteger(mine) ? Math.max(0, Math.min(words.length, Number(mine))) : 0
          out.mine = own
          out.faded = Number.isInteger(faded) ? Math.max(0, Math.min(own, Number(faded))) : 0
        }
        const plays = cleanPlays(rawPlays)
        if (plays) out.plays = plays
        const packed = cleanPacked(rawPacked)
        if (packed.length) out.packed = packed
        const guest = cleanGuest(rawGuest)
        if (guest) out.guest = guest
        if (typeof souvenirId === 'string' && placeOf(card.place).souvenirs.some(item => item.id === souvenirId)) out.souvenirId = souvenirId
        if (typeof skill === 'string' && (SKILLS as readonly string[]).includes(skill)) out.skill = skill
        if (typeof pathEn === 'string' && typeof pathKo === 'string') { out.pathEn = pathEn; out.pathKo = pathKo }
        if (Array.isArray(stickers)) { const list = stickers.filter((x): x is string => typeof x === 'string'); if (list.length) out.stickers = list }
        return out
      })
    : []
  // 접힌 엽서(오래된 순) — 요약 카드로 펼쳐 앨범 앞에 둔다. 같은 번호가 그대로 둔 엽서에 있으면 그쪽이 이긴다.
  if (Array.isArray(value.folded) && value.folded.length) {
    const fullNumbers = new Set(album.map(card => card.n))
    const seen = new Set<number>()
    const unfolded = value.folded.map(unfoldRow).filter((card): card is AlbumCard => {
      if (!card || fullNumbers.has(card.n) || seen.has(card.n)) return false
      seen.add(card.n)
      return true
    }).sort((a, b) => a.n - b.n)
    album.unshift(...unfolded)
  }
  const rawOpened = (value as { opened?: unknown }).opened
  const opened = Array.isArray(rawOpened) ? [...new Set(rawOpened.filter((id): id is PlaceId => typeof id === 'string' && ids.has(id)))] : []
  return opened.length ? { trip, album, opened } : { trip, album }
}

/** 기념품 한 개를 시장에서 팔 때 받는 금화(고정가). 팔아도 엽서는 앨범에 남는다. */
export const SOUVENIR_PRICE = 4
/** 앨범 카드마다 기념품 하나 — n(앨범 순번)으로 센다 */
export function souvenirIds(state: TripState): number[] {
  return state.album.map(card => card.n).filter(n => Number.isInteger(n) && n > 0)
}

/** 진열장 빈 칸 힌트 — 어떤 여행이 이 기념품을 가져오는지 */
export const SOUVENIR_RULE_HINT: Readonly<Record<SouvenirRule, string>> = {
  listen: '듣기를 가장 많이 한 여행',
  speak: '말하기를 가장 많이 한 여행',
  read: '읽기를 가장 많이 한 여행',
  write: '쓰기를 가장 많이 한 여행',
  special: `${SPECIAL_STAGE}단계 동료 · 갈림길 ${TRIP_LENGTH}번 모두`,
}
/** 진열장 칸 위 짧은 이름 */
export const SOUVENIR_RULE_SHORT: Readonly<Record<SouvenirRule, string>> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기', special: '반짝' }

export interface ShelfItem extends Souvenir { count: number }
export interface ShelfPlace { place: PlaceId; name: string; found: number; total: number; items: ShelfItem[] }

/** 기념품 진열장 — 곳마다(장소 순서) 종류별 모은 수와 수집률. 시장에 판 것도 「찾은 기록」으로 남는다. */
export function souvenirShelf(album: readonly AlbumCard[]): ShelfPlace[] {
  return PLACES.map(place => {
    const cards = album.filter(card => card.place === place.id)
    const items = place.souvenirs.map(item => ({ ...item, count: cards.filter(card => cardSouvenir(card).id === item.id).length }))
    return { place: place.id, name: place.name, found: items.filter(item => item.count > 0).length, total: items.length, items }
  })
}

/** 곳마다 기념품 다섯 종을 모두 모으면 받는 배지 이름 */
export const PLACE_BADGES: Readonly<Record<PlaceId, { name: string; en: string }>> = {
  'word-forest': { name: '숲 지킴이', en: 'Forest Keeper' },
  'sound-beach': { name: '바닷가 소리꾼', en: 'Beach Listener' },
  'story-castle': { name: '성 이야기꾼', en: 'Castle Storyteller' },
  'letter-mountain': { name: '산 등반가', en: 'Mountain Climber' },
  'star-sky': { name: '별 관측가', en: 'Star Watcher' },
  'song-village': { name: '마을 가수', en: 'Village Singer' },
  'rainbow-garden': { name: '정원 화가', en: 'Garden Painter' },
  'echo-cave': { name: '동굴 탐험가', en: 'Cave Explorer' },
  'dino-valley': { name: '공룡 박사', en: 'Dino Expert' },
  'moon-library': { name: '달 사서', en: 'Moon Librarian' },
}
/** 처음 여섯 곳 배지를 모두 모으면 받는 배지 — 먼 곳이 늘어도 이미 받은 배지를 잃지 않게 처음 여섯 곳 기준 그대로 */
export const WORLD_BADGE = { name: '세계 탐험가', en: 'World Explorer' } as const
/** 세계 탐험가 배지를 셈하는 처음 여섯 곳 */
export const WORLD_PLACES: readonly PlaceId[] = ['word-forest', 'sound-beach', 'story-castle', 'letter-mountain', 'star-sky', 'song-village']
/** 모든 곳(먼 곳 포함) 배지를 모으면 받는 배지 */
export const GRAND_BADGE = { name: '온 세상 탐험가', en: 'Grand Explorer' } as const

export interface PlaceBadge { place: PlaceId; name: string; en: string; found: number; total: number; earned: boolean }
export interface ExpeditionBadges { places: PlaceBadge[]; earned: number; world: boolean; grand: boolean }

/**
 * 배지 — 따로 저장하지 않고 앨범(찾은 기록)에서 바로 셈한다. 시장에 판 기념품도 찾은 기록으로 남으므로 배지는 사라지지 않는다.
 * 곳 배지: 그 곳 기념품 다섯 종을 모두 찾음 · 세계 탐험가: 처음 여섯 곳 배지 · 온 세상 탐험가: 모든 곳 배지.
 */
export function expeditionBadges(album: readonly AlbumCard[]): ExpeditionBadges {
  const places = souvenirShelf(album).map(row => ({ place: row.place, ...PLACE_BADGES[row.place], found: row.found, total: row.total, earned: row.total > 0 && row.found >= row.total }))
  const earned = places.filter(badge => badge.earned).length
  const world = WORLD_PLACES.every(id => places.some(badge => badge.place === id && badge.earned))
  return { places, earned, world, grand: earned === places.length }
}

/** 이번 엽서로 새로 받은 배지(받기 전·뒤 앨범 비교) — 엽서를 받는 순간 축하에 쓴다. */
export function newBadges(before: readonly AlbumCard[], after: readonly AlbumCard[]): { places: PlaceBadge[]; world: boolean; grand: boolean } {
  const was = expeditionBadges(before)
  const now = expeditionBadges(after)
  const had = new Set(was.places.filter(badge => badge.earned).map(badge => badge.place))
  return { places: now.places.filter(badge => badge.earned && !had.has(badge.place)), world: now.world && !was.world, grand: now.grand && !was.grand }
}

/** 장소의 영어 이름 — 엽서 도착 듣기 문제에서 들려준다 */
export const PLACE_EN: Readonly<Record<PlaceId, string>> = {
  'word-forest': 'the Word Forest',
  'sound-beach': 'the Sound Beach',
  'story-castle': 'the Story Castle',
  'letter-mountain': 'Letter Mountain',
  'star-sky': 'the Star Sky',
  'song-village': 'Song Village',
  'rainbow-garden': 'the Rainbow Garden',
  'echo-cave': 'the Echo Cave',
  'dino-valley': 'Dino Valley',
  'moon-library': 'the Moon Library',
}

export type ArrivalQuizKind = 'place' | 'souvenir'
export interface QuizOption { id: string; name: string; en: string }
/**
 * 엽서 도착 듣기 문제 한 개 — 「Where did I go?」(곳 그림 셋) 또는 「What did I find?」(기념품 그림 셋).
 * clue 는 답이 들어 있는 영어 한 문장(듣고 고른다), say 는 들려줄 전체 문장. 틀려도 다시 고르면 되고, 결과는 어디에도 쌓지 않는다(숙달에 넣지 않음).
 */
export interface ArrivalQuiz { kind: ArrivalQuizKind; question: string; clue: string; say: string; ko: string; options: QuizOption[]; answer: string }

/** 정답 하나 + 다른 둘(결정적) — 정답 자리도 여행마다 정해진다 */
function quizOptions(answer: QuizOption, pool: readonly QuizOption[], h: number): QuizOption[] {
  const others = pool.filter(item => item.id !== answer.id)
  const a = (h >>> 4) % others.length
  const b = (a + 1 + ((h >>> 9) % (others.length - 1))) % others.length
  const options = [others[a], others[b]]
  options.splice((h >>> 14) % 3, 0, answer)
  return options
}

/** 이 엽서(여행)의 도착 문제 — 곳·앨범 순번으로 결정적으로 고른다(같은 여행이면 늘 같은 문제). */
export function arrivalQuiz(card: Pick<AlbumCard, 'place' | 'n' | 'souvenirId'>): ArrivalQuiz {
  const h = seed(`quiz:${card.place}:${card.n}`)
  const place = placeOf(card.place)
  if (h % 2 === 0) {
    const pool = PLACES.map(item => ({ id: item.id, name: item.name, en: PLACE_EN[item.id] }))
    const answer = pool.find(item => item.id === place.id)!
    const clue = `I went to ${answer.en}.`
    return { kind: 'place', question: 'Where did I go?', clue, say: `${clue} Where did I go?`, ko: '어디에 다녀왔을까요? 듣고 그림을 골라요', options: quizOptions(answer, pool, h), answer: answer.id }
  }
  const souvenir = cardSouvenir(card)
  const pool = place.souvenirs.map(item => ({ id: item.id, name: item.name, en: item.en }))
  const answer = pool.find(item => item.id === souvenir.id) ?? pool[0]
  const clue = `I found ${answer.en}.`
  return { kind: 'souvenir', question: 'What did I find?', clue, say: `${clue} What did I find?`, ko: '무엇을 찾아 왔을까요? 듣고 그림을 골라요', options: quizOptions(answer, pool, h), answer: answer.id }
}

/** 장소를 여는 학습 조건 — 실제 성장 기록(논 횟수·논 날·기억 낱말)으로만 판정한다. */
export type UnlockMetric = 'plays' | 'days' | 'words'
export interface PlaceUnlock { metric: UnlockMetric; need: number }
export const PLACE_UNLOCKS: Readonly<Record<PlaceId, PlaceUnlock>> = {
  'word-forest': { metric: 'plays', need: 0 },
  'sound-beach': { metric: 'plays', need: 3 },
  'song-village': { metric: 'days', need: 2 },
  'letter-mountain': { metric: 'words', need: 10 },
  'story-castle': { metric: 'days', need: 4 },
  'star-sky': { metric: 'words', need: 30 },
  // 먼 곳 — 기억한 낱말 사다리(learned 누적: 쉬어도 줄지 않는다)
  'rainbow-garden': { metric: 'words', need: 60 },
  'echo-cave': { metric: 'words', need: 150 },
  'dino-valley': { metric: 'words', need: 300 },
  'moon-library': { metric: 'words', need: 600 },
}
const METRIC_LABEL: Record<UnlockMetric, (n: number) => string> = {
  plays: n => `놀이 ${n}번`,
  days: n => `${n}일 놀기`,
  words: n => `기억 낱말 ${n}개`,
}

export function unlockHave(metric: UnlockMetric, growth: PlayGrowth): number {
  if (metric === 'plays') return totalPlays(growth)
  if (metric === 'days') return growth.playDays ?? 0
  return learnedCount(growth)
}

/** 작은 장소 카드에 쓰는 짧은 조건 이름 */
const METRIC_SHORT: Record<UnlockMetric, string> = { plays: '놀이', days: '논 날', words: '낱말' }

/**
 * 장소 열림 상태 — 조건 문구와 현재 값(have는 need를 넘지 않게 자른다).
 * opened(한 번 열린 곳 기억)에 있으면 지금 기록이 낮게 와도 열린 채로 둔다 — 다시 잠기지 않는다.
 */
export function placeUnlock(place: PlaceId, growth: PlayGrowth, opened: readonly PlaceId[] = []): { open: boolean; have: number; need: number; label: string; short: string } {
  const rule = PLACE_UNLOCKS[place]
  const raw = unlockHave(rule.metric, growth)
  const open = raw >= rule.need || opened.includes(place)
  return { open, have: open ? rule.need : Math.min(raw, rule.need), need: rule.need, label: rule.need === 0 ? '처음부터 열려 있어요' : METRIC_LABEL[rule.metric](rule.need), short: METRIC_SHORT[rule.metric] }
}

/** 지금 성장 기록으로 새로 열린 곳을 opened 에 더한다(처음부터 열린 곳은 적지 않는다). 새로 열린 곳이 없으면 같은 state 를 돌려준다. */
export function rememberOpened(state: TripState, growth: PlayGrowth): TripState {
  const had = state.opened ?? []
  const fresh = PLACES.filter(place => PLACE_UNLOCKS[place.id].need > 0 && !had.includes(place.id) && placeUnlock(place.id, growth).open).map(place => place.id)
  return fresh.length ? { ...state, opened: [...had, ...fresh] } : state
}

/** 다음에 열릴 먼 곳(기억 낱말 사다리) — 지도 아래 「다음 목표」 한 줄. 모두 열렸으면 null. */
export function nextFarPlace(growth: PlayGrowth, opened: readonly PlaceId[] = []): { place: PlaceId; need: number; have: number } | null {
  const ladder = PLACES.filter(place => !WORLD_PLACES.includes(place.id) && PLACE_UNLOCKS[place.id].metric === 'words')
    .sort((a, b) => PLACE_UNLOCKS[a.id].need - PLACE_UNLOCKS[b.id].need)
  const next = ladder.find(place => !placeUnlock(place.id, growth, opened).open)
  return next ? { place: next.id, need: PLACE_UNLOCKS[next.id].need, have: learnedCount(growth) } : null
}

/* ── 엽서 장면 컷 — 여행 동안 실제로 한 놀이 종류(기능)마다 한 컷 ── */

export interface TripCutKind { id: string; en: string; ko: string }
export interface TripCut extends TripCutKind { skill: Skill; plays: number | null }
/** 기능마다 컷 세 종 — 영어 한 줄(지난 일 말하기)과 우리말 뜻 */
export const TRIP_CUTS: Readonly<Record<Skill, readonly TripCutKind[]>> = {
  listen: [
    { id: 'listen-ear', en: 'I listened to the sounds around me.', ko: '주변 소리에 귀 기울였어.' },
    { id: 'listen-song', en: 'I heard a happy song.', ko: '신나는 노래를 들었어.' },
    { id: 'listen-story', en: 'A friend read me a story.', ko: '친구가 이야기를 읽어 줬어.' },
  ],
  speak: [
    { id: 'speak-hello', en: 'I said hello to a new friend.', ko: '새 친구에게 안녕 하고 인사했어.' },
    { id: 'speak-sing', en: 'I sang a song out loud.', ko: '큰 소리로 노래를 불렀어.' },
    { id: 'speak-ask', en: 'I asked a friend a question.', ko: '친구에게 질문을 했어.' },
  ],
  read: [
    { id: 'read-sign', en: 'I read a sign on the road.', ko: '길에서 표지판을 읽었어.' },
    { id: 'read-book', en: 'I read a little book.', ko: '작은 책을 읽었어.' },
    { id: 'read-letter', en: 'I read a letter from home.', ko: '집에서 온 편지를 읽었어.' },
  ],
  write: [
    { id: 'write-name', en: 'I wrote my name in big letters.', ko: '내 이름을 크게 썼어.' },
    { id: 'write-list', en: 'I wrote a list of new words.', ko: '새 낱말 목록을 썼어.' },
    { id: 'write-note', en: 'I wrote a short thank-you note.', ko: '짧은 감사 쪽지를 썼어.' },
  ],
}

/**
 * 이 엽서의 장면 컷 — 여행 동안 한 기능마다 한 컷(많이 한 순, 같으면 듣기·말하기·읽기·쓰기 순).
 * 컷 종류는 곳·앨범 순번·기능으로 결정적으로 고른다(뽑기 없음). 옛 카드는 기록된 대표 기능 한 컷, 그것도 없으면 컷 없음.
 */
export function tripCuts(card: Pick<AlbumCard, 'place' | 'n' | 'plays' | 'skill'>): TripCut[] {
  const plays = cleanPlays(card.plays)
  const skills: { skill: Skill; plays: number | null }[] = plays
    ? SKILLS.filter(skill => (plays[skill] ?? 0) > 0).map(skill => ({ skill, plays: plays[skill] ?? 0 })).sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0))
    : card.skill ? [{ skill: card.skill, plays: null }] : []
  return skills.map(({ skill, plays: count }) => {
    const kinds = TRIP_CUTS[skill]
    return { ...kinds[seed(`cut:${card.place}:${card.n}:${skill}`) % kinds.length], skill, plays: count }
  })
}

/* ── 엽서 목소리 — 아이가 엽서 문장을 읽어 녹음(기기에만 보관, 서버 전송 없음) ── */

/** 기기 보관 기록 열쇠 — 보호자가 켠 목소리 보관(PlayLocalRecordings)과 같은 기기 저장소, 다른 칸 */
export const postcardVoiceKey = (childId: string) => `${childId}::postcard-voice`
/** 한 곳에 남기는 녹음 수 — 첫 녹음(그때)과 최근 녹음(지금)만 */
export const VOICES_PER_PLACE = 2
/** 녹음 한 개 최대 크기(기기 저장소 보호) */
export const VOICE_MAX_BYTES = 5_000_000
export interface PostcardVoiceMeta { id: string; place: PlaceId; card: number; createdAt: number }

/** 이 곳의 녹음(오래된 순) */
export function placeVoices<T extends Pick<PostcardVoiceMeta, 'place' | 'createdAt'>>(clips: readonly T[], place: PlaceId): T[] {
  return clips.filter(clip => clip.place === place).sort((a, b) => a.createdAt - b.createdAt)
}

/** 새 녹음 더하기 — 곳마다 첫 녹음과 최근 녹음만 남긴다(그때 vs 지금에 필요한 둘). 같은 id 는 두 번 넣지 않는다. */
export function keepPostcardVoices<T extends PostcardVoiceMeta>(clips: readonly T[], next: T): T[] {
  if (clips.some(clip => clip.id === next.id)) return [...clips]
  const all = [...clips, next]
  return PLACES.flatMap(place => {
    const list = placeVoices(all, place.id)
    return list.length <= VOICES_PER_PLACE ? list : [list[0], list[list.length - 1]]
  })
}

/**
 * 이 곳의 「그때 vs 지금」 — growth.ts 의 thenAndNow(첫 녹음과 최근 녹음, 7일 이상 사이) 그대로.
 * 아직 비교할 수 없으면(녹음 하나 또는 7일 전) 최근 녹음 하나만. 녹음이 없으면 null.
 */
export function placeVoiceCompare<T extends Pick<PostcardVoiceMeta, 'place' | 'createdAt'>>(clips: readonly T[], place: PlaceId):
  { kind: 'pair'; then: T; now: T; days: number } | { kind: 'one'; now: T } | null {
  const list = placeVoices(clips, place)
  if (!list.length) return null
  const pair = thenAndNow(list)
  return pair ? { kind: 'pair', ...pair } : { kind: 'one', now: list[list.length - 1] }
}

/** 저장된 녹음 메타 정리 — 알 수 없는 곳·모양은 거른다(녹음 파일 자체 검사는 화면 쪽에서). */
export function isPostcardVoiceMeta(raw: unknown): raw is PostcardVoiceMeta {
  if (!raw || typeof raw !== 'object') return false
  const value = raw as Record<string, unknown>
  return typeof value.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(value.id) && PLACES.some(place => place.id === value.place)
    && Number.isInteger(value.card) && Number(value.card) > 0 && Number.isFinite(value.createdAt)
}

/** 남은 길 — steps: 남은 걸음(놀이), plays: 남은 놀이 수, days: 남은 논 날(예전 기준), wait: 돌아오는 날까지 남은 날 */
export function tripRemaining(trip: Trip, growth: PlayGrowth, today: number | null): { steps: number; plays: number; days: number; wait: number } {
  const steps = TRIP_LENGTH - tripProgress(trip, growth)
  const plays = Math.max(0, trip.startPlays + TRIP_LENGTH - totalPlays(growth))
  const days = Math.max(0, trip.startDays + TRIP_LENGTH - (growth.playDays ?? 0))
  return { steps, plays: Math.min(plays, steps), days: Math.min(days, steps), wait: tripWaitDays(trip, today) }
}

/** 여행 안내 한 장 — 안내 띠의 문장·지도 말풍선의 남은 걸음·걸은 걸음을 한 번에 계산해 숫자가 서로 어긋나지 않게 한다. */
export interface TripReturnNote { steps: number; walked: number; wait: number; label: string }

/** 돌아오는 때를 아이 말로 — 「내일 돌아와요」 · 「놀이 2번 더 하면 돌아와요」 · 「놀이 2번 더 하고, 내일 돌아와요」 */
export function tripReturnNote(trip: Trip, growth: PlayGrowth, today: number | null): TripReturnNote {
  const { steps, wait } = tripRemaining(trip, growth, today)
  const left = Math.max(0, steps)
  const when = wait <= 0 ? '' : wait === 1 ? '내일' : `${wait}일 뒤에`
  const label = left <= 0 && !when ? '돌아왔어요'
    : left <= 0 ? `${when} 돌아와요`
    : !when ? `놀이 ${left}번 더 하면 돌아와요`
    : `놀이 ${left}번 더 하고, ${when} 돌아와요`
  return { steps: left, walked: TRIP_LENGTH - left, wait, label }
}

export function tripReturnLabel(trip: Trip, growth: PlayGrowth, today: number | null): string {
  return tripReturnNote(trip, growth, today).label
}

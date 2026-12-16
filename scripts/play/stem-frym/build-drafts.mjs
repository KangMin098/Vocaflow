// scripts/play/stem-frym/build-drafts.mjs
//
// FrYM(CC BY 4.0) 원천 10편의 **탐험 유닛 초안**(계약 판 6 §18 `ExplorationUnit` v1 모양) — 2026-12-17.
// ⚠️ 초안 파일만 만든다. DB(library_books.curation_metadata.play_stem_unit)에 쓰지 않는다 —
//   계약 판 6 은 중심 책이 `library_books` 행이고 `pages` 가 그 책의 쪽인데, FrYM 은 `library_articles` 원천 행이다.
//   여기서 `pages`·수 보기·`evidence_page` 는 **원천 본문 줄 번호**(content 를 '\n' 으로 나눠 1부터 센 줄)다.
//   중심 책 행(쪽·그림)이 생기기 전에는 앱에 올릴 수 없다 — 그림은 FrYM 원문에서 받지 않았다(images_excluded).
// 검수 기록은 review-20261217.json(유닛 id → GuideReview[])에서 붙인다 — 다시 만들어도 지우지 않는다.
// 실행: node scripts/play/stem-frym/build-drafts.mjs  → drafts-20261217.json (재실행 안전)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const P = (learnKo, q1, q2, homeTryKo, materialsKo, findAtHomeKo, misconceptionKo, abilities) =>
  ({ learnKo, questionsKo: [q1, q2], homeTryKo, materialsKo, findAtHomeKo, misconceptionKo, abilities })
const YN = ['yes', 'no']

const U = [
  { slug: 'moths', id: 'ff9d0217-9947-41dd-b356-e00967a6c867', title: 'The Secret Superpower of Moths: Sound-Absorbing Stealth Camouflage', doi: '10.3389/frym.2022.772840', topicKey: 'sound', island: 5,
    loop: { kind: 'compare_explain', question_en: 'A bat calls in the dark. Which room keeps the sound quiet: a bare hall or a room with soft carpets?', options: ['bare hall', 'soft room'], evidence_page: 15, check: { method: 'side_by_side', answer: 'soft room' }, estimate_scored: false, reason: '15줄 카펫·커튼이 소리를 먹는다 → 17줄 나방 털도 같은 일' },
    steps: { wonder: { en: 'Bats hunt with sound. How can a moth hide from a bat?', options: ['fly fast', 'soft fur'] },
      story: { en: 'Read about the moth and the bat.', pages: [3, 5, 9, 11, 17], options: [9, 3], answer: 9 },
      find_out: { en: 'Find the part that says moth fur takes in sound.', pages: [17], options: [17, 25], answer: 17 },
      really: { en: 'Is it true? A soft room has less echo than a bare room.', pages: [15], options: YN, answer: 'yes' },
      say_write: { en: 'Say and write two sentences about the moth.', options: ['Bats hunt with sound.', 'Moth fur takes in the sound.'] } },
    parent: P('나방의 털이 박쥐의 소리를 흡수해 숨는 방법을 소리의 반사와 견주어 알아봐요.', '왜 텅 빈 방에서는 목소리가 울릴까?', '나방은 귀가 없어도 어떻게 박쥐를 피할까?', '어른과 함께 집 안에서 빈 상자 안과 수건을 깐 상자 안에 대고 말해 보고 소리가 어떻게 다른지 들어 봐요.', '빈 상자 2개, 수건', '집 안에서 소리가 울리는 곳(욕실)과 덜 울리는 곳(이불 많은 방)을 찾아봐요.', '소리는 벽에 부딪혀도 그대로 사라진다고 생각하기 쉬워요 — 딱딱한 면에서는 튕겨 돌아오고 부드러운 면은 소리를 먹어요.', ['compare', 'infer']) },
  { slug: 'bees', rev: 2, id: '7f74bfb4-b8d5-44a8-80a0-f2215c67a0b4', title: 'Tricking the Bees: How Some Flowers Cheat', doi: '10.3389/frym.2022.745098', topicKey: 'pollination', island: 6,
    loop: { kind: 'investigate', question_en: 'Bees learned that white flowers have no food. Now there is a white flower and a purple flower. Which flower will the bees visit?', options: ['the white flower', 'the purple flower'], evidence_page: 31, check: { method: 'rechoose', answer: 'the purple flower' }, estimate_scored: false, reason: '29줄 흰색=먹이 없음 학습 → 31줄 흰·보라 시험에서 새 색(보라)을 고름' },
    steps: { wonder: { en: 'Some flowers have no food for bees. Why do bees still visit them?', options: ['they are tricked', 'they are lost'] },
      story: { en: 'Read how scientists trained bees.', pages: [3, 9, 11, 27, 29, 31], options: [29, 3], answer: 29 },
      find_out: { en: 'Put the tests in order: teach the bees, test with two flowers, test one color against two colors.', pages: [29, 31, 35], options: [31, 29, 35], answer: [29, 31, 35] },
      really: { en: 'Is it true? Bees can learn colors.', pages: [19, 23], options: YN, answer: 'yes' },
      say_write: { en: 'Say and write two sentences about the bee test.', options: ['The bees learned a color.', 'Some flowers trick the bees.'] } },
    parent: P('꿀 없는 꽃이 색으로 벌을 속이는 방법과, 과학자가 벌을 훈련해 알아낸 실험 순서를 따라가요.', '벌은 꽃을 무엇으로 알아볼까?', '먹이가 없는 꽃은 왜 여러 색일까?', '종이로 색 꽃 세 장을 만들어 하나에만 스티커를 붙이고, 가족이 몇 번 만에 「스티커 꽃」 색을 외우는지 놀이해 봐요.', '색종이, 스티커', '어른과 함께 집 근처 꽃밭이나 화분에서 꽃에 오는 곤충을 멀리서 지켜봐요(손으로 잡지 않아요).', '모든 꽃이 벌에게 꿀을 준다고 생각하기 쉬워요 — 꿀 없이 벌을 속이는 꽃도 있어요.', ['observe', 'sequence', 'predict']) },
  { slug: 'tree-tea', id: 'fc9763cc-57df-4ca1-9ad4-4d597c321855', title: 'How Trees Make Tea', doi: '10.3389/frym.2022.703704', topicKey: 'water', island: 5,
    loop: { kind: 'compare_explain', question_en: 'Rain falls through leaves, and rain runs down the trunk. Which way carries more water to the ground?', options: ['through the leaves', 'down the trunk'], evidence_page: 15, check: { method: 'side_by_side', answer: 'through the leaves' }, estimate_scored: false, reason: '15줄 가장 큰 흐름은 잎 사이로 떨어지는 throughfall' },
    steps: { wonder: { en: 'Rain falls on a tree. Where does the water go?', options: ['to the ground', 'into the sky'] },
      story: { en: 'Read about tree tea.', pages: [7, 11, 15, 19, 23], options: [15, 3], answer: 15 },
      find_out: { en: 'Find the part that says why tree tea has different colors.', pages: [19], options: [19, 27], answer: 19 },
      really: { en: 'Is it true? We should drink tree tea.', pages: [23], options: YN, answer: 'no' },
      say_write: { en: 'Say and write two sentences about tree tea.', options: ['Rain falls through the leaves.', 'The water takes things from the tree.'] } },
    parent: P('비가 나무 잎과 줄기를 지나며 「나무 차」가 되어 흙과 세균에게 가는 길을 알아봐요.', '비는 나무에서 어떤 길로 땅에 닿을까?', '나무 차는 왜 마시면 안 될까?', '어른과 함께 집 안 식탁에서 마른 잎 몇 장을 물컵에 넣고 하루 뒤 물 색이 어떻게 바뀌었는지 봐요(마시지 않아요).', '투명 컵, 물, 마른 잎', '비 오는 날 집 안 창가에서 나무에 떨어지는 빗물을 지켜봐요.', '비는 나무를 그냥 지나간다고 생각하기 쉬워요 — 잎과 줄기에서 여러 물질을 싣고 내려와요.', ['compare', 'observe']) },
  { slug: 'sound-note', rev: 2, id: '5926f7ed-87d2-41b4-973c-dfa0039eab85', title: 'How Long Is a Note? Simple Experiments to Understand Sound', doi: '10.3389/frym.2023.1094312', topicKey: 'sound', island: 6,
    loop: { kind: 'investigate', question_en: 'You spin a small metal nut inside a balloon faster. Will the sound go higher or lower?', options: ['higher', 'lower'], evidence_page: 103, check: { method: 'rechoose', answer: 'higher' }, estimate_scored: false, reason: '103줄 빨리 돌릴수록 진동수가 높아 소리가 높다' },
    steps: { wonder: { en: 'Put your fingers on your throat and hum. What do you feel?', options: ['it shakes', 'nothing'] },
      story: { en: 'Read how sound moves.', pages: [7, 9, 11, 15, 25], options: [7, 59], answer: 7 },
      find_out: { en: 'Find the part that says sound moves faster in water than in air.', pages: [31], options: [31, 65], answer: 31 },
      really: { en: 'Is it true? Loud sounds have strong shaking.', pages: [67], options: YN, answer: 'yes' },
      say_write: { en: 'Say and write two sentences about sound.', options: ['Sound is shaking.', 'Fast shaking makes a high sound.'] } },
    parent: P('소리가 떨림이고, 빠른 떨림은 높은 소리가 된다는 것을 몸과 간단한 실험으로 확인해요.', '목에 손을 대고 흥얼거리면 무엇이 느껴질까?', '소리는 공기와 물 중 어디서 더 빨리 갈까?', '어른과 함께 집 안에서 고무줄을 빈 상자에 걸어 팽팽하게·느슨하게 튕겨 보고 소리 높이를 견줘 봐요(고무줄은 얼굴에서 멀리 두고 튕겨요).', '빈 상자, 고무줄 2개', '집 안 물건(컵·냄비 뚜껑)을 숟가락으로 살짝 두드려 소리가 높은 것과 낮은 것을 찾아봐요.', '소리가 공기 자체가 날아가는 것이라 생각하기 쉬워요 — 공기는 제자리에서 떨고, 떨림이 전해져요.', ['observe', 'compare', 'predict']) },
  { slug: 'weather', id: '456ee9f4-bb99-4cc6-a039-f7182a654566', title: 'Predicting the Future: How Does a Weather Forecast Work?', doi: '10.3389/frym.2023.1185513', topicKey: 'weather', island: 6,
    loop: { kind: 'investigate', question_en: 'Water drops in a cloud bump and grow. What happens when they are too heavy?', options: ['they fall as rain', 'they go up'], evidence_page: 15, check: { method: 'rechoose', answer: 'they fall as rain' }, estimate_scored: false, reason: '15줄 물방울이 합쳐 커지면 무거워 떨어진다' },
    steps: { wonder: { en: 'Will it rain tomorrow? How do people know?', options: ['they guess', 'they measure'] },
      story: { en: 'Read how a forecast is made.', pages: [3, 11, 15, 23, 27, 35], options: [23, 43], answer: 23 },
      find_out: { en: 'Put the steps in order: measure the weather, run the model, tell people.', pages: [27, 31, 35], options: [35, 27, 31], answer: [27, 31, 35] },
      really: { en: 'Is it true? A forecast is always right.', pages: [39], options: YN, answer: 'no' },
      say_write: { en: 'Say and write two sentences about clouds and rain.', options: ['Clouds have water drops.', 'Heavy drops fall as rain.'] } },
    parent: P('구름 속 물방울이 비가 되는 과정과, 측정→모델→예보로 이어지는 일기예보 순서를 알아봐요.', '구름은 무엇으로 되어 있을까?', '일기예보가 가끔 틀리는 까닭은?', '일주일 동안 아침마다 하늘을 보고 해·구름·비 그림으로 날씨를 적고, 전날 예보와 맞았는지 표시해요.', '종이, 연필', '집 안 창가에서 아침과 저녁 하늘의 구름 모양이 어떻게 다른지 견줘 봐요.', '구름은 솜이나 연기라고 생각하기 쉬워요 — 아주 작은 물방울이 모인 거예요.', ['observe', 'sequence', 'predict']) },
  { slug: 'insects', rev: 2, id: '4dea261b-9fb0-43d5-a131-9ddeba506146', title: 'Insects—Nature’s Hidden Gems', doi: '10.3389/frym.2023.1093433', topicKey: 'living_things', island: 4,
    loop: { kind: 'why', question_en: 'Why do we need insects?', options: ['they help fruit grow', 'they are only pests'], evidence_page: 9, check: { method: 'rechoose', answer: 'they help fruit grow' }, estimate_scored: false, reason: '9줄 키위·크랜베리 등 열매는 곤충의 꽃가루받이 덕' },
    steps: { wonder: { en: 'Is every insect a pest?', options: YN },
      story: { en: 'Read about why insects matter.', pages: [3, 5, 9, 13, 17], options: [9, 25], answer: 9 },
      find_out: { en: 'Find the part that says why insects are losing their homes.', pages: [17], options: [17, 37], answer: 17 },
      really: { en: 'Is it true? Many insects help us.', pages: [9], options: YN, answer: 'yes' },
      say_write: { en: 'Say and write two sentences about insects.', options: ['Insects help fruit grow.', 'We can make homes for insects.'] } },
    parent: P('곤충이 열매와 생태계에 주는 도움과, 곤충이 줄어드는 까닭·우리가 할 수 있는 일을 알아봐요.', '곤충이 없으면 어떤 과일이 줄어들까?', '곤충은 왜 점점 줄어들까?', '어른과 함께 베란다 화분에 꽃이 피는 식물을 하나 기르며 찾아오는 곤충을 기록해요.', '꽃 화분, 공책', '어른과 함께 집 근처 공원에서 곤충을 멀리서 찾아 세어 봐요(만지지 않아요).', '곤충은 다 해롭다고 생각하기 쉬워요 — 대부분은 꽃가루받이·분해로 우리를 도와요.', ['observe', 'classify', 'count']) },
  { slug: 'solar-life', id: 'a41a47b4-5121-4b4a-90c3-ca9f3cee4a85', title: 'Solar-Powered Life: How Plants And Other Organisms Produce Their Own Food', doi: '10.3389/frym.2024.1337067', topicKey: 'plants', island: 5,
    loop: { kind: 'compare_explain', question_en: 'A plant and a person both need food. Who makes food from sunlight?', options: ['the plant', 'the person'], evidence_page: 3, check: { method: 'side_by_side', answer: 'the plant' }, estimate_scored: false, reason: '3줄 사람은 먹어서, 식물은 스스로 당을 만든다' },
    steps: { wonder: { en: 'Plants do not eat lunch. How do they get food?', options: ['from sunlight', 'from rocks'] },
      story: { en: 'Read how plants make food.', pages: [3, 5, 9, 35], options: [9, 23], answer: 9 },
      find_out: { en: 'Find what plants need to make food: sunlight, water, and what else?', pages: [9], options: ['carbon dioxide', 'sand'], answer: 'carbon dioxide' },
      really: { en: 'Is it true? Only plants can make food from sunlight.', pages: [5], options: YN, answer: 'no' },
      say_write: { en: 'Say and write two sentences about plants.', options: ['Plants use sunlight.', 'Plants make their own food.'] } },
    parent: P('식물이 햇빛·물·이산화탄소로 스스로 양분을 만드는 광합성을 사람의 먹기와 견줘 알아봐요.', '식물은 밥을 안 먹는데 어떻게 자랄까?', '햇빛을 못 받은 식물은 어떻게 될까?', '같은 화분 식물 잎 하나에 종이를 일주일 덮어 두고, 덮지 않은 잎과 색을 견줘 봐요.', '화분 식물, 종이, 집게', '집 안에서 해가 드는 창가 식물과 그늘 식물을 찾아 잎 색을 견줘 봐요.', '식물이 흙을 먹고 자란다고 생각하기 쉬워요 — 양분은 햇빛으로 스스로 만들어요.', ['compare', 'observe']) },
  { slug: 'seed-banks', rev: 2, id: 'f8c80b84-e2d1-4d8c-999d-fbd909a07bb3', title: 'Seed Banks: Storing the World’s Plants for the Future', doi: '10.3389/frym.2024.1204137', topicKey: 'plants', island: 4,
    loop: { kind: 'why', question_en: 'Why do people keep seeds in a cold, dark, dry place?', options: ['to keep them alive', 'to make them grow now'], evidence_page: 23, check: { method: 'rechoose', answer: 'to keep them alive' }, estimate_scored: false, reason: '23줄 빛·습기를 막은 닫힌 그릇에 보관' },
    steps: { wonder: { en: 'What if a plant disappears? Can we get it back?', options: ['keep its seeds', 'no way'] },
      story: { en: 'Read about seed banks.', pages: [7, 15, 21, 23, 25], options: [21, 31], answer: 21 },
      find_out: { en: 'Find the seed bank on an island in the Arctic Ocean.', pages: [25], options: [25, 17], answer: 25 },
      really: { en: 'Is it true? Seeds are kept away from light and water.', pages: [23], options: YN, answer: 'yes' },
      say_write: { en: 'Say and write two sentences about seed banks.', options: ['A seed bank keeps seeds.', 'Seeds stay cold and dry.'] } },
    parent: P('사라질지 모를 식물을 지키려고 씨앗을 춥고 어둡고 마른 곳에 모아 두는 씨앗 은행을 알아봐요.', '씨앗을 왜 춥고 마른 곳에 둘까?', '씨앗 은행은 식물이 자라는 곳과 가까울까, 멀까?', '과일에서 나온 씨앗을 말려 봉투에 이름과 날짜를 적어 나만의 씨앗 은행을 만들어요(작은 씨앗은 입에 넣지 않게 어른이 지켜봐요).', '종이봉투, 연필, 과일 씨앗', '집 부엌에서 씨앗이 든 음식(콩·쌀·참깨)을 찾아 어떻게 보관하는지 살펴봐요.', '씨앗은 죽은 알갱이라고 생각하기 쉬워요 — 조건이 맞으면 다시 싹트는 살아 있는 것이에요.', ['classify', 'infer']) },
  { slug: 'light-pollution', id: '9f3671a8-bb9f-43e7-b433-3d0859c85ec6', title: 'Light Pollution: Why We Need to Turn Off the Lights', doi: '10.3389/frym.2023.1137068', topicKey: 'light', island: 6,
    loop: { kind: 'investigate', question_en: 'Baby sea turtles go toward the brightest light. What happens near a bright city beach?', options: ['they go to the sea', 'they go to the city'], evidence_page: 33, check: { method: 'rechoose', answer: 'they go to the city' }, estimate_scored: false, reason: '33줄 새끼 거북은 달빛 반사를 따라가는데 도시 빛에 헷갈린다' },
    steps: { wonder: { en: 'Bright lights at night help people. Can they hurt animals?', options: YN },
      story: { en: 'Read about light at night.', pages: [3, 9, 17, 19, 33, 45], options: [33, 5], answer: 33 },
      find_out: { en: 'Find the part about insects and outdoor lamps.', pages: [27], options: [27, 11], answer: 27 },
      really: { en: 'Is it true? Light at night can make sleep shorter.', pages: [11], options: YN, answer: 'yes' },
      say_write: { en: 'Say and write two sentences about light at night.', options: ['Bright lights can trick animals.', 'We can turn off the lights.'] } },
    parent: P('밤의 인공 불빛이 사람의 잠과 바다거북·곤충 같은 동물에게 주는 영향을 알아봐요.', '밤에 불을 켜 두면 동물에게 어떤 일이 생길까?', '우리 집에서 끌 수 있는 불은 어디일까?', '저녁에 어른과 함께 집 안 불을 하나씩 끄며 창밖이 얼마나 어두워지는지 견줘 봐요.', '집 안 전등', '집 안 창가에서 밤에 켜진 바깥 불빛을 세어 봐요.', '불빛은 사람에게만 영향을 준다고 생각하기 쉬워요 — 동물도 빛으로 방향과 시간을 알아요.', ['observe', 'count', 'predict']) },
  { slug: 'tick-tock', id: '08f965fa-7738-46da-8da0-c6d3ae263613', title: 'Tick Tock! It Is Time For Bed!', doi: '10.3389/frym.2024.1355260', topicKey: 'body', island: 5,
    loop: { kind: 'compare_explain', question_en: 'One child reads a paper book at bedtime. One child looks at a bright screen. Who will feel sleepy first?', options: ['paper book', 'bright screen'], evidence_page: 15, check: { method: 'side_by_side', answer: 'paper book' }, estimate_scored: false, reason: '15·17줄 화면 빛이 멜라토닌을 막아 뇌가 낮으로 착각' },
    steps: { wonder: { en: 'Why do we feel sleepy at night?', options: ['the dark tells the body', 'the clock rings'] },
      story: { en: 'Read about the body clock.', pages: [3, 5, 7, 15, 21], options: [3, 29], answer: 3 },
      find_out: { en: 'Find the part that says screen light tricks the brain.', pages: [17], options: [17, 9], answer: 17 },
      really: { en: 'Is it true? Our body needs to recharge, like a battery.', pages: [21], options: YN, answer: 'yes' },
      say_write: { en: 'Say and write two sentences about sleep.', options: ['The dark helps me sleep.', 'Screen light keeps me awake.'] } },
    parent: P('몸 속 24시간 시계와, 자기 전 화면 빛이 잠을 늦추는 까닭을 알아봐요.', '밤이 되면 왜 졸릴까?', '자기 전에 화면을 보면 몸에 무슨 일이 생길까?', '일주일 동안 잠들기 30분 전 화면 대신 책 읽기를 하고, 잠든 시각을 달력에 적어 견줘 봐요.', '달력, 책', '집에서 밤에 빛을 내는 물건(휴대폰·TV·전등)을 찾아봐요.', '잠은 그냥 쉬는 시간이라 생각하기 쉬워요 — 자는 동안 몸이 자라고 기억을 정리해요.', ['compare', 'sequence']) },
]

const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.join(here, 'drafts-20261217.json')
const reviewsFile = path.join(here, 'review-20261217.json')
const reviews = fs.existsSync(reviewsFile) ? JSON.parse(fs.readFileSync(reviewsFile, 'utf8')) : {}

const units = U.map((u) => ({
  articleId: u.id,
  doi: u.doi,
  license: 'CC BY 4.0',
  attribution: `"${u.title}", Frontiers for Young Minds, https://kids.frontiersin.org/articles/${u.doi}, CC BY 4.0 — 유닛 문장은 새로 씀(변경)`,
  play_stem_unit: {
    version: 1,
    id: `stem-frym-${u.slug}`,
    topicKey: u.topicKey,
    island: u.island,
    centerBook: { id: u.id, title: u.title, source: 'frym' },
    loop: u.loop,
    steps: u.steps,
    parent: u.parent,
    status: 'draft',
    producer: 'ai:claude:stem-frym',
    contentRevision: u.rev ?? 1,
    reviews: reviews[`stem-frym-${u.slug}`] ?? [],
  },
}))

fs.writeFileSync(
  out,
  JSON.stringify({ _note: 'pages·수 보기·evidence_page = library_articles.content 줄 번호(1부터). 중심 책(library_books) 행 없음 → DB 미기록 · 초안', units }, null, 2) + '\n',
)
console.log(`초안 ${units.length}개 → ${path.relative(process.cwd(), out)}`)

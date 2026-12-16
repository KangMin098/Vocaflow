// apps/web/src/lib/play-factory/stem-pilots.ts
//
// 섬 4~6 고리 시범 3권 — 탐험 유닛 초안(PLAY_STORYWEAVER_STEM_DESIGN §4.2·§5.1). 모두 status draft. 검수 기록은 아래 AI_RECORDS(ai_review)뿐.
// 입력은 책 본문(library_books.illustrations[].alt), 주제 이름, 대상 섬 낱말뿐 — 수업안 문장은 읽지도 넣지도 않았다.
// 발행 전: 영어·사실·말투안전 사람 검수(계정 분리), 수업안 유사도 검사, 권리 확인(stem.ts unitPublishGate).

import { applyUnitEdit, type ExplorationUnit, type StemEvidenceCheck, type StemSimilarityCheck, type UnitEdit } from './stem'
import type { GuideReview } from './guide-pack'

// 2026-12-16 독립 AI 검수(ai_review — 사람 검수로 세지 않음). english·fact = Codex CLI(gpt-6-luna, 근거 쪽 그림 첨부), tone_safety = 별도 Claude 서브에이전트.
// 유사도 = 같은 주제 수업안 3개(원천에서 읽어 계산, 문장은 저장하지 않음). Busy Ants 2쪽 근거 = 두 AI 가 그림으로 거부(다리를 셀 수 없음) → 개정 2에서 8쪽 견주기로 바꿈.

const DRAFTS: readonly ExplorationUnit[] = [
  {
    version: 1,
    id: 'stem-pilot-i4-mango-tree',
    topicKey: 'plants',
    island: 4,
    centerBook: { id: 'e4886200-0a88-4863-9324-b004f98238be', title: 'The Mango Tree', source: 'storyweaver' },
    loop: { kind: 'why', question_en: 'Why can no one find the girl?', options: [3, 4, 5], evidence_page: 3, check: { method: 'rechoose', answer: 3 }, estimate_scored: false, reason: '3쪽 「No one can see me here」 — 나무 잎 속에 숨어서' },
    steps: {
      wonder: { en: 'A big tree has many leaves. Why can no one find the girl? Pick a picture.', options: [3, 4, 5] },
      story: { en: 'Listen and read The Mango Tree.', pages: [1, 2, 3, 4, 5, 6], options: [2, 4], answer: 2 },
      find_out: { en: 'The tree has many big leaves. The leaves hide her. Pick your answer again.', pages: [3], options: [3, 4, 5], answer: 3 },
      really: { en: 'Is it true? A dog can find you with its nose.', pages: [5], options: [5, 4], answer: 5 },
      say_write: { en: 'Say and write: She is in the tree because the leaves hide her.', options: ['She is in the tree because the leaves hide her.', 'No one can see her because of the leaves.'] },
    },
    parent: {
      learnKo: '큰 나무의 잎이 무엇을 가려 주는지 이야기 속에서 찾아봐요.',
      questionsKo: ['우리 동네에서 잎이 가장 많은 나무는 어디에 있을까?', '강아지는 숨은 사람을 어떻게 찾았을까?'],
      homeTryKo: '집 앞이나 공원에서 떨어진 잎 세 장을 주워 크기대로 놓아 봐요.',
      materialsKo: '떨어진 잎 3장',
      findAtHomeKo: '창밖에 보이는 나무에서 잎이 가장 많은 곳을 찾아 손가락으로 가리켜 봐요.',
      misconceptionKo: '나무는 겨울에도 늘 잎이 같다고 생각하기 쉬워요 — 잎이 떨어지는 나무도 있어요.',
      abilities: ['observe', 'infer'],
    },
    status: 'draft',
    contentRevision: 1,
  },
  {
    version: 1,
    id: 'stem-pilot-i5-busy-ants',
    topicKey: 'animals',
    island: 5,
    centerBook: { id: 'a19bfe12-cb12-4e24-907d-a8a6aecc636d', title: 'Busy Ants', source: 'lets_read' },
    loop: { kind: 'compare_explain', question_en: 'Which has more legs, an ant or a dog? How do you know?', options: ['ant', 'dog'], evidence_page: 2, check: { method: 'table_place', answer: 'ant' }, estimate_scored: false, reason: '개미 다리 6, 개 다리 4 — 2쪽 줄 선 개미 그림에서 다리를 세어 표에 놓는다' },
    steps: {
      wonder: { en: 'An ant is small. A dog is big. Which has more legs? Pick one.', options: ['ant', 'dog'] },
      story: { en: 'Listen and read Busy Ants.', pages: [1, 2, 4, 8, 9, 10], options: [2, 4], answer: 2 },
      find_out: { en: 'Count the legs of one ant. Count the legs of a dog. Put the numbers in the table.', pages: [2], options: [6, 4], answer: [6, 4] },
      really: { en: 'Is it true? Small animals are always weak.', pages: [8], options: [8, 9], answer: 8 },
      say_write: { en: 'Say and write two sentences: An ant has six legs. A dog has four legs, so the ant has more.', options: ['An ant has six legs.', 'A dog has four legs, so the ant has more.'] },
    },
    parent: {
      learnKo: '작은 개미와 큰 개의 다리를 세어 표로 견주어 봐요.',
      questionsKo: ['몸이 작으면 힘도 약할까?', '개미는 말 대신 무엇으로 서로 알려 줄까?'],
      homeTryKo: '가족의 다리 수와 강아지·고양이 그림의 다리 수를 종이 표에 적어 견주어 봐요.',
      materialsKo: '종이 한 장, 크레파스',
      findAtHomeKo: '집 안에서 다리가 넷인 물건(의자·탁자)을 찾아봐요.',
      misconceptionKo: '몸이 작으면 힘이 약하다고 생각하기 쉬워요 — 개미는 제 몸보다 무거운 것을 들어요.',
      abilities: ['count', 'compare'],
    },
    status: 'draft',
    contentRevision: 1,
  },
  {
    version: 1,
    id: 'stem-pilot-i6-missing-water',
    topicKey: 'water',
    island: 6,
    centerBook: { id: 'd0f4b721-c89c-45ac-a7c0-d0fed08a3fee', title: 'The Case of the Missing Water', source: 'storyweaver' },
    loop: { kind: 'investigate', question_en: 'What will happen if the rain comes?', options: [17, 18, 9], evidence_page: 18, check: { method: 'order_scenes', answer: [13, 17, 18] }, estimate_scored: false, reason: '13쪽 물이 찬 저수지 → 17쪽 비 → 18쪽 둑이 넘쳐 개울이 흐른다' },
    steps: {
      wonder: { en: 'The tank is dry. What will happen if the rain comes? Pick a picture.', options: [17, 18, 9] },
      story: { en: 'Listen to The Case of the Missing Water in three parts.', pages: [1, 2, 4, 5, 8, 12, 13, 14, 17, 18], options: [13, 2], answer: 13 },
      find_out: { en: 'Put the pictures in order: the full tank, the rain, the water runs down.', pages: [13, 17, 18], options: [17, 13, 18], answer: [13, 17, 18] },
      really: { en: 'Is it true? Water comes down from the top of the hill.', pages: [5, 18], options: [18, 9], answer: 18 },
      say_write: { en: 'Say and write three sentences about where the water went.', options: ['The water was in a tank up the hill.', 'Then the rain came.', 'The water ran down the stream.'] },
    },
    parent: {
      learnKo: '물이 어디에서 와서 어디로 흐르는지 이야기를 따라가며 알아봐요.',
      questionsKo: ['비가 오지 않으면 마을의 물은 어떻게 될까?', '물은 왜 위에서 아래로 흐를까?'],
      homeTryKo: '쟁반을 한쪽만 살짝 들고 물을 한 숟가락 부어 어느 쪽으로 흐르는지 봐요.',
      materialsKo: '쟁반, 물 한 컵, 숟가락, 수건',
      findAtHomeKo: '비 온 뒤 물이 모이는 곳을 집 주변에서 찾아봐요.',
      misconceptionKo: '물은 아무 데로나 흐른다고 생각하기 쉬워요 — 낮은 쪽으로 흘러요.',
      abilities: ['predict', 'sequence'],
    },
    status: 'draft',
    contentRevision: 1,
  },
]

const AI_RECORDS: Record<string, Pick<ExplorationUnit, 'reviews' | 'similarityCheck' | 'evidenceChecks'>> = {
  "stem-pilot-i4-mango-tree": {
    "reviews": [
      {
        "role": "english",
        "actor": "ai:codex-cli:stem-review",
        "at": "2026-12-16T08:30:00.000Z",
        "decision": "approved",
        "revision": 1,
        "note": "영어 문장은 초급 아동에게 자연스럽고, 3쪽의 나무에 숨은 아이와 5쪽의 개가 아이를 찾는 내용에 부합합니다. 선택지 숫자는 그림 페이지를 가리키는 것으로 보이며 정답과 일치합니다.",
        "reviewer_kind": "ai_review",
        "ai_model": "gpt-6-luna"
      },
      {
        "role": "fact",
        "actor": "ai:codex-cli:stem-review",
        "at": "2026-12-16T08:30:00.000Z",
        "decision": "changes_requested",
        "revision": 1,
        "note": "나뭇잎이 아이를 숨긴다는 설명은 3쪽에서 뒷받침되지 않습니다. 해당 쪽은 나무에 숨었고 아무도 볼 수 없다고만 합니다. 부모 오개념 문구는 인코딩이 깨져 판독할 수 없어 검토할 수 없습니다. (Codex 입력에서 한국어 보호자 칸이 깨져 읽혀 보호자 칸 사실 검수는 빠짐)",
        "reviewer_kind": "ai_review",
        "ai_model": "gpt-6-luna"
      },
      {
        "role": "tone_safety",
        "actor": "ai:claude-subagent:tone-safety",
        "at": "2026-12-16T08:30:00.000Z",
        "decision": "changes_requested",
        "revision": 1,
        "note": "homeTryKo '집 앞이나 공원에서 떨어진 잎 세 장을 주워' 와 findAtHomeKo 가 어른 동행 언급이 없어 혼자 밖에 나가는 것으로 읽힐 수 있음. '어른과 함께' 를 넣고, 잎은 집 안·창가에서 볼 수 있게 또는 가져온 잎으로 대체 권장. 어조는 따뜻하고 압박·두려움·효과 주장 없음, 고정관념 없음.",
        "safetyChecklist": false,
        "reviewer_kind": "ai_review",
        "ai_model": "claude-sonnet"
      }
    ],
    "similarityCheck": {
      "revision": 1,
      "score": 0.286,
      "ok": true,
      "flagged": 0,
      "plans": [
        9,
        20,
        30
      ],
      "at": "2026-12-16T08:30:00.000Z",
      "by": "ai:claude:stem-similarity"
    }
  },
  "stem-pilot-i5-busy-ants": {
    "reviews": [
      {
        "role": "english",
        "actor": "ai:codex-cli:stem-review",
        "at": "2026-12-16T08:30:00.000Z",
        "decision": "changes_requested",
        "revision": 1,
        "note": "질문과 단계 문장은 대체로 자연스럽습니다. 다만 책에서 인용한 2쪽은 개미가 줄지어 걷는다고만 하며 다리 수를 보여주거나 개와 비교하지 않습니다. 8쪽은 개미가 강하다고만 하므로 ‘Small animals are always weak’의 답 8도 페이지 근거가 부족합니다.",
        "reviewer_kind": "ai_review",
        "ai_model": "gpt-6-luna"
      },
      {
        "role": "fact",
        "actor": "ai:codex-cli:stem-review",
        "at": "2026-12-16T08:30:00.000Z",
        "decision": "changes_requested",
        "revision": 1,
        "note": "개미 6개·개 4개 다리라는 사실은 맞지만, 제시된 페이지 인용(2쪽)은 이를 뒷받침하지 않고 첨부 그림에서도 개미 다리를 셀 수 없습니다. 8쪽은 작은 동물이 강할 수 있음을 뒷받침합니다. 부모 오개념 문구는 인코딩이 깨져 판독할 수 없습니다. (Codex 입력에서 한국어 보호자 칸이 깨져 읽혀 보호자 칸 사실 검수는 빠짐)",
        "reviewer_kind": "ai_review",
        "ai_model": "gpt-6-luna"
      },
      {
        "role": "tone_safety",
        "actor": "ai:claude-subagent:tone-safety",
        "at": "2026-12-16T08:30:00.000Z",
        "decision": "approved",
        "revision": 1,
        "note": "집 안 활동(종이 표·크레파스·가구 다리 세기)으로 위험 요소 없음. 두려움·압박·능력 측정 표현 없음, 한국어 쉽고 따뜻함. '몸이 작으면 힘이 약할까' 질문은 오개념을 바로잡는 긍정적 구성.",
        "safetyChecklist": true,
        "reviewer_kind": "ai_review",
        "ai_model": "claude-sonnet"
      }
    ],
    "similarityCheck": {
      "revision": 1,
      "score": 0.182,
      "ok": true,
      "flagged": 0,
      "plans": [
        8,
        11,
        65
      ],
      "at": "2026-12-16T08:30:00.000Z",
      "by": "ai:claude:stem-similarity"
    },
    "evidenceChecks": [
      {
        "page": 2,
        "decision": "rejected",
        "actor": "ai:claude-subagent:evidence",
        "review": "ai_review",
        "ai_model": "claude-sonnet",
        "at": "2026-12-16T08:30:00.000Z",
        "revision": 1,
        "note": "2쪽에는 개미가 줄지어 약 50마리 보이지만 아주 작아 다리 6개를 셀 수 없다. 8쪽은 개미가 큰 초록 공을 들고 있어 힘센 근거로 적합하다."
      },
      {
        "page": 2,
        "decision": "rejected",
        "actor": "ai:codex-cli:evidence",
        "review": "ai_review",
        "ai_model": "gpt-6-luna",
        "at": "2026-12-16T08:30:00.000Z",
        "revision": 1,
        "note": "그림에서 개미 약 27마리가 줄을 이루어 보입니다. 하지만 각 개미의 다리는 선명하지 않아 한 마리의 여섯 다리를 셀 수 없습니다."
      }
    ]
  },
  "stem-pilot-i6-missing-water": {
    "reviews": [
      {
        "role": "english",
        "actor": "ai:codex-cli:stem-review",
        "at": "2026-12-16T08:30:00.000Z",
        "decision": "approved",
        "revision": 1,
        "note": "문장과 답·순서는 초급 아동에게 이해 가능하며, 13쪽의 가득 찬 탱크, 17쪽의 비, 18쪽의 아래로 흐르는 물 순서와 맞습니다.",
        "reviewer_kind": "ai_review",
        "ai_model": "gpt-6-luna"
      },
      {
        "role": "fact",
        "actor": "ai:codex-cli:stem-review",
        "at": "2026-12-16T08:30:00.000Z",
        "decision": "approved",
        "revision": 1,
        "note": "13·17·18쪽이 탱크의 물, 비, 개울로 흘러내리는 물의 순서를 뒷받침하고, 5·18쪽은 물이 언덕 위에서 아래로 흐른다는 설명을 지지합니다. 부모 문구는 인코딩 오류로 확인할 수 없습니다. (Codex 입력에서 한국어 보호자 칸이 깨져 읽혀 보호자 칸 사실 검수는 빠짐)",
        "reviewer_kind": "ai_review",
        "ai_model": "gpt-6-luna"
      },
      {
        "role": "tone_safety",
        "actor": "ai:claude-subagent:tone-safety",
        "at": "2026-12-16T08:30:00.000Z",
        "decision": "changes_requested",
        "revision": 1,
        "note": "findAtHomeKo '비 온 뒤 물이 모이는 곳을 집 주변에서 찾아봐요' 는 어른 동행 없이 밖에서 물웅덩이·배수구 근처로 가게 할 수 있어 '어른과 함께, 물가에 가까이 가지 말고' 추가 필요. 쟁반 실험(물 한 컵·숟가락·수건)은 안전하나 '물 한 숟가락만, 수건 옆에서' 정도 안내 권장. 이야기 쪽(14쪽 분노, 가뭄으로 떠난 가족)은 사용 쪽 범위에서는 수위 낮아 수용 가능.",
        "safetyChecklist": false,
        "reviewer_kind": "ai_review",
        "ai_model": "claude-sonnet"
      }
    ],
    "similarityCheck": {
      "revision": 1,
      "score": 0.2,
      "ok": true,
      "flagged": 0,
      "plans": [
        372,
        373,
        375
      ],
      "at": "2026-12-16T08:30:00.000Z",
      "by": "ai:claude:stem-similarity"
    }
  }
}

/** 개정 1 — 검수 기록까지 붙은 DB 씨앗 값(2026-12-16 적재). */
export const STEM_PILOT_UNITS_R1: readonly ExplorationUnit[] = DRAFTS.map((u) => ({ ...u, ...AI_RECORDS[u.id] }))

const AT_R2 = '2026-12-16T06:00:00.000Z'
// 개정 2 재검수 — english·fact = Codex CLI(gpt-6-luna, 근거 쪽 그림 첨부, 프롬프트는 UTF-8 파일을 stdin 으로 · 첫 줄 한국어 되읽기 확인 → 보호자 칸 사실 검수 포함), tone_safety = 별도 Claude 서브에이전트(sonnet).
// 개정 2 중간본에서 Codex fact 가 Mango 「코로 찾는다」·Busy Ants 「제 몸보다 무거운 것」을 지적해 같은 개정 안에서 고친 뒤 다시 받은 판정만 남긴다(Water 는 그 사이 바뀌지 않음).
const AI_RECORDS_R2: Record<string, { reviews: GuideReview[]; similarityCheck: StemSimilarityCheck; evidenceChecks?: StemEvidenceCheck[] }> = {
  'stem-pilot-i4-mango-tree': {
    reviews: [
      { role: 'english', actor: 'ai:codex-cli:stem-review', at: AT_R2, decision: 'approved', revision: 2, note: '질문과 안내 문장은 초급 아동이 이해하기 쉽고 자연스럽습니다. 답과 보기, 이야기 근거가 서로 맞으며, 마지막에 개가 아이를 찾는 내용도 이야기와 일치합니다.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'fact', actor: 'ai:codex-cli:stem-review', at: AT_R2, decision: 'approved', revision: 2, note: '이야기 글과 3·5쪽 그림은 아이가 망고나무에 숨어 처음에는 보이지 않았고, 마지막에는 할머니의 개가 찾았다는 내용을 뒷받침합니다. 보호자 칸의 잎 관찰·분류 활동과 계절에 따라 잎이 떨어지는 나무가 있다는 설명도 사실에 맞습니다.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'tone_safety', actor: 'ai:claude-subagent:tone-safety', at: AT_R2, decision: 'approved', revision: 2, note: 'homeTryKo 가 「어른과 함께 집 앞이나 공원에서」 잎을 줍도록 고쳐져 1차 반려 사유가 해소됐습니다. findAtHomeKo 는 창가에서 보는 활동이라 안전하고, 불·칼·작은 부품·약품이 없으며 어투도 따뜻합니다.', safetyChecklist: true, reviewer_kind: 'ai_review', ai_model: 'claude-sonnet' },
    ],
    similarityCheck: { revision: 2, score: 0, ok: true, flagged: 0, plans: [9, 20, 30], at: AT_R2, by: 'ai:claude:stem-similarity' },
  },
  'stem-pilot-i5-busy-ants': {
    reviews: [
      { role: 'english', actor: 'ai:codex-cli:stem-review', at: AT_R2, decision: 'approved', revision: 2, note: '질문과 보기의 ant/ball 이 8쪽 그림과 잘 맞고, 초급 아동이 이해하기 쉬운 표현입니다. 마지막 문장도 개미가 자기보다 큰 공을 드는 그림에서 작은 몸과 힘의 관계를 자연스럽게 이끌어 냅니다.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'fact', actor: 'ai:codex-cli:stem-review', at: AT_R2, decision: 'approved', revision: 2, note: '8쪽 그림은 개미가 몸보다 큰 공을 드는 모습을 보여 주고, 본문은 개미의 힘과 근육을 말하므로 근거가 맞습니다. 보호자 칸의 냄새 의사소통은 4쪽, 작은 틈으로 들어가는 내용은 9쪽 글에 뒷받침되고 활동 제안에 사실 문제가 없습니다.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'tone_safety', actor: 'ai:claude-subagent:tone-safety', at: AT_R2, decision: 'approved', revision: 2, note: 'homeTryKo·materialsKo(종이·크레파스·빈 상자)는 집 안의 안전한 물건이고 불·칼·작은 부품·약품이 없습니다. 「small animals are always weak」는 반박할 대상으로 쓰였고 misconceptionKo 가 바로잡아 고정관념·효과 단정이 없습니다.', safetyChecklist: true, reviewer_kind: 'ai_review', ai_model: 'claude-sonnet' },
    ],
    similarityCheck: { revision: 2, score: 0, ok: true, flagged: 0, plans: [8, 11, 65], at: AT_R2, by: 'ai:claude:stem-similarity' },
    evidenceChecks: [{ page: 8, decision: 'confirmed', actor: 'ai:codex-cli:evidence', review: 'ai_review', ai_model: 'gpt-6-luna', at: AT_R2, revision: 2, note: '8쪽 그림 — 개미가 제 몸보다 큰 초록 공을 들고 있다. 크기 견주기와 「작아도 힘이 세다」 근거로 맞다(다리 세기 근거는 개정 2에서 뺌).' }],
  },
  'stem-pilot-i6-missing-water': {
    reviews: [
      { role: 'english', actor: 'ai:codex-cli:stem-review', at: AT_R2, decision: 'approved', revision: 2, note: '질문과 지시문은 초급 아동이 이해하기 쉬운 자연스러운 영어입니다. 그림 고르기와 순서 배열의 정답도 찬 저수지→비→물이 흘러내림의 흐름과 맞습니다.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'fact', actor: 'ai:codex-cli:stem-review', at: AT_R2, decision: 'approved', revision: 2, note: '본문과 그림은 위쪽 저수지가 차 있고 비가 온 뒤 둑을 넘은 물이 개울을 따라 내려가는 내용을 뒷받침합니다. 보호자 칸도 물이 낮은 쪽으로 흐른다는 설명과 안전 주의가 타당하며, 쟁반 실험은 어른과 함께 소량의 물로 하도록 안내합니다.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'tone_safety', actor: 'ai:claude-subagent:tone-safety', at: AT_R2, decision: 'approved', revision: 2, note: 'homeTryKo 는 어른과 함께 쟁반·수건·물 한 숟가락으로 실내에서 하도록 바뀌었고, findAtHomeKo 는 「어른과 함께」와 「물웅덩이와 배수구에는 가까이 가지 않아요」를 넣어 1차 반려 사유가 해소됐습니다. 어투도 부담 없이 따뜻합니다.', safetyChecklist: true, reviewer_kind: 'ai_review', ai_model: 'claude-sonnet' },
    ],
    similarityCheck: { revision: 2, score: 0.2, ok: true, flagged: 0, plans: [372, 373, 375], at: AT_R2, by: 'ai:claude:stem-similarity' },
  },
}

// ── 개정 2(2026-12-16) — 개정 1 AI 검수의 수정 요청 반영. applyUnitEdit 으로만 만든다(개정 +1). ──
export const REVISION_2_EDITOR = 'ai:claude:stem-revision'
export const REVISION_2_EDITS: Record<string, UnitEdit> = {
  // fact: 「잎이 숨겨 준다」는 3쪽 글에 없다 → 3쪽 글 그대로(나무에 숨어서 아무도 못 본다). 「코로 찾는다」도 5쪽 그림에 없어 글(개가 찾는다)로. tone_safety: 밖 활동은 어른과 함께, 찾기는 창가에서.
  'stem-pilot-i4-mango-tree': {
    steps: {
      wonder: 'The mango tree is big. Why can no one find the girl? Pick a picture.',
      find_out: 'She hides in the big mango tree. No one can see her there. Pick your answer again.',
      really: 'Is it true? At last, the dog finds her.',
      say_write: 'Say and write: No one can find her because she hides in the mango tree.',
    },
    stepFields: { say_write: { options: ['She hides in the mango tree.', 'No one can see her in the tree.'] } },
    loop: { reason: '3쪽 「I like to hide in the mango tree. No one can see me here」 — 큰 망고나무에 숨어서' },
    parent: {
      learnKo: '아이가 왜 아무에게도 안 보였는지 이야기의 글과 그림에서 찾아봐요.',
      questionsKo: ['숨바꼭질할 때 큰 나무는 왜 좋은 숨을 곳일까?', '이야기 끝에 누가 아이를 찾았을까? 어떻게 찾았을지 함께 짐작해 봐요.'],
      homeTryKo: '어른과 함께 집 앞이나 공원에서 떨어진 잎 세 장을 주워 와서, 집에서 크기대로 놓아 봐요.',
      findAtHomeKo: '창가에서 밖에 보이는 나무를 보고, 잎이 가장 많은 곳을 손가락으로 가리켜 봐요.',
    },
  },
  // english·fact: 2쪽 그림에서 개미 다리를 셀 수 없다(두 AI 거부) → 그림이 보여 주는 견주기로 바꾼다: 8쪽 개미가 제 몸보다 큰 공을 든다.
  'stem-pilot-i5-busy-ants': {
    loop: {
      question_en: 'Which is bigger, the ant or the ball it carries? What does that tell you?',
      options: ['ant', 'ball'],
      evidence_page: 8,
      check: { method: 'table_place', answer: 'ball' },
      reason: '8쪽 그림 — 개미가 제 몸보다 큰 초록 공을 들고 있다(글: I may look very tiny to you, but I am very strong) → 작아도 힘이 세다',
    },
    steps: {
      wonder: 'An ant is very small. Can it carry something big? Which is bigger, the ant or the ball? Pick one.',
      find_out: 'Look at the ant and the ball. Which is small? Which is big? Put them in the table.',
      say_write: 'Say and write two sentences: The ant is small. It carries a big ball, so it is strong.',
    },
    stepFields: {
      wonder: { options: ['ant', 'ball'] },
      find_out: { pages: [8], options: ['ant', 'ball'], answer: ['ant', 'ball'] },
      say_write: { options: ['The ant is small.', 'It carries a big ball, so it is strong.'] },
    },
    abilities: ['observe', 'compare'],
    parent: {
      learnKo: '작은 개미와 개미가 든 공의 크기를 그림에서 견주어 보고, 작아도 힘이 셀 수 있는지 이야기해요.',
      homeTryKo: '종이에 작은 개미와 큰 공을 그리고, 빈 상자처럼 가벼운 물건을 들어 보며 「작아도 큰 것을 들 수 있을까?」 이야기해요.',
      materialsKo: '종이 한 장, 크레파스, 빈 상자',
      findAtHomeKo: '집 안에서 작은 것과 큰 것을 하나씩 찾아 나란히 놓아 봐요.',
      misconceptionKo: '몸이 작으면 힘이 약하다고 생각하기 쉬워요 — 책 속 개미는 작아도 제 몸보다 큰 공을 들 만큼 힘이 세요.',
    },
  },
  // tone_safety: 어른과 함께, 물웅덩이·배수구에 가까이 가지 않기, 쟁반 실험은 물 한 숟가락만·수건 옆에서.
  'stem-pilot-i6-missing-water': {
    parent: {
      homeTryKo: '어른과 함께 쟁반 한쪽만 살짝 들고, 수건을 옆에 둔 채 물을 한 숟가락만 부어 어느 쪽으로 흐르는지 봐요.',
      findAtHomeKo: '비 온 뒤 어른과 함께 창밖이나 집 앞에서 물이 어느 쪽으로 흘러가는지 살펴봐요. 물웅덩이와 배수구에는 가까이 가지 않아요.',
    },
  },
}

/** 개정 2 본문(검수 기록 제외) — 개정 1 에 applyUnitEdit. */
export const STEM_PILOT_UNITS_R2_DRAFT: readonly ExplorationUnit[] = STEM_PILOT_UNITS_R1.map((u) => applyUnitEdit(u, REVISION_2_EDITS[u.id] ?? {}, REVISION_2_EDITOR).unit)

export const STEM_PILOT_UNITS_R2: readonly ExplorationUnit[] = STEM_PILOT_UNITS_R2_DRAFT.map((u) => {
  const r = AI_RECORDS_R2[u.id]
  return r ? { ...u, reviews: [...(u.reviews ?? []), ...r.reviews], similarityCheck: r.similarityCheck, evidenceChecks: r.evidenceChecks ? [...(u.evidenceChecks ?? []), ...r.evidenceChecks] : u.evidenceChecks } : u
})

// ── 개정 3(2026-12-16) — 라운드 2 지시 §4: 밖 활동은 「어른과 함께」·물가 빼기, Busy Ants 근거 쪽은 셀 수 있는 대상(개미 1·공 1, 겹치지 않음)만. ──
// 8쪽 그림 확인: 개미 한 마리가 초록 공 하나를 들고 있다(대상 2개 · 서로 겹치지 않음). 고리는 개정 2의 견주기 그대로.
export const REVISION_3_EDITOR = 'ai:claude:stem-revision'
export const REVISION_3_EDITS: Record<string, UnitEdit> = {
  'stem-pilot-i4-mango-tree': {
    parent: {
      homeTryKo: '어른과 함께 집 앞 길이나 공원 풀밭에서 떨어진 잎 세 장을 주워 와서, 집에서 크기대로 놓아 봐요. 연못이나 개울 같은 물가에는 가지 않아요.',
    },
  },
  'stem-pilot-i5-busy-ants': {
    steps: {
      find_out: 'Look at page 8. There is one ant and one ball. Which is small? Which is big? Put them in the table.',
    },
    // Codex fact(개정 3 중간본): 글은 「strong」만 말하고 공을 든다는 것은 그림 — 그림과 글을 잇는 추론임을 밝힌다.
    loop: { reason: '8쪽 그림 — 개미 한 마리가 제 몸보다 큰 초록 공 하나를 들고 있다(대상 2개, 겹치지 않음). 글은 「I may look very tiny to you, but I am very strong」 → 그림과 글을 이어 「작아도 힘이 세다」를 추론' },
    parent: {
      learnKo: '책 8쪽 그림에서 작은 개미와 개미가 든 공의 크기를 견주어 보고, 글(「작아 보여도 힘이 세다」)과 이어 작아도 힘이 셀 수 있는지 이야기해요.',
      misconceptionKo: '몸이 작으면 힘이 약하다고 생각하기 쉬워요 — 책 그림 속 개미는 작아도 제 몸보다 큰 공을 들고 있고, 글에서도 힘이 세다고 말해요.',
    },
  },
  // 물가 빼기 — 밖에서 물 흐름 찾기를 집 안 창가 관찰로 바꾼다.
  'stem-pilot-i6-missing-water': {
    parent: {
      homeTryKo: '집 안 식탁 위에서 어른과 함께 쟁반 한쪽만 살짝 들고, 수건을 옆에 둔 채 물을 한 숟가락만 부어 어느 쪽으로 흐르는지 봐요.',
      findAtHomeKo: '비 오는 날 집 안 창가에서, 유리창에 맺힌 빗방울이 어느 쪽으로 흘러내리는지 함께 살펴봐요.',
    },
  },
}

/** 개정 3 본문(검수 기록 제외) — 개정 2 에 applyUnitEdit. */
export const STEM_PILOT_UNITS_R3_DRAFT: readonly ExplorationUnit[] = STEM_PILOT_UNITS_R2.map((u) => applyUnitEdit(u, REVISION_3_EDITS[u.id] ?? {}, REVISION_3_EDITOR).unit)

const AT_R3 = '2026-12-16T11:00:00.000Z'
// 개정 3 재검수(ai_review — 사람 검수로 세지 않음) · 세 검수자 모두 다름(영어 ≠ 사실):
//   english = 별도 Claude 서브에이전트(opus) · fact = Codex CLI(gpt-6-luna, 근거 쪽 그림 7장 첨부, 입력 JSON 을 UTF-8 프롬프트 안에 넣어 stdin 으로 — 첫 줄 한국어 되읽기 일치 확인) · tone_safety = 별도 Claude 서브에이전트(sonnet).
//   Codex 가 파일을 셸로 읽으면 한국어가 깨진다(중간 시도 2회 기각 — 「깨져 확인 불가」) → 파일 읽기 금지·프롬프트 안 JSON 만으로 받은 판정만 남긴다. 유사도는 개정 3 unitTexts 로 다시 잼(0.25 이하).
const AI_RECORDS_R3: Record<string, { reviews: GuideReview[]; similarityCheck: StemSimilarityCheck; evidenceChecks?: StemEvidenceCheck[] }> = {
  'stem-pilot-i4-mango-tree': {
    reviews: [
      { role: 'english', actor: 'ai:claude-subagent:stem-english', at: AT_R3, decision: 'approved', revision: 3, note: '영어 문장이 모두 문법적으로 맞고 아이 수준에 맞습니다. 정답 3쪽(숨기), 5쪽(개가 찾음), say_write 문장이 책 본문(3·5쪽)과 맞습니다.', reviewer_kind: 'ai_review', ai_model: 'claude-opus' },
      { role: 'fact', actor: 'ai:codex-cli:stem-fact', at: AT_R3, decision: 'approved', revision: 3, note: '3쪽에서 아이가 망고나무에 숨고 아무도 보지 못한다고 하며, 5쪽에서 개가 아이를 찾는다는 내용이 글과 그림에 맞아요. 집 앞이나 공원에서 하는 활동은 어른과 함께하고 물가를 피하도록 안내되어 있어요.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'tone_safety', actor: 'ai:claude-subagent:tone-safety', at: AT_R3, decision: 'approved', revision: 3, note: '어조가 따뜻하고 부담이 없으며, 낙인이나 학습 효과 단정도 없어요. 야외 활동에 「어른과 함께」가 있고 장소는 길이나 공원 풀밭입니다. 연못·개울 같은 물가에는 가지 않는다고 분명히 적었고, 준비물은 떨어진 잎뿐이라 안전합니다.', safetyChecklist: true, reviewer_kind: 'ai_review', ai_model: 'claude-sonnet' },
    ],
    similarityCheck: { revision: 3, score: 0, ok: true, flagged: 0, plans: [9,  20,  30], at: AT_R3, by: 'ai:claude:stem-similarity' },
  },
  'stem-pilot-i5-busy-ants': {
    reviews: [
      { role: 'english', actor: 'ai:claude-subagent:stem-english', at: AT_R3, decision: 'approved', revision: 3, note: '8쪽 그림에서 개미가 제 몸보다 큰 초록 공을 들고 있어 정답 ball과 「small/strong」 추론이 그림·글(「tiny... very strong」)과 맞습니다. 「Is it true? Small animals are always weak.」를 8쪽으로 반박하는 구성도 자연스럽습니다.', reviewer_kind: 'ai_review', ai_model: 'claude-opus' },
      { role: 'fact', actor: 'ai:codex-cli:stem-fact', at: AT_R3, decision: 'approved', revision: 3, note: '8쪽 그림에는 서로 겹치지 않는 개미 1마리와 큰 초록 공 1개, 총 2개의 비교 대상이 보여요. 그림의 크기 비교와 글의 ‘작아 보여도 강하다’는 내용으로 추론하는 설명이 적절해요.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'tone_safety', actor: 'ai:claude-subagent:tone-safety', at: AT_R3, decision: 'approved', revision: 3, note: '「작아도 힘이 셀 수 있다」는 메시지가 격려하는 어조이고 부담이 없어요. 집 안 활동은 종이, 크레파스, 빈 상자만 쓰므로 불, 칼·가위, 작은 부품, 화학물질이 없습니다. 야외 활동과 물가 활동도 없어요.', safetyChecklist: true, reviewer_kind: 'ai_review', ai_model: 'claude-sonnet' },
    ],
    similarityCheck: { revision: 3, score: 0, ok: true, flagged: 0, plans: [8,  11,  65], at: AT_R3, by: 'ai:claude:stem-similarity' },
    evidenceChecks: [{ page: 8, decision: 'confirmed', actor: 'ai:codex-cli:evidence', review: 'ai_review', ai_model: 'gpt-6-luna', at: AT_R3, revision: 3, note: '8쪽 그림 — 셀 대상 개미 1마리·초록 공 1개(모두 2개, 서로 겹치지 않음). 크기 견주기 근거로 맞다.' }],
  },
  'stem-pilot-i6-missing-water': {
    reviews: [
      { role: 'english', actor: 'ai:claude-subagent:stem-english', at: AT_R3, decision: 'approved', revision: 3, note: '13쪽(물 찬 저수지)→17쪽(비)→18쪽(둑이 넘쳐 물이 흘러내림) 순서와 영어 문장이 본문과 맞고 문법도 맞습니다. 보완 제안: wonder 의 「The tank is dry」는 1쪽 마을 저수지, 13쪽은 언덕 위 다른 저수지이므로 화면에서 두 저수지를 구분해 주면 좋습니다.', reviewer_kind: 'ai_review', ai_model: 'claude-opus' },
      { role: 'fact', actor: 'ai:codex-cli:stem-fact', at: AT_R3, decision: 'approved', revision: 3, note: '13쪽의 찬 저수지, 17쪽의 비, 18쪽의 둑 넘침과 아래로 흐르는 개울 순서가 글과 그림에 맞아요. 활동과 집에서 찾기는 모두 실내에서 하도록 안내되어 있어 물가에 가는 활동이 없어요.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'tone_safety', actor: 'ai:claude-subagent:tone-safety', at: AT_R3, decision: 'approved', revision: 3, note: '어조는 차분하고 불안을 부추기는 표현이 없습니다. 물 활동은 집 안 식탁에서 어른과 함께 숟가락 한 숟갈만 쓰고 수건을 옆에 두는 방식이라 물가 활동이 아닙니다. 빗방울 관찰도 집 안 창가에서 하고, 불·칼·작은 부품·화학물질도 없어요.', safetyChecklist: true, reviewer_kind: 'ai_review', ai_model: 'claude-sonnet' },
    ],
    similarityCheck: { revision: 3, score: 0.2, ok: true, flagged: 0, plans: [372,  373,  375], at: AT_R3, by: 'ai:claude:stem-similarity' },
  },
}

export const STEM_PILOT_UNITS_R3: readonly ExplorationUnit[] = STEM_PILOT_UNITS_R3_DRAFT.map((u) => {
  const r = AI_RECORDS_R3[u.id]
  return r ? { ...u, reviews: [...(u.reviews ?? []), ...r.reviews], similarityCheck: r.similarityCheck, evidenceChecks: r.evidenceChecks ? [...(u.evidenceChecks ?? []), ...r.evidenceChecks] : u.evidenceChecks } : u
})

// ── 개정 4(2026-12-16) — 개정 3 english 검수의 보완 제안: 1쪽 「The tank」(마을 저수지, 말라 감)와 13쪽 언덕 위 저수지(가득 참)를 화면 글에서 구분한다.
// 글 수준 편집만(steps.*.en) — 쪽·보기·정답·고리는 그대로. Missing Water 하나만 바뀐다(다른 두 유닛은 개정 3 유지).
export const REVISION_4_EDITOR = 'ai:claude:stem-revision'
export const REVISION_4_EDITS: Record<string, UnitEdit> = {
  'stem-pilot-i6-missing-water': {
    steps: {
      wonder: 'The tank in the village is dry. What will happen if the rain comes? Pick a picture.',
      find_out: 'Put the pictures in order: the full tank up the hill, the rain, the water runs down.',
    },
  },
}

/** 개정 4 본문(검수 기록 제외) — 개정 3 에 applyUnitEdit(편집 없는 유닛은 개정 그대로). */
export const STEM_PILOT_UNITS_R4_DRAFT: readonly ExplorationUnit[] = STEM_PILOT_UNITS_R3.map((u) => (REVISION_4_EDITS[u.id] ? applyUnitEdit(u, REVISION_4_EDITS[u.id]!, REVISION_4_EDITOR).unit : u))

const AT_R4 = '2026-12-16T13:00:00.000Z'
// 개정 4 재검수(ai_review — 사람 검수로 세지 않음) · 검수자 셋 모두 다름: english = 별도 Claude 서브에이전트(opus) · fact = Codex CLI(gpt-6-luna, UTF-8 stdin 프롬프트 안 JSON · ECHO 한국어 일치) · tone_safety = 별도 Claude 서브에이전트(sonnet). 유사도는 개정 4 unitTexts 로 다시 잼.
const AI_RECORDS_R4: Record<string, { reviews: GuideReview[]; similarityCheck: StemSimilarityCheck }> = {
  'stem-pilot-i6-missing-water': {
    reviews: [
      { role: 'english', actor: 'ai:claude-subagent:stem-english', at: AT_R4, decision: 'approved', revision: 4, note: "wonder 의 'The tank in the village'와 find_out 의 'the full tank up the hill'로 1쪽 마을 저수지와 13쪽 언덕 위 저수지가 분명히 구분되고, 정답 순서 [13,17,18]·18쪽 근거·책 본문과 맞습니다. 1쪽 원문은 'almost dry'라 'dry'는 단순화지만 초급용으로 허용할 만합니다.", reviewer_kind: 'ai_review', ai_model: 'claude-opus' },
      { role: 'fact', actor: 'ai:codex-cli:stem-fact', at: AT_R4, decision: 'approved', revision: 4, note: '영어 문장과 장면 순서는 책 쪽 글로 뒷받침됩니다. 근거 쪽 5·13·17·18은 언덕 위 저수지, 비, 물의 흐름에 맞고 evidence_page 18도 둑이 넘쳐 개울이 흐르는 주장에 맞습니다. 보호자 칸의 물이 낮은 쪽으로 흐른다는 설명과 쟁반 관찰 활동은 상식에 부합합니다.', reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' },
      { role: 'tone_safety', actor: 'ai:claude-subagent:tone-safety', at: AT_R4, decision: 'approved', revision: 4, note: '어조가 따뜻하고 부담이 없으며 낙인·효과 단정이 없습니다. 활동은 집 안 식탁에서 어른과 함께 물 한 숟가락·수건, 창가에서 빗방울 보기뿐이라 불·칼·작은 부품·화학물질·물가 활동이 없습니다.', safetyChecklist: true, reviewer_kind: 'ai_review', ai_model: 'claude-sonnet' },
    ],
    similarityCheck: { revision: 4, score: 0.2, ok: true, flagged: 0, plans: [372, 373, 375], at: AT_R4, by: 'ai:claude:stem-similarity' },
  },
}

export const STEM_PILOT_UNITS: readonly ExplorationUnit[] = STEM_PILOT_UNITS_R4_DRAFT.map((u) => {
  const r = AI_RECORDS_R4[u.id]
  return r ? { ...u, reviews: [...(u.reviews ?? []), ...r.reviews], similarityCheck: r.similarityCheck } : u
})

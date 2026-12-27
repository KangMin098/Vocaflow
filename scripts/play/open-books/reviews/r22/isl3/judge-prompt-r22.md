# 섬 3 유닛 맞춤 이야기 — AI 검수 지시 (열리는 책 12차 · 두 AI 따로)

너는 서로 다른 두 AI 검수자 중 하나다. 글을 쓴 판정자가 아니며 다른 검수자의 답을 보지 않는다. 기록은 `ai_review`(사람 확인 아님).
입력 파일(따로 받는다)의 `stories[]` — 섬 3(파닉스 섬) 아이(섬 1~2 를 마친 8~10살 한국 첫 영어 학습자)에게 어른·소리가 읽어 주거나 아이가 혼자 읽을 책. 7~10쪽, 쪽마다 한두 문장.
쪽마다 `picture.words`(낱말 그림 칸 → 그림 꾸러미 `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r12/packet3/packet.json` 의 `words[<낱말>]` PNG — 낱말 둘이면 **서로 떨어진 카드 두 장**이 흰 무대에 나란히)와 `text`, 그리고 읽고 난 뒤 질문 `question`.
낱말이 배운 낱말 안인지·처음 열리는 코스·파닉스 비율은 검사기가 따로 잰다 — 너는 판정하지 않는다.

섬 3 낱말에는 아직 그림이 없어 쪽 그림은 섬 1~2 카드다. 그래서 글은 **말하는 이의 생각·마음 말**(I think · I like · I want · I need · I wish · I hope · I feel · I remember · I know · Look!)로 그림 속 사물을 감쌀 수 있다 — 이런 말 자체는 그림에 보이지 않아도 된다. 다만 그 문장이 「있다·하고 있다·이런 색/수/크기다」라고 말하는 것은 그림에 실제로 보여야 한다.

## 할 것 — 편마다

1. **그 편의 쪽 그림을 모두 직접 연다**(PNG). 그림을 보지 않고 판정하지 않는다.
2. 넷을 판정한다:
   - `picture_match` — 쪽마다 글(두 문장이면 둘 다)이 그 쪽 그림에 실제로 보이는 것을 말하는가. 없는 사물·장소·사건을 있다고 함 · 다른 색·수 · 그림에 없는 동작 · 그림과 맞지 않는 성질(크기·온도·부드러움) · 떨어진 두 카드 사이 관계(in/on/with·소유·위치·함께 하는 동작) = 불일치. 생각·마음 말 자체는 불일치가 아니다.
   - `language_ok` — 바르고 자연스러운 영어인가(관사·복수·어순·대문자·문장부호·낱말 쓰임 — 예: 기린 목에 big 대신 long)
   - `kid_ok` — 아이용인가(겁·슬픔으로 끝남·어른 주제 없음), 쪽당 짧은 한두 문장, 이야기 흐름이 있는가
   - `question_ok` — `prompt_ko` 가 쉬운 한국어이고, `choices`(쪽 번호 0부터)의 그림이 서로 다르며, `answer`(choices 안 자리) 쪽이 글·그림으로 **하나뿐인 정답**인가
3. 넷 모두 맞으면 `verdict: "pass"`, 아니면 `"fail"` 과 `why`(쪽 번호·문장·까닭).

## 출력

`{ "model": "<실제 모델 이름>", "reviewed_at": "<ISO>", "stories": [ { "id", "picture_match": true, "language_ok": true, "kid_ok": true, "question_ok": true, "verdict": "pass", "why": "본 그림·근거 한두 줄" } ] }` — 입력의 모든 편. 출력 파일 경로는 따로 받는다.

## 이번 회차(22차) 실행 메모
- 그림 카드는 이 메시지에 이미지로 첨부했다. 첨부 순서 = 낱말 순서: sun, hat, wind, jacket, snow, coat, soccer, park, bottle, puppy, door, mom, house, sky, car, bus, rose. 파일 경로를 따로 열 필요는 없다(열어도 된다).
- 파일을 쓰지 말고, 위 출력 형식의 JSON 하나만 마지막 답으로 낸다(코드 펜스 없이). model 에는 실제 모델 이름.
- 입력 stories JSON:

{
 "stories": [
  {
   "id": "unit-fit3-i3-l11-u3",
   "unitNo": 3,
   "unit": "i3-l11-u3",
   "title": "Think, Think! The Weather Can Change",
   "title_ko": "생각해 봐! 날씨가 바뀌면",
   "premeet": [],
   "pages": [
    {
     "n": 1,
     "picture": {
      "words": [
       "sun"
      ]
     },
     "text": "The sun! I think the weather is hot."
    },
    {
     "n": 2,
     "picture": {
      "words": [
       "hat"
      ]
     },
     "text": "Think, think! I choose a green hat."
    },
    {
     "n": 3,
     "picture": {
      "words": [
       "wind"
      ]
     },
     "text": "The weather can change. Is the wind cold?"
    },
    {
     "n": 4,
     "picture": {
      "words": [
       "jacket"
      ]
     },
     "text": "Think, think! I choose a blue jacket."
    },
    {
     "n": 5,
     "picture": {
      "words": [
       "snow"
      ]
     },
     "text": "Snow! The weather is cold."
    },
    {
     "n": 6,
     "picture": {
      "words": [
       "coat"
      ]
     },
     "text": "Think, think! I choose a blue coat."
    },
    {
     "n": 7,
     "picture": {
      "words": [
       "sun",
       "snow"
      ]
     },
     "text": "The sun and snow! Is it hot or cold?"
    },
    {
     "n": 8,
     "picture": {
      "words": [
       "hat",
       "coat"
      ]
     },
     "text": "Think, think! I choose two things."
    }
   ],
   "question": {
    "prompt_ko": "재킷은 어느 그림에 있었나요?",
    "choices": [
     1,
     3,
     5
    ],
    "answer": 1,
    "evidence": {
     "illustration": 3,
     "basis": "text",
     "quote": "Think, think! I choose a blue jacket."
    }
   }
  },
  {
   "id": "unit-fit3-i3-l14-u3",
   "unitNo": 21,
   "unit": "i3-l14-u3",
   "title": "Go, Go to the Park",
   "title_ko": "공원에 가자",
   "premeet": [],
   "pages": [
    {
     "n": 1,
     "picture": {
      "words": [
       "soccer"
      ]
     },
     "text": "I think my soccer ball is old. I want to score a goal."
    },
    {
     "n": 2,
     "picture": {
      "words": [
       "park"
      ]
     },
     "text": "Can we go to the park and play?"
    },
    {
     "n": 3,
     "picture": {
      "words": [
       "bottle"
      ]
     },
     "text": "A bottle of water! I want to take it."
    },
    {
     "n": 4,
     "picture": {
      "words": [
       "puppy"
      ]
     },
     "text": "Come, puppy! We can go to the park."
    },
    {
     "n": 5,
     "picture": {
      "words": [
       "door"
      ]
     },
     "text": "Open the door! Go, go, go!"
    },
    {
     "n": 6,
     "picture": {
      "words": [
       "park"
      ]
     },
     "text": "Here is the park! I see a green tree."
    },
    {
     "n": 7,
     "picture": {
      "words": [
       "soccer"
      ]
     },
     "text": "I want to kick the ball low! Go, ball, go!"
    },
    {
     "n": 8,
     "picture": {
      "words": [
       "puppy",
       "soccer"
      ]
     },
     "text": "A puppy and a ball! Can the puppy score a goal?"
    }
   ],
   "question": {
    "prompt_ko": "물병은 어느 그림에 있었나요?",
    "choices": [
     1,
     2,
     3
    ],
    "answer": 1,
    "evidence": {
     "illustration": 2,
     "basis": "text",
     "quote": "A bottle of water! I want to take it."
    }
   }
  },
  {
   "id": "unit-fit3-i3-l14-u5",
   "unitNo": 23,
   "unit": "i3-l14-u5",
   "title": "A Flower in the Town",
   "title_ko": "동네에서 꽃 찾기",
   "premeet": [
    "birthday",
    "for"
   ],
   "pages": [
    {
     "n": 1,
     "picture": {
      "words": [
       "mom"
      ]
     },
     "text": "Happy birthday, Mom! I want a flower for you."
    },
    {
     "n": 2,
     "picture": {
      "words": [
       "house"
      ]
     },
     "text": "I think my house is in the town. Can I find a flower?"
    },
    {
     "n": 3,
     "picture": {
      "words": [
       "sky"
      ]
     },
     "text": "A white cloud? I want a flower!"
    },
    {
     "n": 4,
     "picture": {
      "words": [
       "car"
      ]
     },
     "text": "A red car? I want a flower!"
    },
    {
     "n": 5,
     "picture": {
      "words": [
       "bus"
      ]
     },
     "text": "A yellow bus? I want a flower!"
    },
    {
     "n": 6,
     "picture": {
      "words": [
       "rose"
      ]
     },
     "text": "Look, a red flower! It is for Mom."
    },
    {
     "n": 7,
     "picture": {
      "words": [
       "mom",
       "rose"
      ]
     },
     "text": "Mom and a red flower! Happy birthday, Mom!"
    },
    {
     "n": 8,
     "picture": {
      "words": [
       "mom"
      ]
     },
     "text": "Mom is happy. I like the town!"
    }
   ],
   "question": {
    "prompt_ko": "버스는 어느 그림에 있었나요?",
    "choices": [
     2,
     3,
     4
    ],
    "answer": 2,
    "evidence": {
     "illustration": 4,
     "basis": "text",
     "quote": "A yellow bus? I want a flower!"
    }
   }
  }
 ]
}

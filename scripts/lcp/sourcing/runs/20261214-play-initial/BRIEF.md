# Play 초기 물량 선정 지시 (2026-12-14)

목표: everyEn Play(초등 아이 영어 앱 — 한국 초등학생, 패드) 그림책 서가의 **초기 물량**. 선정 기준 1순위는 **아이가 재미있게 보는 책**이다(웃김·반전·찾기·맞히기·모험·귀여운 동물·참여형 반복). 그다음 섬(레벨)·서가·유형·원천 다양성.

## 입력
- `<원천>/pool.json` — 한 줄에 한 권: source_id · title · author · level(원천 레벨) · words · subjects · reads(StoryWeaver 읽힌 수) · appeal(한국어 한 줄 매력) · desc · teacher(StoryWeaver 교사용 활동 유형) · rights.
- 이미 은행에 있는 책은 pool 에 없다.

## 섬(밴드) — Play 학습계획
- **A = V0 소리·글자 섬**: 글 없는 책·낱말 한두 개·찾기/세기/소리 흉내. 대략 0~60낱말, 원천 레벨 0~1·Emergent·Level 1 의 가장 쉬운 것.
- **B = V1 파닉스·낱말 섬**: 짧은 반복 문장·운율·질문 문형. 대략 40~180낱말, 원천 레벨 1(~2).
- **C = V1~V2 문장·이야기 섬**: 줄거리·반전·추리가 있는 짧은 이야기·쉬운 지식책. 대략 120~450낱말, 원천 레벨 2(~3).
- 원천 레벨: ASB/Let's Read 숫자 레벨(0~5), GDL "Level 1~4", StoryWeaver "Level 1/2/Emergent", Book Dash 레벨 없음(제목·설명·appeal 로 판단).

## 서가·유형
- 서가: `이야기` · `과학·자연` · `세계·사람` · `생활`. 정보책(info=true)은 전체의 약 30%.
- 유형 태그(복수 가능): wordless · spotting · counting · guessing · funny · rhyme_repetition · mystery_twist · folktale · animal · series · STEM · feelings · opposites · colours · sound.

## 빼는 것
- 무섭거나 슬픈 결말·질병/죽음/폭력·종교 교리·성인 주제·정치 운동·광고·어린이 창작(Created by Children)·같은 책의 다른 판·색칠판·번역 교재(언어 학습용 이중언어)·본문 거의 없는 목록형 책(어휘 카드).
- 지루한 교훈 위주·설명문 나열은 재미 점수를 낮게 주고 될 수 있으면 빼라.

## 출력 — `<원천>/picks.json` (UTF-8, Write 도구로)
```json
{"source":"<원천>","picks":[{"source_id":"…","title":"…","band":"A|B|C","shelf":"이야기","info":false,"types":["funny"],"fun":5,"why":"한국어 두 문장 — 아이가 왜 재미있어 하는가 + 어떤 낱말·문형을 익히는가","cautions":[]}],
 "runners_up":[{"source_id":"…","title":"…","reason":"…"}],
 "notes":"선정 분포 요약(섬별·서가별 수) 한 줄"}
```
- fun 은 1~5. 4 이상만 고르는 것을 원칙으로 한다(섬 균형상 꼭 필요하면 3).
- source_id·title 은 pool.json 값을 **그대로** 복사한다.
- 섬 분포 목표는 원천별 지시를 따른다. 근거 없는 사실을 why 에 쓰지 말라(desc·appeal·제목에 있는 것만).
- 이 선정은 AI 선정(ai_review)이다 — 사람 검수라고 쓰지 말라.

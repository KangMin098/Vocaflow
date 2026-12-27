# 섬 3 낱말 관문 판정표 (r21 · ai_review)

대상: `chunk-NN.json` 의 낱말 349 = 섬 3 코스 새 낱말 중 관문 실패 249(`set: isl3_course`) + 섬 3 유닛에 넣을 자주 쓰는 낱말 100(`set: isl3_frequent`, r16 `frequent-300-final.json` island 3).
쓰임: Play(한국 초등 1~4학년 · 영어 첫걸음) 섬 3(파닉스 섬) 낱말 카드·퀴즈·책. 관문 = `dictionary_kid_core.kid_v_level = 0` AND `shared_dictionary.kid_safe = true`.
선례: 섬 2 `20261213150000_play_letter_island_words.sql`(구체 명사·기본 형용사/동사 기본 뜻 확인 후 올림) · 기준 정본 `docs/curriculum/KID_SAFE_CRITERIA.md` §1~4.

판정자마다 낱말 하나에 두 칸 + 까닭:

| 칸 | 값 | 기준 |
|---|---|---|
| `kid_safe` | yes / no / unsure | KID_SAFE_CRITERIA: 흔한 뜻(앱 뜻 `app_meaning_ko`가 있으면 그 뜻)이 욕설·성적·구체 살상 무기·약물/술/도박·차별·자해이면 no. 동화 속 무서움·죽음 사실 서술·감정어(hate·die·hunt)는 yes. 확신 없으면 unsure. |
| `level0_ok` | yes / no / unsure | 이 낱말을 영어 첫걸음 한국 초등학생의 **기본 층(층 0) 낱말**로 가르쳐도 되나: 아이 일상·그림책·초등 교과에서 만나는 뜻이고, 앱 뜻이 그 기본 뜻과 맞으며, 어른 업무·학술 전용 뜻이 아니다. 그림으로 안 보여도 된다(문장 속 듣기로 가르침). 줄임꼴·대명사·부름말도 yes 가능. |
| `reason` | 한국어 한 문장 | 그 낱말에 맞는 까닭(같은 문장 복사 금지 권장) |

- 올림 대상 = 두 판정자(서로 다른 모델 · 서로의 결과를 보지 않음)가 **둘 다 kid_safe=yes 이고 level0_ok=yes** 인 낱말만.
- 하나라도 no/unsure 면 올리지 않고 `hold` 목록으로 남긴다(사람·셋째 판정자 몫).
- 판정은 `ai_review` 로만 적는다(human_review 아님). 판정이 DB 쓰기를 승인하지 않는다 — SQL 전문 + sha 를 사용자에게 따로 승인받는다.

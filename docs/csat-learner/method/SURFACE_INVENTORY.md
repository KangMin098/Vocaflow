# 표면 전수 조사 — 방법 · 기준 · 함정 · 풀이 순서를 말하거나 전제하는 곳

> 지시: `CSAT_LEARNER_TASK_11_METHOD.md` §5.2 · INBOX 「즉시 10:45」. 작성 2026-12-06.
> M1 자료와 의존 없음. `lib/csat/method/*` 는 읽지 않았고 새 방법론과의 어긋남은 **판정하지 않았다**(원장 미확정). 「조치」는 범주 제안일 뿐이다.
> 경로 기준: `apps/web/src/` (DB 는 vocaflow-dev, SELECT 만 실행). 방식: 코드 정독 + 정규식 훑기(기준/함정/순서/먼저/단서/걸린/오답/풀이). AnalysisTheater.tsx(~2600줄) · 장면 파일 일부 · map/* · listening 은 훑기 수준 — 빠진 줄이 있을 수 있다.
> 출처 칸: **손** = 파일에 손으로 적은 방법 문장 · **공유→X** = 공유 원천 X 를 읽음 · **생성** = 스크립트/드레인 산출 데이터.
> 조치 칸: **원장** = 원장에서 읽게 바꿈 · **다시** = 다시 씀 · **없앰** · **보류** = 판단 보류.

## 1. 분석 내용

### 1.1 DB (SELECT 전용, 2026-12-06 실측)

| 어디 | 지금 무엇을 말하는가 | 출처 | 조치 |
|---|---|---|---|
| `csat_item_analyses` 전체 8,403행 (published 6,287+α · in_review 2,063 · 문항 ~3,600) | 문항별 출제자·오답·학습자 분석 | 생성(claude-code-drain 외 보정 런 8종) | 원장(overlay 우선, §5.4) |
| `.measured_ability` · `.design_intent` (text) | 무엇을 재는가 · 출제 의도 서술 | 생성 | 원장 |
| `.solve_procedure` (jsonb `[{step,on_fail}]`) | 문항별 풀이 순서 | 생성 | 원장 |
| `.choice_analysis` (jsonb: `trap` · `why_tempting` · `how_to_reject` · `why_correct` · `lure_quote` · `verdict` · `note`) | 선지별 함정 이름 · 끌리는 이유 · 거르는 법 | 생성 | 원장 — **`trap` 고유값 1,856종**(published), atlas 22종과 한 체계 아님 |
| `.answer_locus` (jsonb) | 정답 근거 자리 | 생성 | 보류(근거 꼴로 흡수 가능) |
| `.difficulty` · `.time_budget_sec` | 난도 · 시간 배분 | 생성 | 보류 |
| `csat_type_reports` 98행 (kice 26 · edu_office 70 published · 2 draft) | 유형 보고 | 생성 | 원장 |
| `.recurring_traps` · `.failure_modes` (jsonb) | 유형별 반복 함정 · 실패 꼴 | 생성 | 원장 |
| `.procedure_steps` (jsonb) · `.answer_locus_pattern` (text) | 유형 풀이 순서 · 근거 자리 꼴 | 생성 | 원장 |
| `.open_questions` | 미해결 질문 | 생성 | 보류 |
| `learning_exposures` (answer_direct) | 정답 노출 기록 — 방법 문장 없음, 공개 관문 | — | 유지 |
| authored delivery (DB, `/csat/learn/[id]` 힌트) | 「단서 N.」 단계 힌트 | 생성 | 보류 |

### 1.2 `lib/csat` — 함정 이름 체계 (5개 이상 병존)

| 어디 | 지금 무엇을 말하는가 | 출처 | 조치 |
|---|---|---|---|
| `trap-atlas.json :: traps[]` (22종) | '반대 진술' · '부분 사실' · '지문 밖 상식' · '주체 역전' · '지시어 선행사 절단' · '연결사 방향 충돌' … | 생성 | 원장(M1 오답 방식 낱말과 한 체계로) |
| `trap-atlas-hakpyeong-g1/g2/g3.json` (25/25/26) | 위 + g3 전용 '인용 화자 혼동' · '수치 변형' · '최근접 명사 오인' 등 7 | 생성 | 원장 |
| `trap-atlas-examples.json/.ts` (22) | 함정별 예시 | 생성 | 원장 |
| `trap-atlas.ts :: TRAPS, ATLAS_TYPES, UNIVERSAL` | atlas 읽기 · 10유형 이상 = 보편 함정 | 공유→atlas | 원장(읽는 곳만 교체) |
| `understanding-check.ts :: PROPOSITION_TRAPS(9) · POSITION_TRAPS(~11) · TRAP_GLOSS · POSITION_TYPES` | '어휘 함정': '지문 낱말을 빌려 다른 뜻으로 쓴다' | **손**(atlas 사본 + 풀이) | 원장 |
| `diagnosis/engine/types.ts · diagnosis/labels.ts :: TRAP_FAMILIES C1–C9 · TRAP_FAMILY_NAME · ATTRIBUTE_NAME A1–A9` | C1 '단어 재활용' · C4 '인과 전도' · C7 '상식 개입' · A5 '근거판단' | **손**(두 번째 체계) | 원장 |
| `diagnosis/seed-rules.ts :: TYPE_BASE_V1 · FLOW/FILL/GIST/CONTEXT_VOCAB_TYPES` | 유형 → 능력 묶음 · 가중치 | **손** | 다시(갈래 A–D 에 맞춰) |
| `guide-fold.ts :: foldTrapFamilies` | 낱말 겹침으로 함정 계열을 묶음('휴리스틱') | 손(규칙) + DB 라벨 | 없앰(원장 id 로 대체) |
| `pattern-material.json :: families` (7: agent·none·order·polarity·reference·scope·unsupported, 786문항) | 세 번째 체계 | 생성 | 원장 |
| `inquiry/labels.ts :: OPERATION_LABEL(15) · ScopeKind(8) · TRUTH_LABEL` | paraphrase '동의 재진술' · polarity '극성 반전' · causal_direction '인과 방향 뒤집기' | **손**(네 번째) | 원장 |
| `meaning-support/labels.ts :: MsFacet(9) · MsRelationKind · DEPTH_LABEL` | agent · polarity · condition … | **손** | 원장 |
| `cause-probe/build.ts :: PROBE_KINDS` | vocab · sentence · evidence · contrast · ref · stem (놓친 원인) | **손**(다섯 번째) | 다시 |
| `drill-data/pool.json :: cards[]` (945, trap당 ≤120) | 카드별 'tempting' | 생성 | 원장 |
| `my-traps.ts :: summarizeMyTraps · drillBias` | 내 함정 요약(MIN_SEEN 3) | 공유→atlas | 원장 |
| `trap-drill.ts :: buildOptions` | 함정 이름 4지선다 | 공유→atlas·pool | 원장 |
| `theater.ts` | 역할 라벨 '근거' · '함정' | 손(소량) | 보류 |

### 1.3 `lib/csat` — 유형 기준 · 풀이 순서

| 어디 | 지금 무엇을 말하는가 | 출처 | 조치 |
|---|---|---|---|
| `teaching-contract.ts :: TEACHING_MODELS` (26유형: relation · answerDesign · pitfalls) | '「주제문은 첫 문장/마지막 문장」 — 통념 반박 · 사례 선행 구조에서 깨진다' | **손** | 원장 |
| `takeaway.ts :: TAKEAWAYS / takeawayOf / isTakeawayLine` (~32항목: line · holes · decoys · but) | '빈칸은 지문에 이미 있는 말을 다시 말한 자리.' · '빈칸 문장에 부정 · 양보가 있으면…' | **손** | 원장 |
| `attempts/criterion.ts :: criterionOf` | 문항 principle 있으면 「이 문항의 기준」, 없으면 teaching-contract 로 「이 유형의 기준」 | 공유→DB·teaching-contract | 원장 |
| `criteria/my-criteria.ts :: keepCriterion / groupCriteria` | 학습자 기준 저장 · 묶기 | 공유→criterion | 원장(저장 키를 원장 id 로) |
| `bundles/<type>-NN.json :: criterion{rule,condition,shortcut,breaks,fallback}` · `task` · `contrast` · `itemNotes` · `reveal.lureHow/cue/trap` (49묶음) | order-01 shortcut '세 단락 머리의 지시어 · 연결어를 먼저 보고…' | **손**(묶음마다) | 원장 |
| `bundles/model.ts :: DEFAULT_SCENE_WORDS` (:159) | '근거' / '이미 놓인 말' / '바뀐 곳' | **손** | 다시 |
| `bundles/model.ts :: criterionIssues / ITEM_FACT` | 기준 문장에 문항 고유 사실 금지 검사 | 손(검사) | 유지·원장 id 검사 추가 |
| `choice-polarity.json :: positive{}` (159) | 발문 긍정/부정 | 생성 | 보류 |
| `loop-stages.ts :: LOOP_STAGES` (7) | '먼저 풀기 → 놓친 곳 → 오답 대조 → 풀이 기준 → 새 문항 적용 → 재확인 → 얻은 것' | **손**(순서) | 다시(갈래별 걸음, §5.3) |
| `inquiry/scenes.ts :: SCENES` (7) | 'task → meaning → judgment → design → compare → principle → explain' | **손**(두 번째 순서) | 다시 |
| `overlay-reveal.ts :: buildRevealSteps` | evidence / correct / reject / procedure / vocab 순 | 손(순서) + 해설 데이터 | 다시 |
| `evidence-operations.ts :: LEARNER_FIELDS / FIELD_GROUPS` | '근거 설명' · '오답 근거 연결' · '함정 보기' | 손(칸 이름) + 학평 검토 데이터 | 보류 |
| `axes.ts :: AXIS` | '어떻게 묻는가 — 빈칸·순서·어법처럼 평가원이 재는 방식' | 손(UI 말) | 보류 |
| `priority.ts :: BAND_SAYS` | A '최근 출제가 가장 많은 무리예요. 시간을 여기에 먼저 씁니다' | 손 + heatmap | 보류(방법 아님, 학습 순서) |
| `type-locus.ts :: typeLocus` | 유형별 정답 근거 자리 | 생성(skeleton-data 집계) | 원장(근거 꼴과 대조) |
| `judgment/r-order · r-grammar · r-irrelevant · r-mood · r-summary · info-match .ts` | 유형별 확인 질문 은행 · NEEDS · LIMITS | **손** | 원장 |
| `case-lines/pilot.json` (16) | '수집가가 … 를 믿는다고 했으니, 빈칸에는 …' | 생성(모델) | 다시 |
| `compare-data.json` (831쌍) · `compare-v3-data.json` (1,113쌍, 'pair-v1.0') | 같은 원리 쌍 · 대조 | 생성 | 원장 |
| `inquiry-data.json` (786) · `meaning-support-data.json` (27) | 문항 탐구 장면 · 의미 지원 | 생성 | 원장 |
| `items/*.json` (29회차) `note.roles` · `evidence` | 문항 역할 · 근거 | 생성 | 보류 |
| `dissect-anchors.json` (12) · `dissect*.ts` | 해부 「공식」 · 예측 계열 | 생성/손 | 없앰 후보(옛 화면) |
| `learning-session.ts` · `recheck/due.ts` · `next-item.ts` · `skeleton/anchor-data` · `make-guide.ts` · `lecture/disclosure-copy.ts` · `principle-save.ts` | 구조·시간·순서만, 방법 문장 없음 | — | 유지 |

### 1.4 문서

| 어디 | 지금 무엇을 말하는가 | 출처 | 조치 |
|---|---|---|---|
| `docs/CSAT_LEARNER_PROCEDURE.md` (161줄 「유형별 풀이 절차 (검증본)」) | 대의(18–24) 주제문 하나 찾기 · 세부(25–28) 선지 먼저 · 어휘 반의어 대입 · 빈칸 「빈칸부터 시작 말라」 · 간접쓰기 연결 단서로 좁힘 · 3점 배치 시간 | **손** | 다시 — teaching-contract pitfalls · takeaway '빈칸이 늘 주제문 자리는 아니에요' 와 **이미 서로 어긋남** |

## 2. 화면 글자 (`components/csat/**`, 학습자 라우트)

학습자 라우트: `/csat` · `/csat/bundle` · `/csat/bundle/[id]` · `/csat/item/[slug]` · `/csat/criteria` · `/csat/browse` · `/csat/goal` · `/csat/goal/lesson/[productId]/[lessonId]` · `/csat/learn/[id]` · `/csat/practice/[slug]` · `/csat/patterns` · `/csat/diagnosis` · `/csat/map-plan` · `/csat/record` · `/csat/factory/[deliveryId]` · `/csat/dissect` · `/csat/formulas` · `/csat/listening` (+ 리다이렉트 3). 관리자 `admin/csat/*` ~28 은 범위 밖(단 `TrapAtlas.tsx` 는 atlas 를 학습자 말로 보여 줌).

### 2.1 판단 · 장면 · 가져갈 한 줄

| 어디 | 지금 | 출처 | 조치 |
|---|---|---|---|
| `bundle/BundleSteps.tsx :: StudyItem` | 「답 번호부터 고르세요」 · 「처음 만나는 유형이라 권해요」 | 손 | 다시(갈래별 첫 걸음, §5.3) |
| 〃 오답 선택 물음 | 「내가 고른 ②는 지문의 어느 문장을 비틀었을까요?」 | 손 + 묶음 `reveal.lureHow` | 다시 |
| 〃 SentenceMap 라벨 | 「짚을 문장 / 비튼 자리 / 근거 자리」 | 손 | 다시 |
| 〃 reveal cue | 「이번 사례 — {cue}」 | 손 + 묶음 JSON | 원장 |
| 〃 버튼 | 「근거 → 정답 보기」 · 「다른 오답도 보기」 · 「강의와 같이 가기」 · 「강의 없이 정리만 보기」 | 손 | 보류 |
| 〃 criterionCard | 「이 문항의 기준」 + rule/condition/breaks/fallback | 라벨 손 · 본문 묶음 JSON | 원장 |
| 〃 겹쳐 보기 | 「겹치니 같은 역할은 한 줄로 합쳐지고…」 · 행 「통하는 조건 / 빨리 보는 법 / 깨지는 경우 / 깨지면 돌아갈 원리」 · 칸 「같았던 것 — 가져갈 기준」 / 「달랐던 것 — 문항마다의 단서」 | 손 + 묶음 criterion | 원장(칸 이름은 다시) |
| 〃 저장 | 「내 기준에 넣기」 · 「넣지 않고 새 문항으로」 | 손 → my-criteria | 보류 |
| 〃 Transfer | 「설명 없이 혼자 — 답 번호부터 고르세요」 · 「기준이 이 문항에서도 통했어요…」 · 「판단이 다른 자리로 갔어요…」 | 손 + `transferOutcome` | 다시 |
| 〃 NO_PAPER_HINT | 「종이 시험지를 옆에 두고, 그 답을 정한 문장의 번호를…」 | 손 | 보류 |
| `bundle/Scenes.tsx` 빈칸 관문 | 「앞 문장들이 쌓은 방향 — …」 · 「쌓인 방향과 반대로 나왔다 — {trap}」 | 틀 손 + 묶음 JSON | 원장 |
| 〃 장면 도장 | 「쌓인 방향과 같은 쪽 — 맞물렸다」 · 「지문과 같은 낱말 — 방향만 반대」 | **손** | 원장 |
| 〃 순서 고리 | 「단락마다 머리를 앞 단락 꼬리에 걸어 봅니다.」 · 「걸 고리가 없다 → 내용으로 잇는다」 | **손** | 원장(B 갈래 걸음) |
| 〃 변형 장면 | 「{past}은 접고, {ask}만 엽니다.」 · 「정답 선지의 뼈대」 | 손 + SceneWords | 원장 |
| 〃 오답 장면 | 「{trap ?? twist} — {how}」 · 칸 「내가 고른 선지」/「이 선지가 지문에서 가져온 것」 · 끝 박자 함정 이름 도장 | 손 + 묶음 JSON | 원장(함정 이름 체계) |
| 〃 다른 오답 보기 | 「다른 오답이 어긋난 자리」 · 「N번이 어긋난 곳」 | 손 | 다시 |
| 〃 쌍 겹치기 자막 | 「{ask}을 기준으로 맞춰 본다.」 · 「달랐던 것: A 대 B」 | 손 + SceneWords | 원장 |
| `bundle/TypeScenes.tsx` (어휘) · `BlankOrderScenes` · `ChartNoticeScenes` · `MoodReferScenes` | 「문맥 단서가 「…」 쪽을 요구한다.」 · 「방향이 맞선다…」 | 손 + 묶음 JSON | 원장 |
| `bundle/Takeaway.tsx` | 「가져갈 한 줄」 · 「자, 설명은 끝났어요. 이 문제에서 뭘 들고 나간다?」 · 행 「이번 문항 / 내가 걸린 곳 / 단,」 | 라벨 손 · line/but → takeaway.ts · 「내가 걸린 곳」 → stampedTraps(묶음) | 원장 |
| 〃 버튼 | 「이 기준으로 풀기」 · 「채우지 않고 넘어가기」 · 「떠올리지 않고 시작」 | 손 | 보류 |
| `bundle/BundleFlow.tsx :: STAGE_NAME` · 끝 화면 · 관계 퀴즈 | 「같았던 것이 기준, 달랐던 것이 문항 단서」 · 「먼저 혼자 고르고, 결과에 따라 길이 갈려요」 · 「가져가는 것은 답이 아니라 기준 한 줄과, 그 기준이 깨지는 경우예요.」 · 「채운 점이 이 유형이 재는 관계예요.」 | 손 + 묶음 relationLabel | 다시 |
| `bundle/ItemFlow.tsx` | 「{relationLabel} · 먼저 판단하고, 근거가 정답이 되는 장면을 봅니다」 | 손 | 다시 |
| `judgment/GrammarTool.tsx` | 「이 자리에 무엇이 필요한가」 · 행 「함정 / 끌리는 이유 / 거르는 법」 | 손 + judgment/* + DB choice_analysis | 원장 |
| `judgment/InfoMatch · Order · Mood · Irrelevant · SummaryTool` | 「발문은 원문과 일치하지 않는 선지를 묻는다.」 | 손 + judgment/*.ts | 원장 |
| `theater/JudgeFirst · PredictGate · StructurePredict · SceneDiagrams · MeaningSupportPanel` | 「먼저 판단해 보세요」 · 「순서를 정하는 단서」 · 「먼저 구조를 읽어 보세요」 · 「연결을 드러내는 단서」 · 「이 구절은 문장에서 무슨 일을 하나요?」 | 손 | 다시 |
| `theater/LoopRail · LoopSummaryCard` | 「기준 본문을 열어 통하는 조건과 한계를 확인…」 · 「기준 한 줄」 | 손 + LOOP_STAGES | 다시 |
| `theater/AnalysisTheater.tsx` | 「내 선택 → 정답 근거 → 기준」 · 「오답 지우는 자리」 · 「이 문항 하나에서 얻은 잠정 원리예요」 | 손 + DB(trap·principle) | 원장 |
| `theater/ApplyCriterion.tsx` | 「기준이 통했어요」 · 「어디서 갈렸나 — 기준을 댄 문장이 정답 근거와 달라요」 | 손 | 다시 |
| `lecture/LecturePlayerBar.tsx` | 구간 라벨 「먼저 할 일」 · 「함정」 · 「강의 순서」 | 손 + lecture.json | 원장(강의 cue role) |
| `authored/AuthoredRunner.tsx` | 「① 중심 문장(글쓴이가 끝내 말하려는 문장…)」 · 「단서 N.」 | 손 + DB | 보류 |

### 2.2 내 기준 노트 · 내 함정

| 어디 | 지금 | 출처 | 조치 |
|---|---|---|---|
| `home/CriteriaScreen.tsx` (/csat/criteria) | 「담은 기준 N개」 · 「통하는 조건: …」 · 「안 통하는 조건: …」 | 라벨 손 + my-criteria · session/store | 원장(저장분 이관 필요) |
| `theater/CriterionCard · SystemLearningSummary · ReasoningNoteForm` | 「내 기준에 담기」 · 「연결한 근거 … — 예전 분석 기준이거나…」 | 손 | 보류 |
| `home/ContinueCard.tsx` | 「답과 근거 문장을 먼저 고르기」 · 「다른 글에서 같은 기준 써 보기」 | 손 | 다시 |
| `diagnosis/RecordDetailModal.tsx` | 「번호 · 유형 · 함정으로 찾기」 · 「무엇부터 볼지 정했어요 — 놓친 곳을…먼저」 | 손 + DB 진단(C1–C9) | 원장 |
| `diagnosis/WrongPatternsView.tsx` (/csat/patterns) | 오답 꼴 요약 | 손 + my-traps · patterns/wrong-patterns(C 코드) | 원장 |

### 2.3 유형 목록 · 메뉴

| 어디 | 지금 | 출처 | 조치 |
|---|---|---|---|
| `nav/CsatNav.tsx` → `lib/csat/nav-v3.ts MENUS` | 「오늘 / 학습지도 / 기출 익히기 / 유형 연습 / 이어서 · 복습 / 꼭지 풀기」 | 공유→nav-v3 | 보류 |
| `bundle/BundleList.tsx` | 「같은 설계의 두 문항을 판단하고, 둘을 겹쳐 본 뒤…」 · 「묶음이 아직 없는 유형 — 문항 하나로 배워요」 | 손 | 다시 |
| `browse/TypeClue.tsx` · `CsatWorkspace.tsx` · `ItemFinderDialog.tsx` | 「유형별 풀이 단서」 · 「먼저 볼 단서」 · 「앞 단락을 요구하는 단서」 · 「먼저 풀기」 | 손 + teaching-contract · loop-stages | 원장 |
| `goal/v2/judgment-routes.ts` · `JudgmentRouteV2.tsx` | 「{name} 판단 순서」 · 「먼저 주어진 문장의 지시어·연결어와 새 정보를 찾아요.」 · 「감정 단서 찾기」 | **손**(components 안 데이터 파일) | 원장 |
| `goal/v2/InsertTrainingV2 · InsertLessonTraining · PlanWeeksV2 · GoalFocusV2 · GoalBookDialogV2` | 「먼저 두 위치에서 앞 문장을 잇고, 뒤 문장이 이어 받는지 비교해요.」 · 「교재·판단 순서 보기」 | **손** | 원장 |
| `goal/GoalReachScreen.tsx` | 「지도의 기준 — 시험 종류」(풀이 기준 아님) | 손 | 범위 밖 |

### 2.4 빈 화면 · 오류 글

| 어디 | 지금 | 출처 | 조치 |
|---|---|---|---|
| `CriteriaScreen.tsx` | 「한 바퀴의 기준 단계에서 담으면 여기 쌓여요.」 | 손 | 다시(「한 바퀴」 과정 전제) |
| `LoopRail.tsx` | 「자료 없음 — 이 문항의 풀이 기준…」 | 손 | 다시 |
| `AnalysisTheater.tsx :: LoopEmpty` | 「검수된 비교 문항을 준비 중이에요」 | 손 | 보류 |
| `BundleSteps.tsx` | 「대조 장을 불러오지 못했어요.」 · 「지금은 채점하지 못했어요.」 | 손 | 유지 |
| `GrammarTool.tsx` · `EvidencePassage.tsx` | 「이 지점의 해설 자료가 없다.」 · 「원문 단위 자료가 없…」 | 손 | 유지 |
| `ItemFlow.tsx` · `BundleFlow.tsx` | 「이 문항은 지금 새 과정으로 판단을 받지 못해요.」 | 손 | 다시(fit 「조건 밖」 표시와 구분) |
| `AuthoredRunner.tsx` | 「풀이는 저장됐지만 받은 자료와 연결하지 못했어요.」 | 손 | 유지 |

### 2.5 옛 화면

| 어디 | 지금 | 출처 | 조치 |
|---|---|---|---|
| `session/SessionRunner.tsx` (/csat/dissect) | 「오늘의 해부」 · 「새로 만난 함정 계열: …」 · 「이 공식으로 대조할 문항…」 | 손 + dissect | 없앰 후보 |
| `session/ProgressView.tsx` (/csat/formulas) | 공식 목록 | 손 + dissect | 없앰 후보 |
| `theater/ComparePairs · V3CompareExplorer` | 같은 원리 쌍 | 손 + compare-v3(DB/API) | 원장 |
| `theater/CauseProbe · RecheckFlow` | 놓친 원인 묻기 · 재확인 | 손 + cause-probe | 다시 |
| `diagnosis/map/*` (/csat/map-plan, /csat/diagnosis) | 약한 칸 · 계획 | 손 + diagnosis(C/A 코드) | 원장 |
| `flows/ref/map.generated.ts` | 「먼저 볼 칸」 · 「걸린 함정」 | 생성 | 원장 |
| `listening/ListeningTracer` | 미조사 | — | 보류 |
| `components/csat/TrapAtlas.tsx` (admin/kice) | 「유형을 가로지르는 함정」 | 공유→atlas · my-traps | 원장 |

## 3. 기능과 과정 — 무엇을 기준으로 움직이는가

| 어디 | 결정 근거 | 출처 | 조치 |
|---|---|---|---|
| `bundles/model.ts :: pathOf` · `BundlePath 'fast'|'contrast'|'guided'` (세 길 빠른/대조/같이) | 첫 판단의 정오 · 확신(sure/unsure/guess) · 건너뜀 · 유형 첫 만남 | 손(분기) | 다시(갈래별 걸음 입력이 분기 신호가 돼야 함) |
| `model.ts :: lureTapHit` | 대조 길에서 짚은 문장이 고른 오답의 비튼 자리인가 | 규칙 손 · 자리 묶음 JSON | 원장 |
| `model.ts :: pauseHit / pauseAccepts` | 멈춤 답을 `pause.accept` 와 대조 | lecture.json | 원장 |
| `model.ts :: transferOutcome` | 전이 문항 held / answer_only / missed (정오 + 근거 일치) | 손 | 유지 |
| `model.ts :: stampedTraps` | 어느 함정 도장을 찍을지(noStamp) | 묶음 JSON | 원장 |
| `bundles/load.ts :: gradeTask / bundleAcceptEvidence / itemRevealOf / contrastRevealOf / pickFragment` | 과제 · 근거 accept 채점 · 공개 · 강의 조각 선택 | 묶음 JSON | 원장 |
| `load.ts :: hasAnswerExposure` | 정답 노출 기록 후에만 보호 자료 공개 | DB | 유지 |
| `bundles/progress.ts :: continueBundle / nextBundleAfter` | 기기 저장 none/started/done(숙달 아님) | localStorage | 유지 |
| `load.ts :: itemFlowFor` (단독 문항 과정) | 문항마다 자기 흐름 | 손(id) | 다시(갈래별) |
| `session/model.ts :: composeSession / weakestType / applyResult / dueReviews` | 유형별 최근 20 정답률 · 3문항 · 복습 [3,10]일 | 손(상수) | 보류 |
| `learning-session.ts :: completionOf / scheduleReview` | 단계 · 도움 수준 · 3일 복습 | 손 | 보류 |
| `understanding-check.ts :: buildChecks / judgeCheck / reviewDays` | 손으로 적은 함정 목록으로 이해 확인 · 1/3/7일 | **손** | 원장 |
| `lecture/answer-gate.ts :: answerWithheld` | 판단 전 정답 확인 블록 보류 | 손(블록 종류) | 유지 |
| 숙달: `bridge/evidence-feed.ts :: skillClaimOf` | 독립 성공 2지문 이상 = repeated_independent_success, mastery 항상 NOT_ESTABLISHED | 손 | 원장(갈래/기준 id 단위로) |
| 숙달: `diagnosis/engine/rule-v1.ts :: attributeMastery / trapVulnerability / recommend` | A1–A9 속성 가중률 · 반감기 · C1–C9 함정 취약 | 손 체계 + 설정(DB) | 원장 |
| `map/core.ts :: FORBIDDEN_WORDS` | 검증 진단 전 「숙달/취약」 금지 | 손 | 유지 |
| `next-item.ts :: pickNextItem` | 해설 있는 미풀이 · 최신 회차 · 골격 지도 있는 것 먼저 | 손 | 보류(방법 신호 미사용) |
| `priority.ts :: buildPriority` | 최근 출제 수 띠 A/B/C (0.5/0.2) | 손 + heatmap | 보류 |
| `home-suggestion.ts :: pickHomeSuggestion` | error > withheld > return > resume > … | 손 | 유지 |
| `my-traps.ts :: drillBias / returningCardIds` | 함정별 오답 비율(MIN_SEEN 3 · 24h) | atlas + DB | 원장 |
| 옛 `trap-drill.ts :: pickSet / scoreDrill` | 함정당 ≤2 · 4지 | atlas · pool | 원장 또는 없앰 |
| 옛 `dissect.ts :: composeDissection / predictionStats` | 예측 계열 save/unsure | dissect-anchors | 없앰 후보 |
| 옛 `inquiry/compare-v3.ts · data.ts` | 대조 쌍 · 탐구 장면 | compare-v3 · inquiry-data | 원장 |
| 옛 `browse.ts :: latestLevels` | 수준 1–4 | DB | 유지 |
| 옛 `factory-pick.ts` · `map/distinguish · prescription · today` | 미정독 | — | 보류 |

## 4. 강의

저장: 문항 강의 `lib/csat/lecture-data/<회차>.json` 29파일 `lectures[itemId].cues[]`(role: intro/structure/vocab/evidence/eliminate/trap/strategy/wrapup). 묶음 강의 `lib/csat/bundles/<type>-NN.lecture.json` 49(refrain · items open/short/long/lures/transform · contrast).
명령: `cat lecture-data/*.json | grep -o '"role": *"[a-z_]*"' | sort | uniq -c` → wrapup 796 · trap 789 · eliminate 3,184. `cat bundles/*.lecture.json | grep -o '"r": *"[a-z_]*"' | sort | uniq -c` → wrapup 240 · trap 737 · eliminate 784.
**takeaway.ts 의 한 줄을 그대로 담은 문항 강의 0건**(파싱된 14유형 확인). 문항 강의 wrapup 은 강의마다 다른 문장 → 「기준 줄」이 유형 단위로 공유되지 않는다. 묶음 기준은 강의가 아니라 묶음 JSON `criterion.rule`.

| 유형 | 문항 강의(=고유 wrapup) | 묶음 | 묶음 조각(근사) | 고유 refrain | 고유 criterion.rule |
|---|---|---|---|---|---|
| BLANK | 115 | 8 | 123 | 1 | 8 |
| BLANK2 | 4 | 1 | 17 | 1 | 1 |
| CHART | 29 | 1 | 17 | 1 | 1 |
| CLAIM | 23 | 2 | 34 | 1 | 2 |
| FACT | 28 | 1 | 17 | 1 | 1 |
| GIST | 29 | 2 | 34 | 1 | 2 |
| GRAMMAR | 28 | 3 | 51 | 1 | 3 |
| IMPLY | 22 | 2 | 33 | 1 | 2 |
| INSERT | 56 | 4 | 63 | 1 | 4 |
| IRRELEVANT | 28 | 2 | 33 | 1 | 2 |
| MOOD | 28 | 1 | 17 | 1 | 1 |
| NOTICE | 57 | 1 | 17 | 1 | 1 |
| ORDER | 55 | 4 | 66 | 1 | 4 |
| PURPOSE | 27 | 2 | 34 | 2 | 2 |
| REFER | 6 | 1 | 17 | 1 | 1 |
| SUMMARY | 28 | 2 | 34 | 1 | 2 |
| TITLE | 31 | 2 | 34 | 1 | 2 |
| TOPIC | 29 | 2 | 34 | 1 | 2 |
| VOCAB | 29 | 2 | 34 | 1 | 2 |
| X-BLANK | 6 | 1 | 17 | 1 | 1 |
| X-BLANK2 | 1 | – | – | – | – |
| X-FACT | 29 | 1 | 17 | 1 | 1 |
| X-ORDER | 29 | 1 | 17 | 1 | 1 |
| X-REFER | 29 | 1 | 17 | 1 | 1 |
| X-TITLE | 28 | 1 | 17 | 1 | 1 |
| X-VOCAB | 22 | 1 | 17 | 1 | 1 |

조치: 문항 강의 wrapup · trap cue · 묶음 refrain · criterion.rule 모두 **원장** (강의 조각은 원장 id 를 참조해 생성).

## 5. 위험이 큰 어긋남 (원장 판정 전, 표면끼리의 충돌만)

1. **함정 이름 체계 6개 병존** — atlas 22(학평 25–26) · understanding-check 손 사본 ~20 · 진단 C1–C9 · pattern-material 7 · inquiry OPERATION 15 · meaning-support 9 · cause-probe 6. 그 위에 DB `choice_analysis.trap` 자유 문자열 1,856종. 「내가 걸린 곳」 · 진단 지도 · 드릴이 같은 오답을 서로 다른 이름으로 부른다.
2. **유형 기준 원천 4곳이 서로 연결 안 됨** — teaching-contract(26) · takeaway.ts · 묶음 criterion(BLANK 만 8개 규칙) · 문항 강의 wrapup(강의마다 다름). 화면의 「가져갈 한 줄」(takeaway)과 같은 묶음의 「이 문항의 기준」(criterion)이 다른 말을 할 수 있다.
3. **CSAT_LEARNER_PROCEDURE.md 「검증본」이 코드 기준과 이미 모순** — 「빈칸부터 시작 말라」 · 「주제문 하나 찾기」 vs teaching-contract '주제문은 첫/마지막 문장…에서 깨진다' · takeaway '빈칸이 늘 주제문 자리는 아니에요'.
4. **풀이 순서 3벌** — LOOP_STAGES 7 · inquiry SCENES 7 · overlay-reveal 순서, 그리고 모든 유형에 한 틀인 「답 번호부터 고르세요」. §5.3 갈래별 걸음과 가장 크게 부딪칠 곳.
5. **DB 분석 본문 8,403행**(solve_procedure · choice_analysis · type_reports.procedure_steps)이 화면 GrammarTool · AnalysisTheater 에 직접 나온다 — overlay 없이 원장을 바꾸면 화면과 분석이 즉시 갈린다.
6. 숙달 · 다음 문항 고르기는 방법 신호(갈래 · 기준 id)를 전혀 쓰지 않는다(정답률 · 회차 · 출제 빈도만). 진단은 별도 A/C 체계.
7. 「내 기준」 저장분은 지금 기준 문장 텍스트로 저장 — 원장 id 로 바꾸면 기존 저장분 이관이 필요.

## 6. 요약

| 표면 묶음 | 표면 수 | 손으로 적은 방법 문장 |
|---|---|---|
| 분석 — DB 칸 | 12 | 0 (전부 생성, 8,403+98행) |
| 분석 — lib 함정 체계 | 16 | 7 |
| 분석 — lib 기준 · 순서 · 데이터 | 22 | 9 |
| 분석 — 문서 | 1 | 1 |
| 화면 — 판단 · 장면 · 한 줄 | 26 | 23 |
| 화면 — 노트 · 내 함정 | 5 | 5 |
| 화면 — 유형 목록 · 메뉴 | 6 | 5 |
| 화면 — 빈 화면 · 오류 | 7 | 7 |
| 화면 — 옛 화면 | 8 | 6 |
| 기능 · 과정 | 25 | 14 |
| 강의 (문항 29파일 · 묶음 49파일) | 2 | 2 (생성물이나 원장 미참조) |
| **합계** | **130** | **79** |

조치 범주 개수(대략): 원장 ~60 · 다시 ~30 · 없앰(후보 포함) ~6 · 보류/유지 ~34.

// output/claude-team/r0-lincoln-grass-pair/build.mjs
// 고정 입력 6개에서 Lincoln/Grass 제목 문항 후보 비교 산출물을 만든다. 입력은 읽기만 하고 SQL 파일은 실행하지 않는다(문자열로만 읽는다).
import { readFileSync, writeFileSync } from 'node:fs';
import { INPUTS, LINCOLN, GRASS, sha, readInputs } from './inputs.mjs';

const { lincoln, grass } = readInputs();
const words = (s) => s.trim().split(/\s+/).length;
const out = (name, obj) => writeFileSync(new URL(`./${name}`, import.meta.url), JSON.stringify(obj, null, 2) + '\n');

const identity = (x, meta) => ({
  item_id: x.id, type: x.type, article_id: meta.article_id, article_body_sha256: meta.body_sha256,
  passage_sha256_utf8: sha(x.payload.passage), passage_words: words(x.payload.passage),
  payload_pg_sha256: meta.payload_pg_sha256 ?? 'UNKNOWN', key_pg_sha256: meta.key_pg_sha256 ?? 'UNKNOWN',
  source_file: meta.source_file, source_label: meta.source_label, passage_kind: meta.passage_kind,
  key: x.answer_key.answer,
  choice_words: x.payload.choices.map(words),
});

const comparison = {
  artifact: 'R0-LINCOLN-GRASS-PAIR-READINESS-20261101 v1',
  task_id: 'T-0351',
  inputs: Object.fromEntries(INPUTS.map((i) => [i.path, i.sha256])),
  current_database_requeried: false,
  sql_executed: false,
  items: {
    lincoln: identity(lincoln, LINCOLN),
    grass: identity(grass, GRASS),
  },
  distinct_complete_tasks: lincoln.id !== grass.id && sha(lincoln.payload.passage) !== sha(grass.payload.passage),
  excluded_sibling_tasks: {
    note: '같은 지문의 topic 문항은 관찰 대상에서 뺀다(같은 지문 title+topic 중복 관찰 금지).',
    lincoln_topic: 'b72011b0-91e1-46bc-bf35-d2ef20f1aaea',
    grass_topic: '417b9e52-a732-40ab-ab07-973c14455533',
  },
  construct_hypothesis: {
    status: 'HYPOTHESIS_NOT_VALIDATED',
    target: '지문 전체의 중심 의미(제목) vs 참이지만 부차적인 세부',
    lincoln: {
      decisive_support: ['And he made some very important decisions while there.', 'It was also quiet -- a place to think.', 'Lincoln spent much of his time there writing.'],
      demand: '지문에 명시된 목적 단서("It was also quiet -- a place to think"·중요한 결정·글쓰기)를 거리·말·부지·더위 같은 배경 세부와 구별해 통합한다.',
      distractors: {
        '2': '참인 세부(말을 타고 오감) — 중심 아님',
        '3': '더위를 피한 동기만 일반화 — 부차 세부를 Washington 전체로 확대',
        '4': '참인 배경(Soldiers’ Home 부지) — 중심 아님',
        '5': '"unguarded" 와 명시적으로 어긋나 사실 대조만으로 제거 가능',
      },
    },
    grass: {
      decisive_support: ['That idea is what gives us the expression “like watching grass grow.”', 'We use this expression to describe an experience that is uninteresting.', "we can say they don't let grass grow under their feet."],
      demand: '두 관용 표현과 각각의 예문 쌍이 "expression" 같은 메타언어 표지로 명시돼 있다.',
      distractors: {
        '1': '도입 봄 장면을 글의 주제로 오해',
        '3': '예문 하나(긴 연설)만 확대',
        '4': '잔디 장면을 원예 조언으로 오해',
        '5': '예문 하나(긴 경기)만 확대',
      },
    },
  },
  differences: {
    genre: 'Lincoln = 역사·장소 설명문(서사적 묘사). Grass = 관용 표현을 가르치는 언어 교육 방송 글. 장르가 다르다.',
    topic_vocabulary: 'Lincoln: 고유명사·역사 배경(Soldiers’ Home, one-fourth). Grass: 관용구 2개(like watching grass grow / not let grass grow under one’s feet)·tedious·on-the-go.',
    idiom: 'Grass 는 관용구 이해 자체가 정답 근거다. Lincoln 은 관용구가 없다. 관용 지식 유무가 성패를 가를 수 있어 같은 구성개념을 재는지 불확실하다.',
    length: `Lincoln ${words(lincoln.payload.passage)}어 vs Grass ${words(grass.payload.passage)}어 — 약 1.9배 차이.`,
    inferential_demand: 'Lincoln 은 명시된 목적 단서를 배경 세부와 통합하고, Grass 는 명시된 두 관용구/예문 쌍을 묶는다. 어느 쪽이 더 어렵다는 방향은 측정되지 않았고 주장하지 않는다.',
    answer_position: 'Lincoln 정답 ①, Grass 정답 ②. 두 문항뿐이라 위치 단서·편향을 판정할 수 없다.',
    option_length_cue: 'Grass 정답 ②가 가장 긴 선택지 중 하나이고 콜론 구조라 형식 단서가 될 수 있다. Lincoln 정답은 길이 단서가 약하다. 측정하지 않은 가설이다.',
    direction_effects: '어느 쪽을 먼저 보느냐(Lincoln→Grass / Grass→Lincoln)의 순서 효과는 알 수 없다(NOT_RUN).',
    exposure: '두 지문 모두 같은 지문의 topic 문항과 함께 안내 연습으로 이미 노출될 수 있다. 미노출(unseen)을 주장하지 않는다.',
    prevents_pre_post_comparability: true,
    prevents_reason: '장르·관용 지식·길이(약 142어 vs 274어)가 다르고 난이도가 측정되지 않아 사전/사후 점수 차를 학습 효과로 해석할 수 없다. 난이도 동등성도 측정되지 않았다.',
  },
  verdict: 'CANDIDATE_ONLY',
  judgements: {
    main_construct: 'CANDIDATE',
    measurement_difficulty_equivalence: 'INSUFFICIENT',
    measurement_reason: '장르(역사 설명문 vs 관용 표현 교육 글)·관용 지식 의존·길이(약 142어 vs 274어)가 다르고 난이도는 측정되지 않았다.',
    real_learner_exposure: 'UNKNOWN',
  },
  verdict_reasons: [
    '두 문항 모두 고정 입력에서 ID·정답·지문이 확인되고 서로 다른 완결 과제다.',
    '둘 다 "제목 = 중심 의미 vs 부차 세부" 형식이라 넓은 구성개념 가설의 후보로는 둘 수 있다.',
    '그러나 장르·관용 지식·길이(약 142어 vs 274어) 차이와 난이도 미측정으로 난이도 동등·사전/사후 비교 가능성은 성립하지 않는다. 비교 가능 쌍(SOURCE_READY)이나 효과 측정 도구로 쓰지 않는다.',
  ],
  not_claimed: ['difficulty_equivalence', 'unseen_status', 'efficacy_pass', 'source_ready', 'independent_transfer_assessment', 'db_or_publication_change'],
  observation_design: {
    status: 'DESIGN_DESCRIPTORS_ONLY_NOT_DB_ENUMS',
    prompt_file: 'observation-prompts.json',
    review_key_file: 'observation-review-keys.json',
    fields: {
      attempt: 'UNKNOWN', submission: 'UNKNOWN', help_used: 'UNKNOWN', reveal_used: 'UNKNOWN',
      prior_exposure: 'UNKNOWN', rubric: 'NOT_RUN', permission: 'NOT_RUN', validity: 'NOT_RUN',
    },
    field_descriptions: {
      attempt: '학습자가 선택지를 고른 횟수·순서(기록 방법 미정)',
      submission: '최종 제출 선택지(정답 여부는 review key 쪽에서만 판정)',
      help_used: '힌트·사전·번역 사용 여부',
      reveal_used: '정답·해설 공개를 본 뒤의 시도인지',
      prior_exposure: '같은 지문·같은 지문 topic 문항을 이미 봤는지',
      rubric: '판정 기준(사전 구축 정답만 사용, 자유서술 채점 없음)',
      permission: '관찰·기록 동의와 권한',
      validity: '관찰이 구성개념을 재는지에 대한 독립 검토',
    },
    results: 'NOT_RUN — 학습자 관찰·연구를 하지 않았다.',
  },
};

const prompt = (x, label) => ({ label, item_id: x.id, stem_ko: x.payload.stem_ko, passage: x.payload.passage, choices: x.payload.choices, choice_language: x.payload.choice_language });
const key = (x, label) => ({ label, item_id: x.id, answer: x.answer_key.answer, rationale_ko: x.answer_key.rationale_ko });

out('comparison.json', comparison);
out('observation-prompts.json', { audience: 'learner_display', items: [prompt(lincoln, 'A'), prompt(grass, 'B')] });
out('observation-review-keys.json', { audience: 'review_only_never_display', items: [key(lincoln, 'A'), key(grass, 'B')] });

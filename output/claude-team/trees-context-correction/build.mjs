// output/claude-team/trees-context-correction/build.mjs
// 고정 입력에서 5개 패치 산출물(correction-artifact.json)을 만든다. 입력 파일은 읽기만 한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIR = 'D:/workspace/Vocaflow/output/platform-audit-20261025/evidence/continuous-execution-20261027/usgs-qualification/';
const INPUT = DIR + 'trees-recovered-independent-input.json';
const REVIEW = DIR + 'TREES_INDEPENDENT_REVIEW.md';
const sha = (b) => createHash('sha256').update(b).digest('hex');
const raw = readFileSync(INPUT);
const j = JSON.parse(raw.toString('utf8'));
const ART = 'toolu_016eJADQxKz712rWJzTpnp1b';
const Q = 'toolu_01UDgFp4uzRFcUGfBUbLHCfx';
const S = 'toolu_01NTh4C8axdxDdhzkHFx26NC';
const set = j.inputs[S].rows[0];
const word = (w) => set.words.find((x) => x.row.word === w).row;
const q = (id) => JSON.parse(j.inputs[Q].rows.find((r) => r.id === id).k);
const TITLE = '5308d884-d403-487c-93b0-23a7a5a9e584';
const TOPIC = '0000b6c4-5974-40e7-b682-38abd0efbb9c';

const vocab = (w, add, reason) => {
  const r = word(w);
  return {
    target_kind: 'shared_word', input_key: S, set_id: set.id, row_id: r.id, word: r.word,
    field_path: 'meaning_ko', before: r.meaning_ko, after: `${r.meaning_ko}; ${add}`,
    semantic_reason: reason, source_sentence: r.source_sentence,
  };
};
const rat = (id, after, reason) => ({
  target_kind: 'article_practice_item', input_key: Q, row_id: id, field_path: 'k.rationale_ko',
  before: q(id).rationale_ko, after, answer_unchanged: q(id).answer, semantic_reason: reason,
});

const patches = [
  vocab('canopy', '(나무의) 수관, 나뭇가지·잎이 이룬 덮개(수목 피복)',
    '본문 "residential tree canopy"·"high-canopy neighborhoods"는 주거지의 나무 덮개(수관 피복)를 뜻한다. 기존 뜻(인공 차양)·품사·예문(rainforest canopy)·원문 문장은 그대로 두고 문맥 뜻만 덧붙인다.'),
  vocab('reap', '(혜택·결과를) 얻다, 누리다',
    '본문 "for the most vulnerable groups to reap its benefits"는 곡물 수확이 아니라 혜택을 얻는다는 뜻이다. 기존 수확 뜻·예문은 보존한다.'),
  vocab('override', '(다른 영향·효과보다) 우세하다, 압도하다',
    '본문 "stressors ... may override the calming effects of nature"는 결정 무효화가 아니라 다른 스트레스 요인이 자연의 진정 효과보다 우세할 수 있다는 뜻이다. 기존 뜻·예문은 보존한다.'),
  rat(TITLE,
    "글은 통념을 먼저 세우고 그 범위를 한정한다 — \"Our study found that the benefits of trees aren't equally experienced\". 나무와 건강의 연관은 소득·학력·고용이 나은 쪽에서 나타났고 가장 취약한 집단에서는 나타나지 않았다는 결과가 이어진다. 그래서 ①이 제목이다. ⑤는 공원 가까이 사는 것이 수명을 늘린다는 일반적 혜택만 내세울 뿐, 건강과의 연관이 집단에 따라 달랐다는 글의 중심을 놓친다. 글은 나무의 건강 효과 자체를 부정하지 않고, 모두에게 같다는 일반화를 제한할 뿐이다. ②③④는 소재를 빌렸을 뿐 글이 내리는 판단이 아니다.",
    '집단 간 일반화 제한: 원 해설은 ⑤를 "글의 결론과 반대"라고만 해 건강 효과 자체가 부정된 것처럼 읽힐 수 있다. ⑤ 자체는 모든 사람·동일 효과를 명시하지 않으므로, 일반적 혜택 강조가 집단별 차이라는 중심을 놓친다는 점으로 오답 이유를 한정한다. 본문은 일반적 연관(generally associated)을 인정하고 모든 집단에 동일하다는 일반화만 제한한다. 정답 ①은 그대로다.'),
  rat(TOPIC,
    "연구가 한정한 통념은 \"if we plant trees, everyone's health will get better\" 이고, 결과는 나무 덮개와 건강 지표의 연관이 소득·학력·고용이 높은 쪽에서만 나타났다는 것이다. 그래서 대상(수관)과 각도(혜택의 불균등)를 함께 담은 ③이 주제다. ④는 나무가 스트레스를 줄이고 수명을 늘린다는 효과를 '입증된 힘'으로 내세우지만, 이 글의 연구는 관찰 자료에서 연관(association)을 살핀 것이라 인과 효과를 입증했다고 말하지 않으며, 글의 중심도 집단별 차이다. 그래서 ④는 주제가 아니다. 나머지는 측정 도구·용어 풀이·조언에 머문다.",
    '관찰 연관과 인과 구분: 원 해설은 ④를 "글이 반박하려고 끌어온 통념"이라 불러 일반적 건강 효과가 반박된 것처럼 가르친다. 본문은 그것을 반박하지 않으며 연구는 CDC 자료와 위성 지도를 맞춘 관찰적 연관 분석이다. 반박을 지어내지 않고 연관/인과 차이와 중심 내용 불일치로 오답 이유를 한정한다. 정답 ③은 그대로다.'),
].map((p, i) => ({
  patch_no: i + 1, input_sha256: sha(raw), ...p,
  review_status: 'AI_REVIEWED_PENDING_INDEPENDENT', producer: 'claude (trees-mate)',
}));

const out = {
  artifact: 'TREES-EXISTING-CONTEXT-CORRECTION-20261101 v1',
  task_id: 'T-0346',
  inputs: {
    'trees-recovered-independent-input.json': sha(raw),
    'TREES_INDEPENDENT_REVIEW.md': sha(readFileSync(REVIEW)),
  },
  snapshot_recovered_at: j.recovered_at,
  current_database_requeried: false,
  article: { id: j.inputs[ART].rows[0].id, content_sha256: j.inputs[ART].rows[0].csha },
  word_set: { id: set.id, version: set.version, ssha: set.ssha },
  allowed_fields: { shared_word: ['meaning_ko'], article_practice_item: ['k.rationale_ko'] },
  out_of_scope: [
    'grammar_fix 111eabb1-3796-4cb6-a9f6-93bdb16b102f 의 "while" 단수 해설 오류: 고치지 않았고 검토했다고 주장하지 않는다',
    '다른 문항 9개·어휘 15개·본문·정답·버전은 검토·변경 대상이 아니다',
    'DB/SQL/Auth/권리/사진/R0 적격성/발행/학습자 기록',
  ],
  r0_eligible: false,
  applied_to_db: false,
  patches,
};
writeFileSync(new URL('./correction-artifact.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');

// output/claude-team/r0-paired-reading-material/qualification/build.mjs
// T-0361 동결 산출물과 설계 원문에 결속된 rubric.json · qualification.json 을 만든다. 입력은 읽기만 한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const sha = (b) => createHash('sha256').update(typeof b === 'string' ? Buffer.from(b, 'utf8') : b).digest('hex');
const HERE = new URL('./', import.meta.url);
const T361 = new URL('../', import.meta.url);
const A = 'D:/workspace/Vocaflow/output/platform-audit-20261025/';
const R = A + 'evidence/stage1-design-receipts/';

// 계약에 고정된 입력 + 설계 권위 원문(실제 파일 sha)
export const PINNED = {
  t0361_commit: '2ef905af792ef2da406b615a52157a02ec1c5342',
  t0361: {
    'manifest.json': '1b52bdfc1d845f915596f18ae1b7ae901637f0ab36ae7b080ead125a2521213e',
    'learner-prompts.json': 'f3e7b4b4ce8c9f2f26c41313ebc3c104c72dc22e5eb0765bb5037f1e7099628a',
    'review-keys.json': '3ef10e37f94030ff12e934681d05eb84e0f786cdb1e9ccc9751c299cdb9dbe4b',
    'build.mjs': '9f6b38b2067093df9c323cb12068182dda6de4a310e6ca7e065c199c48c39341',
    'validate.mjs': '7ae93b40f06f9759884d6e585c45cd0d1777b060442001d22f295877a25f950a',
    'validator-output.txt': 'abcb8bd5c856d2f0da0bf40f8f7fe59494380ca72b4c841bf40fe2e5d9870eb6',
  },
  root_public_input: {
    path: 'D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/r0-grass-spread-qualification/current.public-inputs.readonly.json',
    sha256: '62bc810adf7298d9906333578ca3fd8c865915b0d3365ac02da3916e06869bb8',
  },
  design: {
    D2_rev1_2_original: { path: R + 'S1-D2/rev-1.2/ORIGINAL.md', sha256: '205ce23d86b86cf1317612a4311dc8ec164ebaa3dd7bad79184df28a4c7b585d', used: '§5 판정 규칙·배타 우선순위·경계' },
    D2_rev1_2_codex_review: { path: A + 'S1-D2_REV1_2_REVIEW.md', sha256: '3b361439726b5ee32474da05ddc931cbca6971593d3be5e6d3e6d65d1482a916', used: 'C01–C13 판정 사례' },
    D3_rev1_0_original: { path: R + 'S1-D3/rev-1.0/ORIGINAL.md', sha256: 'e29bd5392e53f971f7ee984e914698c6fdc795c334ac6ba402df4e954015a6f4', used: 'C-RD1 명시 의미 · C-RD3 전체 의미(중심/부연 구분)' },
    D3_rev1_0_receipt: { path: R + 'S1-D3/rev-1.0/receipt.json', sha256: '9a6bafb3f48840166f6159f7d5aab0d0905324dfc8ce036ee58d872dfc59b0d2', used: 'S01 V-level 진단 단위 · S02 시도 대 facet 통과 · S03 직접 공급≠현재 적격' },
    D6_rev1_0_original: { path: R + 'S1-D6/rev-1.0/ORIGINAL.md', sha256: '457e9423393fbca1411da0c944fe207494735344fa2fa136dc9a5b0d3aa6eb06', used: '§3 시도 단위·판정 순서·반례 · §4 소량 절차 · §5 비교 설계 · §10 가상 비판' },
    D6_rev1_0_review: { path: A + 'S1-D6_RECEIPT_REVIEW.md', sha256: '80a5d077224f7bce430141ea3fcd198df57ccba414586e96f965b9955b675748', used: 'D6 별도 검토' },
    T0361_root_review: { path: 'D:/workspace/Vocaflow-AI-Control/verification/reviews/T-0361-final-independent-20261101.md', sha256: 'e3a5e5bea409bcaed72e0fe7034e3106b5212f922c1af9647e928c19128311c1', used: 'Spread key 의역 · Grass5 근거 없는 권고 주석' },
  },
};
export const RUBRIC_REVISION = 'r0-bound-mc-rubric-20261101-v1';

export function readPinned() {
  const t = Object.fromEntries(Object.keys(PINNED.t0361).map((n) => [n, readFileSync(new URL(n, T361))]));
  const d = Object.fromEntries(Object.entries(PINNED.design).map(([k, v]) => [k, readFileSync(v.path)]));
  const root = readFileSync(PINNED.root_public_input.path);
  return { t, d, root };
}

export function buildRubric(t) {
  const M = JSON.parse(t['manifest.json']);
  const P = JSON.parse(t['learner-prompts.json']);
  const K = JSON.parse(t['review-keys.json']);
  const units = Object.entries(M.excerpts).map(([name, e]) => {
    const p = P.items.find((x) => x.draft_id === e.draft_id);
    const k = K.items.find((x) => x.draft_id === e.draft_id);
    return {
      unit_name: name,
      draft_id: e.draft_id,
      rubric_revision: RUBRIC_REVISION,
      source_article_id: e.source_article_id,
      source_body_sha256: e.source_body_sha256,
      existing_published_item_id_not_used: e.existing_published_item_id,
      excerpt_char_range: [e.char_start, e.char_end],
      excerpt_sha256_utf8: e.excerpt_sha256_utf8,
      stem_en: p.stem_en,
      options_sha256: sha(JSON.stringify(p.choices)),
      options: p.choices,
      key: k.key,
      key_option_text: p.choices[k.key - 1],
      construct: 'C-RD3 central/supporting distinction resting on C-RD1 explicit meaning (D3 rev1.0)',
      observable_component: 'ONE authored multiple-choice selection of the unique best central-meaning option',
      component_count: 1,
      component_equals_whole_criterion: true,
      success_rule: 'eligible complete response === key',
      failure_rule: 'eligible complete response in 1..5 and !== key',
      partial: 'partial_not_instantiated (local to this one-component unit; D2 partial achievement is not removed globally)',
      invalid_response: 'blank / out-of-range / partial selection = invalid required evidence -> HOLD, never auto-wrong',
    };
  });
  return {
    artifact: 'R0-BOUND-MC-RUBRIC-QUALIFICATION-20261101 v1 rubric',
    task_id: 'T-0365', depends_on: 'T-0361',
    rubric_revision: RUBRIC_REVISION,
    t0361_commit: PINNED.t0361_commit,
    t0361_artifacts: PINNED.t0361,
    review_keys_revision_sha256: PINNED.t0361['review-keys.json'],
    design_authority: PINNED.design,
    decision_vocabulary_note: 'D2 rev1.2 §5 document language, not a DB enum.',
    order: [
      '1 no reliable attempt/submission and no unit-bound valid result -> UNCONFIRMED (C04/C05); page visit is not an attempt',
      '2 attempt known but any of identity/source revision/rubric revision/rights/exposure/help/procedure/required response missing or invalid -> HOLD (C06-C09, C11)',
      '3 eligible complete keyed choice -> TASK_SUCCESS (C01)',
      '4 eligible complete other valid choice -> TASK_FAILURE (C03); partial not instantiated',
    ],
    attempts: {
      same_attempt_reread: 'not a new attempt (D6 §3.2 refresh/view)',
      multiple_attempts: 'each attempt judged and retained separately; prior results not deleted or copied (C12/C13)',
      aggregation: 'AGGREGATION_UNDETERMINED (no latest/best/mean selection)',
    },
    exposure_rule: 'Prior exposure to the published article, its published items, overlapping excerpt, help or answers invalidates that person\'s unseen claim; incomplete history is UNKNOWN -> HOLD; a different draft ID is never fresh by itself. CSAT-only exposure ledgers are not used with article UUIDs.',
    student_material_rule: 'Learner prompts carry no key/rationale/quotes and no revealing title or source URL framing.',
    not_included: ['reasoning_subscore', 'free_writing_scoring', 'general_english_score', 'mastery', 'period', 'sample_size', 'threshold', 'growth_claim'],
    units,
  };
}

export function buildQualification(t) {
  const M = JSON.parse(t['manifest.json']);
  return {
    artifact: 'R0-BOUND-MC-RUBRIC-QUALIFICATION-20261101 v1 qualification',
    task_id: 'T-0365', depends_on: 'T-0361', rubric_revision: RUBRIC_REVISION,
    intended_slice: 'C-RD1 explicit meaning feeding C-RD3 central-vs-supporting integration; idiom meaning stated in each excerpt',
    statuses: {
      candidate: 'CANDIDATE_READY_FOR_FURTHER_QUALIFICATION',
      empirical_pair_comparability: 'NOT_ESTABLISHED',
      rights_additional_proof: 'NOT_PROVIDED',
      rights_note: 'Only current DB flags published/copyright_safe_in_kr=true from Root snapshot; no new rights or publication approval inferred.',
      person_exposure: 'UNKNOWN',
      participants_consent: 'NOT_PROVIDED',
      product_assessment_installation: 'NONE',
    },
    known_differences: M.remaining_differences,
    known_differences_summary: {
      length_words: { grass: M.excerpts.grass.word_count, spread: M.excerpts.spread.word_count },
      idiom: 'one idiom each; second expressions excluded',
      inference: 'Spread key joins definition with a separate consequence sentence',
      longest_key_cue: 'both keys are the longest option; not equalized',
    },
    reviewer_annotations: [
      { id: 'T0361-R1', unit: 'spread', note: 'Spread key 4 paraphrases the idea; it does not literally quote the idiom (corrects the manifest\'s generalized "quote the idiom wording").', changes_key: false },
      { id: 'T0361-R2', unit: 'grass', option: 5, note: 'Grass option 5 is an unsupported positive recommendation, not a strict logical contradiction (boring does not logically exclude relaxing).', changes_key: false },
    ],
    producer_originals_preserved: true,
    not_claimed: ['empirical_equivalence', 'unseen_clearance', 'study_consent', 'actual_administration', 'independent_performance', 'retention', 'transfer', 'causal_effect', 'rights_clearance', 'READY_ASSESSMENT', 'growth'],
    current_database_requeried: false, learner_records_created: false, applied_to_db: false,
    review_status: 'AI_REVIEWED_PENDING_INDEPENDENT', producer: 'claude (trees-mate)',
  };
}

if (process.argv[1]?.endsWith('build.mjs')) {
  const { t } = readPinned();
  for (const [n, h] of Object.entries(PINNED.t0361)) if (sha(t[n]) !== h) throw new Error(`T-0361 ${n} mismatch — STOP`);
  const w = (n, o) => writeFileSync(new URL(n, HERE), JSON.stringify(o, null, 2) + '\n');
  w('rubric.json', buildRubric(t));
  w('qualification.json', buildQualification(t));
}

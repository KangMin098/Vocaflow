// output/claude-team/trees-grammar-context/build.mjs
// 고정 입력에서 grammar_fix 111eabb1 의 가산적 해설 교정 제안(correction.json)을 만든다. 입력 파일은 읽기만 한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIR = 'D:/workspace/Vocaflow/output/platform-audit-20261025/evidence/continuous-execution-20261027/usgs-qualification/';
const INPUT = DIR + 'trees-recovered-independent-input.json';
const REVIEW = DIR + 'TREES_INDEPENDENT_REVIEW.md';
const sha = (b) => createHash('sha256').update(b).digest('hex');
const raw = readFileSync(INPUT);
const j = JSON.parse(raw.toString('utf8'));
const Q = 'toolu_01UDgFp4uzRFcUGfBUbLHCfx';
const ID = '111eabb1-3796-4cb6-a9f6-93bdb16b102f';
const rows = j.inputs[Q].rows.filter((r) => r.id === ID);
if (rows.length !== 1) throw new Error(`expected 1 row, got ${rows.length}`);
const row = rows[0];
// 직렬화 관례: 저장된 p/k 원문 문자열(UTF-8)의 sha256 = row.ps/ks = r0-next-candidate-r2-hashes.json 의 payload/answer_key_sha256
const PS = '81b5cf4b16c8248bbbd1ba00650a6cdda2d51dc7e5d032fcd83abe1f929cabe5';
const KS = 'bffa62e4078ec2649ee60f3c546ffb6c464d8a4493eb3ec4676ba2ef1118bebb';
if (sha(Buffer.from(row.p, 'utf8')) !== PS || sha(Buffer.from(row.k, 'utf8')) !== KS) throw new Error('preimage mismatch — STOP');
const p = JSON.parse(row.p);
const k = JSON.parse(row.k);

const wrong = 'those';
const offset = p.stem.indexOf(wrong);
const repaired = p.stem.slice(0, offset) + k.text + p.stem.slice(offset + wrong.length);
const later = 'that was not the case';

const out = {
  artifact: 'TREES-GRAMMAR-CONTEXT-CORRECTION-20261101 v1',
  task_id: 'T-0355',
  inputs: {
    'trees-recovered-independent-input.json': sha(raw),
    'TREES_INDEPENDENT_REVIEW.md': sha(readFileSync(REVIEW)),
  },
  snapshot_recovered_at: j.recovered_at,
  current_database_requeried: false,
  applied_to_db: false,
  r0_eligible: false,
  item: {
    input_key: Q, row_id: ID, type: row.type,
    payload_sha256: PS, answer_key_sha256: KS,
    serialization: 'sha256(UTF-8 bytes of stored p / k JSON text, as-is) — equals row.ps/ks and r0-next-candidate-r2-hashes.json',
  },
  original: { payload: row.p, answer_key: row.k },
  unchanged: { stem: p.stem, options: p.options ?? null, answer_text: k.text, rule: k.rule },
  target: {
    wrong_token: wrong, char_offset: offset, occurrence: 'first and only "those" in stem',
    replacement: k.text,
    distinct_from: `later "${later}" at char ${p.stem.indexOf(later)} (demonstrative subject pronoun, not the target)`,
    repaired_sentence: repaired,
  },
  proposed: {
    field_path: 'k.explanation_ko',
    before: k.explanation_ko,
    after: '"those while" 의 "those"가 틀렸다. "found" 뒤에는 무엇을 알아냈는지 담는 절이 와야 하고, 그 절을 이끄는 접속사 "that"이 필요하다. "while"은 명사가 아니라 그 that절 안에서 양보(~이긴 하지만)를 여는 접속사다 — "while higher tree canopy is generally associated with lower allostatic load" 가 양보 부분, "that was not the case for the most vulnerable groups" 가 that절의 본뜻이다. 뒤쪽 "that was not the case"의 "that"은 앞 내용을 가리키는 지시대명사로, 고칠 대상이 아니다. 고치면 "And they found that while higher tree canopy is generally associated with lower allostatic load, that was not the case for the most vulnerable groups." 가 된다.',
    semantic_reason: '원 해설은 "while"을 단수 명사로 보고 지시어 수 일치로 설명해 틀린 문법을 가르친다. 실제 구조는 found + that 명사절(내용절)이며 while은 그 안의 양보 종속절을 연다. 정답 텍스트 "that"·stem·rule 값은 그대로다.',
    linguistic_descriptor: 'complementizer',
    descriptor_status: 'LINGUISTIC_REVIEW_DESCRIPTOR_NOT_APPROVED_ENUM',
    original_rule_assessment: 'rule="demonstrative" is unsupported for this use',
    classification_consumer_compatibility: 'NEEDS_CONSUMER_REVIEW',
  },
  review_status: 'AI_REVIEWED_PENDING_INDEPENDENT',
  producer: 'claude (trees-mate)',
  out_of_scope: [
    'rule enum 변경·마이그레이션, 다른 Trees 문항·어휘·본문',
    'Trees 권리/사진/난이도·R0 적격성 PASS',
    'DB/SQL/update/발행/학습자 기록',
  ],
};
writeFileSync(new URL('./correction.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log('offset', offset, repaired);

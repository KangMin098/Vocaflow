// output/claude-team/r0-lincoln-grass-pair/inputs.mjs
// 고정 입력 경로·해시와 두 문항 원문 추출. SQL 파일은 문자열로만 읽고 실행하지 않는다.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const sha = (b) => createHash('sha256').update(b).digest('hex');
const E = 'D:/workspace/Vocaflow/output/platform-audit-20261025/evidence/continuous-execution-20261027/';
export const INPUTS = [
  { path: 'D:/workspace/Vocaflow-AI-Control/runtime/team-pilot-20261028/mc-cfb-items.json', sha256: '38a0517453e7d1131abdf5359c475357ccbdb8b1efe7bb1ccc5d7a36ec204611' },
  { path: E + 'usgs-qualification/r0-lincoln-current-qualification.json', sha256: 'bb679fb67cc4606252e35e7f8c12ee129a09ff84b9d7f5f4d1655034b7d81bc5' },
  { path: E + 'r0-c-reading-input-bundle.json', sha256: '8e1e4037eb758e21c0e05bf23a8be39929a9da5760ea03da63737a57db39f9c7' },
  { path: E + 'grass-local-draft/grass-items.draft.json', sha256: 'cb3cbd8a3af3e8ad6ac374eab4b2afca99ae67986d2bf7fcfe0314d6ff4f7efb' },
  { path: E + 'grass-local-draft/grass-r0.apply.v3.proposal.sql', sha256: '3b7bc7cde162b14b39c65eb4d31e72c864d002899280ba914df3571a0066b436' },
  { path: E + 'GRASS_LOCAL_REVIEW_AND_NEXT_DELTA.md', sha256: '0241aa3ff478d2ac9eab3c8ad53e6a08cb9fbd0b29b2afcbde23f32164f488a6' },
];
export const LINCOLN = {
  item_id: 'b69f287f-7d20-4770-8b88-8dfe0050ad0f', key: 1, article_id: '267ef969-2a3a-4dc9-b6b7-a85246df543f',
  body_sha256: 'f6fce3159b15c2c0cb8c6795d5e6e51f02240eb3725d14f40601b119c195f1df',
  passage_sha256: '780700b24cbb375bbf809cedac71ab31126c93afe2ea9f40ed7f2968c3d59b2a',
  payload_pg_sha256: 'f00480d38a3a5042d7a70823886f193817d9d58114973b78b4cb3b89ccf9044d',
  key_pg_sha256: '78594a08b016ccb1c269b79f6d01f8b2be856474379b0a3befa38fc85805cdb1',
  source_file: 'mc-cfb-items.json#rows[id] (DB SELECT 2026-10-28 사본) + r0-lincoln-current-qualification.json',
  source_label: 'UNKNOWN (입력에 출처 라벨 없음)', passage_kind: '기사 본문 앞부분 발췌(prefix)',
};
export const GRASS = {
  item_id: 'ee5a3e66-ee79-489f-b639-5a74c9b97a71', key: 2, article_id: '9c168596-028f-4517-a2f1-e97c942590a9',
  body_sha256: '094e6793032672f3d8a4d9761841d8ff41303285a5eea0c4ef1ec67a9e0f4b3a',
  source_file: 'grass-r0.apply.v3.proposal.sql _grass_reviewed VALUES (읽기만, 미실행) + grass-items.draft.json',
  source_label: 'VOA (voa:8003108, 출처 라벨이며 별도 텍스트 아님)', passage_kind: '본문 2~12줄 연속 발췌 274어(방송 틀 문장 제외)',
};

export function readInputs() {
  const buf = INPUTS.map((i) => readFileSync(i.path));
  const [mc, qual, bundle, draft, sqlBuf] = buf.map((b, k) => (k === 4 ? b.toString('utf8') : k === 5 ? null : JSON.parse(b.toString('utf8'))));
  const l = mc.rows.find((r) => r.id === LINCOLN.item_id);
  const line = sqlBuf.split(/\r?\n/).find((s) => s.includes(`'${GRASS.item_id}'::uuid`));
  const lits = line ? [...line.matchAll(/'((?:[^']|'')*)'::jsonb/g)].map((m) => JSON.parse(m[1].replace(/''/g, "'"))) : [];
  const grass = lits.length === 2 ? { id: GRASS.item_id, type: line.includes("'title'") ? 'title' : 'UNKNOWN', payload: lits[0], answer_key: lits[1] } : null;
  return { buf, lincoln: l, grass, qual, bundle, draft };
}

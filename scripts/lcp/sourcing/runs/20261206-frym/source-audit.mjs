// scripts/lcp/sourcing/runs/20261206-frym/source-audit.mjs
// Existing list metadata only; no network, full text, images or database access.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const input = 'scripts/lcp/sourcing/runs/catalog/frym.jsonl';
const raw = fs.readFileSync(input, 'utf8');
const rows = raw.split(/\r?\n/).filter(Boolean).map(JSON.parse);
const counts = { rows: rows.length, duplicate_doi: 0, no_author: 0, no_license: 0, non_english: 0, reviewer_age_derived_band: 0, no_band: 0, reviewer_age_outside_8_15_rows: 0, license_link_statement_conflict: 0 };
const seen = new Set();
const licenses = {};
const sections = {};
const metaKeys = {};
const genres = {};
const ageBands = {};
const verdicts = {};
const complete = Object.fromEntries(['license', 'license_url', 'license_evidence', 'attribution', 'citation', 'genre', 'age_band', 'audience_fit', 'appeal', 'rights_verdict', 'eligibility', 'body_source', 'body_url', 'source_url', 'description', 'word_count', 'est_v_level'].map(k => [k, 0]));
for (const r of rows) {
  assert.equal(r.source, 'frym');
  const doi = String(r.curation_meta?.doi ?? r.source_id).toLowerCase().replace(/^frym:/, '');
  assert.match(doi, /^10\.3389\/frym\.\d{4}\.\d+$/);
  if (seen.has(doi)) counts.duplicate_doi++;
  seen.add(doi);
  if (!r.author?.trim()) counts.no_author++;
  if (!r.curation_meta?.license_url) counts.no_license++;
  if (r.language !== 'en') counts.non_english++;
  if (/derived from max reviewer age/.test(r.curation_meta?.age_band_evidence ?? '')) counts.reviewer_age_derived_band++;
  if (!r.curation_meta?.age_band) counts.no_band++;
  if ((r.curation_meta?.harvest?.signals?.young_reviewer_ages ?? []).some(n => n < 8 || n > 15)) counts.reviewer_age_outside_8_15_rows++;
  if (/CC BY\)/.test(r.curation_meta?.license_evidence ?? '') && /licenses\/by-sa\//.test(r.curation_meta?.license_url ?? '')) counts.license_link_statement_conflict++;
  const lic = r.curation_meta?.license ?? '(unknown)';
  licenses[lic] = (licenses[lic] ?? 0) + 1;
  for (const s of r.subjects ?? []) sections[s] = (sections[s] ?? 0) + 1;
  const cm = r.curation_meta ?? {};
  for (const k of Object.keys(cm)) metaKeys[k] = (metaKeys[k] ?? 0) + 1;
  const populated = v => typeof v === 'string' ? v.trim().length > 0 : v !== null && v !== undefined;
  const fields = { license: cm.license, license_url: cm.license_url, license_evidence: cm.license_evidence, attribution: cm.attribution_text, citation: cm.citation, genre: r.genre, age_band: cm.age_band, audience_fit: cm.value?.audience_fit ?? cm.audience_fit, appeal: cm.value?.appeal ?? cm.appeal, rights_verdict: cm.rights?.verdict, eligibility: cm.eligibility ?? r.eligibility, body_source: cm.body_source ?? r.body_source, body_url: cm.body_url ?? r.body_url, source_url: r.source_url, description: r.description, word_count: r.word_count, est_v_level: r.est_v_level };
  for (const [k, v] of Object.entries(fields)) if (populated(v)) complete[k]++;
  const genre = r.genre ?? '(missing)'; genres[genre] = (genres[genre] ?? 0) + 1;
  const band = cm.age_band ?? '(missing)'; ageBands[band] = (ageBands[band] ?? 0) + 1;
  const verdict = cm.rights?.verdict ?? '(missing)'; verdicts[verdict] = (verdicts[verdict] ?? 0) + 1;
}
const sample = r => ({ source_id: r.source_id, title: r.title, author: r.author, description: r.description, license: r.curation_meta?.license, license_evidence: r.curation_meta?.license_evidence, age_band: r.curation_meta?.age_band, reviewer_ages: r.curation_meta?.harvest?.signals?.young_reviewer_ages });
const result = {
  input, sha256: crypto.createHash('sha256').update(raw).digest('hex'), counts, licenses, sections,
  sampled_metadata: rows.slice(0, 3).map(r => ({ source_id: r.source_id, title: r.title, author: r.author, language: r.language, source_url: r.source_url, license_url: r.curation_meta?.license_url, age_band: r.curation_meta?.age_band, age_band_evidence: r.curation_meta?.age_band_evidence })),
  new_candidates: 0, new_eligible: 0,
  completeness: Object.fromEntries(Object.entries(complete).map(([k, v]) => [k, { populated: v, missing: rows.length - v, percent: v / rows.length * 100 }])),
  distributions: { metaKeys, genres, ageBands, existing_rights_verdicts: verdicts },
  review_flags: { nonstandard_license_samples: rows.filter(r => r.curation_meta?.license !== 'CC BY 4.0').map(sample), missing_age_samples: rows.filter(r => !r.curation_meta?.age_band).slice(0, 3).map(sample), potentially_sensitive_title_samples: rows.filter(r => /Babies|Stroke|Cancer|Depression|Nicotine/i.test(r.title)).slice(0, 5).map(sample) },
  note: 'Existing file evidence only. No new item license/body-access checks and no eligible promotion. Reviewer age is not target reading level.'
};
fs.writeFileSync(new URL('./metadata-audit.json', import.meta.url), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ ...counts, licenses, sha256: result.sha256 }));

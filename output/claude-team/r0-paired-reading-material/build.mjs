// output/claude-team/r0-paired-reading-material/build.mjs
// 고정 입력(Grass · SpreadThin 현재 본문)에서 연속 발췌·학습자 문항·검토 키·정렬 명세를 만든다. 입력은 읽기만 한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const INPUT = 'D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/r0-grass-spread-qualification/current.public-inputs.readonly.json';
export const INPUT_SHA = '62bc810adf7298d9906333578ca3fd8c865915b0d3365ac02da3916e06869bb8';
export const sha = (s) => createHash('sha256').update(typeof s === 'string' ? Buffer.from(s, 'utf8') : s).digest('hex');
export const words = (s) => s.trim().split(/\s+/).length;

// 발췌 경계 = 원문에 실제로 있는 시작·끝 문장(이어 붙이거나 지어낸 글 없음)
export const SPEC = {
  grass: {
    draft_id: 'r0pr-draft-grass-main-01',
    article_id: '9c168596-028f-4517-a2f1-e97c942590a9',
    start: 'Springtime is a time of renewal and growth.',
    end: 'It’s like watching grass grow.',
    stem_en: 'Which of the following best states the main idea of the passage?',
    choices: [
      'Spring is the season when plants wake up and begin to grow again.',
      'The expression "like watching grass grow" is used to describe an experience that is very boring.',
      'Politicians usually give acceptance speeches that last about two hours.',
      'Grass grows more slowly than flowers, so people rarely notice it.',
      'Sitting in a grassy field is a good way to relax and enjoy spring.',
    ],
    key: 2,
    reasons: {
      1: { role: 'TRUE_BUT_SECONDARY_DETAIL', reason: 'True of the opening, but the spring scene only sets up the expression; most of the excerpt explains and illustrates the idiom.', quotes: ['Springtime is a time of renewal and growth.', 'That idea is what gives us the expression'] },
      2: { role: 'KEY', reason: 'The excerpt names the expression, states its meaning, and gives two usage examples; this integrates the whole excerpt.', quotes: ['That idea is what gives us the expression “like watching grass grow.”', 'We use this expression to describe an experience that is uninteresting.'] },
      3: { role: 'EXAMPLE_OVERGENERALIZED', reason: 'One example mentions one politician\'s two-hour speech; it does not say politicians usually do this, and it is only an illustration of the idiom.', quotes: ['he gave a two-hour long acceptance speech'] },
      4: { role: 'UNSUPPORTED_COMPARISON', reason: 'The text contrasts how noticeably flowers bloom, not growth speed, and never claims people rarely notice grass for that reason.', quotes: ['Some flowers bloom in a very noticeable way but that is not the case with grass.'] },
      5: { role: 'CONTRADICTED', reason: 'The text says watching grass grow in a field sounds boring, the opposite of relaxing enjoyment.', quotes: ['That does not sound very interesting. In fact, it sounds really boring.'] },
    },
  },
  spread: {
    draft_id: 'r0pr-draft-spread-main-01',
    article_id: '9eb7e569-b9de-40ab-b45d-5e4eb1a77626',
    start: 'Today we talk about our busy lives.',
    end: 'And it is possible such multitasking could stress us out.',
    stem_en: 'Which of the following best states the main idea of the passage?',
    choices: [
      'Many people have both family and work responsibilities.',
      'Working on many projects at the same time is the best way to finish them.',
      'Religious and community activities matter more than personal projects.',
      'If we take on more than we can handle, we may do nothing well and feel stressed.',
      'Taking care of our health is the most important responsibility we have.',
    ],
    key: 4,
    reasons: {
      1: { role: 'TRUE_BUT_SECONDARY_DETAIL', reason: 'True of the opening list, but it only sets up the problem of having too much; it is not what the excerpt concludes.', quotes: ['Many people have family and work responsibilities.'] },
      2: { role: 'CONTRADICTED', reason: 'The text warns that working on many projects simultaneously may mean none get done well.', quotes: ['If we work on many projects simultaneously, or at the same time'] },
      3: { role: 'UNSUPPORTED_RANKING', reason: 'Activities are listed side by side; the text never ranks them.', quotes: ['We might have religious or community activities.'] },
      4: { role: 'KEY', reason: 'Integrates the idiom meaning (taking on too much) with the stated consequences (poor results, stress).', quotes: ['This expression means we have taken on too much.', 'it is possible that none will get done well, if they get done at all', 'such multitasking could stress us out'] },
      5: { role: 'DISTORTED_DETAIL', reason: 'The text says health is "also important", one item in a list, not the most important.', quotes: ['Taking care of our health is also important.'] },
    },
  },
};

export function buildAll(raw) {
  const j = JSON.parse(raw.toString('utf8'));
  const out = {};
  for (const [name, s] of Object.entries(SPEC)) {
    const row = j.rows.find((r) => r.article_id === s.article_id);
    const start = row.content.indexOf(s.start);
    const end = row.content.indexOf(s.end, start) + s.end.length;
    const excerpt = row.content.slice(start, end);
    out[name] = { s, row, start, end, excerpt };
  }
  return { j, out };
}

if (import.meta.url === new URL(process.argv[1], 'file:').href || process.argv[1]?.endsWith('build.mjs')) {
  const raw = readFileSync(INPUT);
  if (sha(raw) !== INPUT_SHA) throw new Error('input sha mismatch — STOP');
  const { j, out } = buildAll(raw);
  const prompts = { artifact: 'R0-PAIRED-READING-MATERIAL-PREP-20261101 v1 learner prompts', items: [] };
  const keys = { artifact: 'R0-PAIRED-READING-MATERIAL-PREP-20261101 v1 review-only keys', review_only: true, items: [] };
  const excerpts = {};
  for (const [name, { s, row, start, end, excerpt }] of Object.entries(out)) {
    prompts.items.push({ draft_id: s.draft_id, passage: excerpt, stem_en: s.stem_en, choices: s.choices, choice_language: 'en', help: 'NONE' });
    keys.items.push({ draft_id: s.draft_id, key: s.key, options: s.reasons });
    excerpts[name] = {
      draft_id: s.draft_id, source_article_id: row.article_id, source_title: row.title, source_url: row.source_url,
      source_body_sha256: row.body_sha256, existing_published_item_id: row.item_id,
      char_start: start, char_end: end, excerpt_sha256_utf8: sha(excerpt), word_count: words(excerpt),
      starts_at_sentence: s.start, ends_at_sentence: s.end,
    };
  }
  const manifest = {
    artifact: 'R0-PAIRED-READING-MATERIAL-PREP-20261101 v1',
    task_id: 'T-0361',
    input: { path: INPUT, sha256: INPUT_SHA, observed_at_utc: j.observed_at_utc },
    current_database_requeried: false, sql_executed: false, applied_to_db: false, published: false,
    excerpts,
    word_count_note: 'Measured whitespace tokens, descriptive only. Drafting band ~140-170 is structural, not a difficulty cutoff.',
    alignment: {
      operation: 'Both: integrate the central idea (idiom meaning + its use/consequence) versus a true-but-secondary opening detail and distorted/contradicted details.',
      genre: 'Both: VOA Learning English "Words and Their Stories" idiom explanation, same author (Anna Matteo).',
      idiom_dependence: 'Both: one idiom carries the central idea; its meaning is stated explicitly in the excerpt.',
      option_form: 'Both: five English declarative sentences; key position differs (2 vs 4) to avoid a shared position cue.',
      help_conditions: 'Both: no glossary, audio or hints; the source glossary is not part of either excerpt.',
    },
    remaining_differences: {
      genre_structure: 'Grass builds from a concrete scene to the idiom then usage examples; SpreadThin builds from a list of responsibilities to the idiom then consequences.',
      length: 'Grass 167 vs SpreadThin 147 words (measured).',
      vocabulary: 'Grass: renewal, buds, shoots, tedious, acceptance speech. SpreadThin: overwhelmed, overextended, overcommitted, simultaneously, multitasking. Different low-frequency loads; not quantified.',
      knowledge: 'Grass draws on physical imagery of grass/spring; SpreadThin on everyday workload experience. Prior familiarity unknown.',
      inference: 'Grass key restates an explicit definition; SpreadThin key requires joining the definition with a separate consequence sentence (slightly more integration).',
      option_cues: 'Both keys are the longest option and quote the idiom wording (Grass explicitly in quotation marks); length/lexical-overlap cue present in both, not equalized.',
      second_idiom: 'Each source later introduces a second expression (grass under feet / bite off more than you can chew) that is excluded from both excerpts.',
    },
    exposure: {
      status: 'UNKNOWN',
      note: 'No learner history queried. Prospective administration needs participant-specific prior read/help/answer checks; prior guided exposure to either article or its published items makes that task ineligible for that learner\'s unseen evaluation. Article UUIDs are not CSAT item refs and no CSAT exposure ledger is used.',
    },
    pair_verdict: 'CANDIDATE_MATERIAL_ONLY',
    not_claimed: ['difficulty_equivalence', 'unseen_status', 'study_consent', 'actual_administration', 'efficacy_pass', 'READY_ASSESSMENT', 'rights_clearance'],
    review_status: 'AI_REVIEWED_PENDING_INDEPENDENT',
    producer: 'claude (trees-mate)',
  };
  const w = (n, o) => writeFileSync(new URL(`./${n}`, import.meta.url), JSON.stringify(o, null, 2) + '\n');
  w('learner-prompts.json', prompts);
  w('review-keys.json', keys);
  w('manifest.json', manifest);
  console.log(Object.fromEntries(Object.entries(excerpts).map(([k, v]) => [k, v.word_count])));
}

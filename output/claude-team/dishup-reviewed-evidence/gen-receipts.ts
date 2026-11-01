// output/claude-team/dishup-reviewed-evidence/gen-receipts.ts
// Real map helper prepares controlled receipts (server-only aliased to an empty module by the build; no DB/Auth).
import { writeFileSync, readFileSync } from 'node:fs'
import { reviewedArticleEvidence } from '../../../apps/web/src/lib/learner/reviewed-article-evidence'

const input = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const out = input.items.map((it: { id: string; type: string; payload: Record<string, unknown> }) => ({
  item: { id: it.id, type: it.type, paragraphIdx: 0, payload: { passage: it.payload.passage, choices: it.payload.choices, stemKo: it.payload.stem_ko, underline: it.payload.underline, summarySentence: it.payload.summary_sentence } },
  reviewedEvidence: reviewedArticleEvidence(input.article.id, it.id, it.payload.passage),
  crossed: reviewedArticleEvidence(input.article.id, it.id, input.items.find((o: { id: string }) => o.id !== it.id).payload.passage) ?? null,
}))
writeFileSync(process.argv[3], JSON.stringify(out, null, 2))

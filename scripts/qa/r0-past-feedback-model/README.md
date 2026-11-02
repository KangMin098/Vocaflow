# r0-past-feedback-model (PROPOSED)

Pure type/parser/read model for `legacy.dcp.past-feedback/1` (scopes title/topic/blank/content_match). This is a model proposal only. It is not a repository, route, SQL or scoring engine, and it is not proof of production RLS, atomic SQL or actual historical recovery. It is separate from `r0.single-mc.receipt/1` (T-0367..0376).

- `model.mjs`: parseReceipt, readPastFeedback, closed outcomes ready/legacy_summary/withheld/not_found/signed_out/unavailable/invalid
- `examples/`: two fully synthetic receipts (returned_at_grade, not_returned)
- `model.test.mjs`: focused synthetic cases. Run `node --test scripts/qa/r0-past-feedback-model/model.test.mjs`. Exit code is in `evidence/node-test.exit`.

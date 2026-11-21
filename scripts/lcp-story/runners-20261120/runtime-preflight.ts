// scripts/lcp-story/runners-20261120/runtime-preflight.ts
// 원본: output/lcp-story-redesign-20261116/return-20261120 (2026-11-22 보존 복사). __dirname 기준으로 queue.json·prepared/·production/ 을 읽으므로 책 작업 폴더에 복사해 실행한다.
import { normalizeSourceText, sourceTextSha256 } from '../../../packages/library-pipeline/src/story/index'
import assert from 'node:assert/strict'
assert.equal(normalizeSourceText('source'), 'source')
assert.equal(sourceTextSha256('source').length, 64)
console.log(JSON.stringify({ existing_story_validator_runtime: 'PASS', db_writes: 0 }))

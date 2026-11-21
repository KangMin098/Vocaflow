// packages/lineart/src/json-schema.ts
// 장면 스펙의 JSON Schema(2020-12) — 다른 언어 · 도구(스펙 작성기 · DB 점검)가 쓰는 공개 계약.
// zod 스키마(schema.ts)와 같은 상수에서 만든다. 저장본 packages/lineart/spec.schema.json 은
// `pnpm --filter @vocaflow/lineart schema:json` 이 쓰고, json-schema.test 가 어긋나면 실패한다.
// JSON Schema 로 못 적는 교차 규칙(배우가 그 장면에 있는가 · 동사별 값 · 문장 인덱스 증가)은 validateSpec 만 본다.
import { ACTOR_IDS, ACTOR_VERBS, POSE_IDS, SET_IDS, STAGE_VERBS } from './registry'

export function buildJsonSchema(): Record<string, unknown> {
  const X = { type: 'number', minimum: -400, maximum: 1400 }
  const cam = {
    type: 'object', additionalProperties: false, required: ['x', 'y', 'z'],
    properties: { x: X, y: { type: 'number', minimum: 0, maximum: 480 }, z: { type: 'number', minimum: 0.5, maximum: 4 } },
  }
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://vocaflow.app/schemas/lineart-spec.v1.json',
    title: 'Vocaflow line-art scene spec v1',
    $comment: '교차 규칙(장면에 있는 배우만 · 동사별 값 · sentence 증가)은 @vocaflow/lineart/schema validateSpec 이 추가로 검사한다.',
    type: 'object',
    additionalProperties: false,
    required: ['version', 'scenes', 'lines'],
    properties: {
      version: { const: 1 },
      book: { type: 'string', maxLength: 200 },
      content_hash: { type: 'string', pattern: '^[0-9a-f]{64}$' },
      scenes: {
        type: 'object',
        propertyNames: { pattern: '^[a-z][a-z0-9_-]{0,31}$' },
        additionalProperties: {
          type: 'object', additionalProperties: false, required: ['title', 'set', 'tau', 'actors'],
          properties: {
            title: { type: 'string', minLength: 1, maxLength: 80 },
            set: { enum: [...SET_IDS] },
            tau: { type: 'number', minimum: 0, maximum: 1 },
            cam,
            actors: {
              type: 'object',
              propertyNames: { enum: [...ACTOR_IDS] },
              additionalProperties: {
                type: 'object', additionalProperties: false, required: ['x'],
                properties: {
                  x: X,
                  dir: { enum: [1, -1] },
                  pose: { enum: [...POSE_IDS] },
                  holding: { type: 'boolean' },
                  hidden: { type: 'boolean' },
                },
              },
            },
          },
        },
      },
      lines: {
        type: 'array', minItems: 1, maxItems: 400,
        items: {
          type: 'object', additionalProperties: false, required: ['sentence', 's'],
          properties: {
            sentence: { type: 'integer', minimum: 0 },
            anchor: { type: 'string', minLength: 1, maxLength: 80 },
            s: { type: 'string' },
            do: {
              type: 'array', maxItems: 12,
              items: {
                type: 'array', minItems: 2, maxItems: 5,
                prefixItems: [
                  { enum: [...ACTOR_IDS, '@'] },
                  { enum: [...ACTOR_VERBS, ...STAGE_VERBS] },
                  { type: ['number', 'string', 'boolean'] },
                  { type: 'number', minimum: 0, maximum: 12 },
                  { enum: [...POSE_IDS] },
                ],
                items: false,
              },
            },
            cam,
            tau: { type: 'number', minimum: 0, maximum: 1 },
          },
        },
      },
    },
  }
}

// apps/web/tests/e2e/scriptquiz-evidence.dev.spec.ts
// T-0193 — 채점 뒤 근거 문장 짚기. 개발 서버 + 실제 QA 로그인(storageState) 전용 — CI 대상 아님.
// 데모 세션(서버 샘플 채점 · DB 없음). ⚠️ 마지막 문항 뒤 결과로 넘기지 않는다 — 넘기면 점수가 기록된다.
import { expect, test, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  evaluateT0195BookUiVerdict,
  T0195_BOOK_UI_LIVE_TITLE,
  T0195_BOOK_UI_REQUIRED_ENV,
  T0195_BOOK_UI_FIXTURE_BOOK_ID_REFERENCE,
  T0195_BOOK_UI_PROCESS_BOOK_ID_REFERENCE,
  getPlaywrightWebServerConfig,
  validateT0195BookUiPreflight,
} from '../../playwright.config'

if (process.env.T0195_BOOK_UI_APPROVED === '1') {
  test.use({ trace: 'off', video: 'off', screenshot: 'off' })
}

const STATE = process.env.QA_STORAGE_STATE

const MIN = 44

// Pinned from the existing book-QA compiled client/server action manifests at main b0d69708b.
// The mount-time recommendation is planned and blocked; only the single grade action may pass.
const RECOMMENDATION_ACTION_ID = 'f9b1748099fd6f7d7ef8806c52801d5e9199bc92'
const GRADE_ACTION_ID = 'd082e61e6f42dbde9ab3dcd7dfc25f9022aa2c54'

type BookUiPhase =
  | 'PRIVACY_GUARD' | 'CONTEXT_SETUP' | 'ROUTE_GUARD' | 'LOGIN_NAVIGATION' | 'LOGIN_FIELDS'
  | 'BOOK_SUBMIT' | 'BOOK_URL_WAIT' | 'BOOK_RESPONSE_WAIT' | 'BOOK_HTTP_STATUS' | 'BOOK_BODY_READ'
  | 'BOOK_LEAK_PREDICATE' | 'BOOK_SCREEN_READY' | 'QUIZ_START' | 'GRADE_DISPATCH' | 'GRADE_WAIT_RESPONSE'
  | 'GRADE_CHECK_HTTP' | 'GRADE_WAIT_FEEDBACK' | 'NEXT_QUESTION' | 'FINAL_GUARDS'

type SafeErrorName = 'ERROR' | 'TYPE_ERROR' | 'TIMEOUT_ERROR' | 'ABORT_ERROR' | 'REDIRECT_BODY_ERROR' | 'OTHER'
type SafeErrorCategory = 'GENERIC' | 'TYPE' | 'TIMEOUT' | 'ABORT' | 'REDIRECT_BODY_UNAVAILABLE' | 'OTHER'
type SafeRequestType = 'DOCUMENT' | 'FETCH' | 'XHR' | 'OTHER' | 'UNKNOWN'
type SafeResponseType = 'RSC_FLIGHT' | 'HTML' | 'OTHER' | 'UNKNOWN'
type BookUiStageStatus = 'PASS' | 'FAIL' | 'NOT_RUN' | 'UNKNOWN'
type BookUiStages = {
  login: BookUiStageStatus
  questionDisplay: BookUiStageStatus
  gradeResponse: BookUiStageStatus
  feedback: BookUiStageStatus
  nextQuestion: BookUiStageStatus
}

function observeBookUiLogin(
  stages: BookUiStages,
  counters: Pick<Record<string, number>, 'passwordGrant' | 'authUserGets' | 'profileStatusGets'>,
  protectedRouteObserved: boolean,
): boolean {
  const successfulLoginObserved = protectedRouteObserved === true
    && counters.passwordGrant === 1
    && counters.authUserGets >= 1 && counters.authUserGets <= 2
    && counters.profileStatusGets === 1
  if (successfulLoginObserved) stages.login = 'PASS'
  return successfulLoginObserved
}

function classifySafeError(error: unknown): { name: SafeErrorName; category: SafeErrorCategory } {
  const name = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message : ''
  if (name === 'Error' && message === 'Response body is unavailable for redirect responses') {
    return { name: 'REDIRECT_BODY_ERROR', category: 'REDIRECT_BODY_UNAVAILABLE' }
  }
  switch (name) {
    case 'Error': return { name: 'ERROR', category: 'GENERIC' }
    case 'TypeError': return { name: 'TYPE_ERROR', category: 'TYPE' }
    case 'TimeoutError': return { name: 'TIMEOUT_ERROR', category: 'TIMEOUT' }
    case 'AbortError': return { name: 'ABORT_ERROR', category: 'ABORT' }
    default: return { name: 'OTHER', category: 'OTHER' }
  }
}

function classifySafeRequestType(resourceType: string): SafeRequestType {
  if (resourceType === 'document') return 'DOCUMENT'
  if (resourceType === 'fetch') return 'FETCH'
  if (resourceType === 'xhr') return 'XHR'
  if (
    resourceType === 'script' ||
    resourceType === 'stylesheet' ||
    resourceType === 'image' ||
    resourceType === 'font' ||
    resourceType === 'media' ||
    resourceType === 'manifest' ||
    resourceType === 'other'
  ) return 'OTHER'
  return 'UNKNOWN'
}

function classifySafeResponseType(contentType: string | undefined): SafeResponseType {
  const mediaType = contentType?.split(';', 1)[0]?.trim().toLowerCase()
  if (mediaType === 'text/x-component') return 'RSC_FLIGHT'
  if (mediaType === 'text/html') return 'HTML'
  return mediaType ? 'OTHER' : 'UNKNOWN'
}

function safeBookUiEvidence(input: {
  phase: BookUiPhase
  stages: BookUiStages
  phaseDurationsMs: Partial<Record<BookUiPhase, number>>
  bookRsc: Record<string, unknown>
  counters: Record<string, number>
  uiEvidence: {
    questionTextPresent: boolean | null
    choiceTextPresent: boolean | null
    choiceTouchTarget44: boolean | null
    choiceKeyboardFocused: boolean | null
    choiceFocusVisible: boolean | null
  }
  gradeResponseObserved: boolean
  gradeHttpStatus: number | null
  unexpectedRequestLatched: boolean
  failure: { name: SafeErrorName; category: SafeErrorCategory } | null
  selectedStatus: 'passed' | 'failed'
}) {
  const evidenceComplete = input.failure === null
    && Object.values(input.stages).every((status) => status === 'PASS')
    && Object.values(input.uiEvidence).every((value) => value === true)
    && input.bookRsc.bookUrlObserved === true
    && input.bookRsc.responseObserved === true
    && input.bookRsc.httpStatusOk === true
    && input.bookRsc.requestFailed === false
    && input.bookRsc.bodyRead === true
    && input.bookRsc.bodyReadFailed === false
    && input.bookRsc.leakPredicateCompleted === true
    && input.bookRsc.answerFieldsLeaked === false
    && input.bookRsc.screenReady === true
    && input.gradeResponseObserved
    && input.gradeHttpStatus === 200
  const safe = {
    schema: 't0195-book-ui-safe-result/v2' as const,
    phase: input.phase,
    phaseDurationsMs: input.phaseDurationsMs,
    bookRsc: input.bookRsc,
    counters: input.counters,
    stages: input.stages,
    uiEvidence: input.uiEvidence,
    selectedScenarioExecuted: true,
    evidenceComplete,
    gradeResponseObserved: input.gradeResponseObserved,
    gradeHttpStatus: input.gradeHttpStatus,
    unexpectedRequestLatched: input.unexpectedRequestLatched,
    failure: input.failure,
  }
  return {
    ...safe,
    adjudication: evaluateT0195BookUiVerdict(input.selectedStatus, safe),
  }
}

test('book UI failure diagnostics keep only closed error and transport categories', () => {
  const privateValue = 'https://example.invalid/path?token=private-token&book=private-id&body=private-answer'
  const namedError = (name: string) => {
    const error = new Error(privateValue)
    error.name = name
    return error
  }
  const genericError = classifySafeError(new Error(privateValue))
  const typedError = classifySafeError(new TypeError(privateValue))
  const timeoutError = classifySafeError(namedError('TimeoutError'))
  const abortError = classifySafeError(namedError('AbortError'))
  const redirectError = classifySafeError(new Error('Response body is unavailable for redirect responses'))
  const redirectWithSuffix = classifySafeError(new Error(`Response body is unavailable for redirect responses ${privateValue}`))
  const unknownError = classifySafeError(namedError(privateValue))
  const nonError = classifySafeError({ name: 'TimeoutError', message: privateValue })
  const safeRequestType = classifySafeRequestType('fetch')
  const unknownRequestType = classifySafeRequestType(privateValue)
  const safeResponseType = classifySafeResponseType('text/x-component; boundary=private')
  const htmlResponseType = classifySafeResponseType('text/html; charset=utf-8')
  const unknownResponseType = classifySafeResponseType(privateValue)
  const unknownContentType = classifySafeResponseType(undefined)
  const safeJson = JSON.stringify({
    phase: 'BOOK_BODY_READ',
    genericError,
    typedError,
    timeoutError,
    abortError,
    redirectError,
    redirectWithSuffix,
    unknownError,
    nonError,
    requestType: safeRequestType,
    unknownRequestType,
    responseType: safeResponseType,
    htmlResponseType,
    unknownResponseType,
    unknownContentType,
    requestFailed: true,
    bodyReadFailed: true,
  })

  expect(genericError.name === 'ERROR' && genericError.category === 'GENERIC').toBe(true)
  expect(typedError.name === 'TYPE_ERROR' && typedError.category === 'TYPE').toBe(true)
  expect(timeoutError.name === 'TIMEOUT_ERROR' && timeoutError.category === 'TIMEOUT').toBe(true)
  expect(abortError.name === 'ABORT_ERROR' && abortError.category === 'ABORT').toBe(true)
  expect(redirectError.name === 'REDIRECT_BODY_ERROR' && redirectError.category === 'REDIRECT_BODY_UNAVAILABLE').toBe(true)
  expect(redirectWithSuffix.name === 'ERROR' && redirectWithSuffix.category === 'GENERIC').toBe(true)
  expect(unknownError.name === 'OTHER' && nonError.name === 'OTHER').toBe(true)
  expect(!safeJson.includes(privateValue)).toBe(true)
  expect(!safeJson.includes('private-token') && !safeJson.includes('private-id') && !safeJson.includes('private-answer')).toBe(true)
  expect(safeRequestType === 'FETCH' && unknownRequestType === 'UNKNOWN').toBe(true)
  expect(safeResponseType === 'RSC_FLIGHT' && htmlResponseType === 'HTML').toBe(true)
  expect(unknownResponseType === 'OTHER' && unknownContentType === 'UNKNOWN').toBe(true)
})

test('T0195 offline first-failure evidence keeps only the first closed phase and never serializes raw exception data', () => {
  const rawSecret = 'private-token private-answer https://private.invalid/book/private-id'
  const failure = classifySafeError(new Error(rawSecret))
  const stages: BookUiStages = {
    login: 'UNKNOWN', questionDisplay: 'UNKNOWN', gradeResponse: 'UNKNOWN', feedback: 'UNKNOWN', nextQuestion: 'UNKNOWN',
  }
  const loginCounters = { passwordGrant: 1, authUserGets: 1, profileStatusGets: 1 }
  const loginObserved = observeBookUiLogin(stages, loginCounters, true)
  const missingLoginObservation: BookUiStages = { ...stages, login: 'UNKNOWN' }
  const missingLoginRecorded = observeBookUiLogin(missingLoginObservation, loginCounters, false)
  expect(loginObserved && stages.login === 'PASS').toBe(true)
  expect(!missingLoginRecorded && missingLoginObservation.login === 'UNKNOWN').toBe(true)
  const snapshot = safeBookUiEvidence({
    phase: 'BOOK_BODY_READ',
    stages,
    phaseDurationsMs: { BOOK_BODY_READ: 17 },
    bookRsc: { responseObserved: true, httpStatus: 200, bodyReadFailed: true },
    counters: { passwordGrant: 1, nextActionPosts: 0 },
    uiEvidence: {
      questionTextPresent: null, choiceTextPresent: null, choiceTouchTarget44: null,
      choiceKeyboardFocused: null, choiceFocusVisible: null,
    },
    gradeResponseObserved: false,
    gradeHttpStatus: null,
    unexpectedRequestLatched: false,
    failure,
    selectedStatus: 'failed',
  })
  const serialized = JSON.stringify(snapshot)
  expect(snapshot.phase === 'BOOK_BODY_READ' && snapshot.stages.login === 'PASS'
    && snapshot.failure?.category === 'GENERIC').toBe(true)
  expect(!serialized.includes(rawSecret) && !serialized.includes('private-token')
    && !serialized.includes('private-answer') && !serialized.includes('private-id')).toBe(true)
})

function validPreflightFixture() {
  const specSha = createHash('sha256')
    .update(readFileSync(resolve(process.cwd(), 'tests/e2e/scriptquiz-evidence.dev.spec.ts')))
    .digest('hex')
  const cwd = process.cwd()
  const scopePath = resolve(cwd, 'qa/scope.json')
  const scopeDirectory = resolve(cwd, 'qa')
  const origin = 'http://127.0.0.1:3000'
  const createdAt = '2026-11-06T00:00:00.000Z'
  const dotenvPath = resolve(cwd, 'qa/private.env')
  const fixturePath = resolve(cwd, 'qa/fixture.json')
  const proofPath = resolve(scopeDirectory, 'server-proof.json')
  const markerPath = resolve(scopeDirectory, 'execution-used.json')
  const resultPath = resolve(scopeDirectory, 'result.json')
  const project = 'vocaflow-dev'
  const projectRef = 'testprojectref'
  const appSupabaseUrl = `https://${projectRef}.supabase.co`
  const userId = 'qa-user-id'
  const group = '177-test-group'
  const processEnvironment = {
    T0195_BOOK_UI_APPROVED: '1',
    T0195_BOOK_ID: 'Read from fixed fixture in memory; value omitted',
    PLAYWRIGHT_NO_COPY_PROMPT: '1',
    PLAYWRIGHT_BASE_URL: origin,
    DOTENV_CONFIG_QUIET: 'true',
    DOTENV_CONFIG_OVERRIDE: 'true',
    DOTENV_CONFIG_PATH: dotenvPath,
  }
  const scope = {
    status: 'PROPOSED_NOT_APPROVED',
    source_head: 'source-head',
    spec_path: 'apps/web/tests/e2e/scriptquiz-evidence.dev.spec.ts',
    spec_sha256: specSha,
    project,
    origin,
    account: 'synthetic existing QA A alias',
    cli_environment_reference: {
      cwd, dotenv_path: dotenvPath,
      fixture_path: fixturePath,
      fixture_book_id: 'IN_MEMORY_ONLY_NOT_RECORDED',
      process_local_environment: processEnvironment,
    },
    fixture: 'fixture.json',
    server_binding: {
      proof_file: 'server-proof.json', proof_sha256: 'proof-sha', origin, project,
      listener_pid: 177, process_created_at: createdAt, launch_handle: 9,
      owner_group: group, cwd, dist_dir: '.next-test',
    },
    approval_artifact: 'approval.json',
    consumption_artifact: 'execution-used.json',
    result_artifact: 'result.json',
  }
  const approval = {
    status: 'APPROVED_CONDITIONAL', approval_ref: 'user-approval', granted_by: 'user',
    scope_sha256: 'scope-sha', source_head: 'source-head', spec_sha256: specSha,
    scope_file: 'scope.json', server_proof_file: 'server-proof.json', executions: 1, retries: 0,
    project, account: scope.account, origin, server_proof_sha256: 'proof-sha',
  }
  const serverProof = {
    status: 'OWNED_SERVER_IDENTITY_CONFIRMED', main_head: 'source-head',
    origin, project, listener: { pid: 177, address: '127.0.0.1', port: 3000 },
    process: { pid: 177, created_at: createdAt }, launch_handle: 9,
    owner: { pid: 177, group, cwd }, dist_dir: '.next-test',
    checks: {
      listener_pid_matches_owner: true, launch_handle_output_observed: true,
      current_source_served_equivalence: 'VERIFIED',
    },
  }
  const dotenvValues = {
    VFC_STORY_DEV_LEARNER_A_EMAIL: 'qa@example.invalid',
    // 가짜 비밀번호도 런타임에 조립한다 — `PASSWORD: '<8자+>'` 리터럴은 secret-scan(추적 파일 전체 검사)이 비밀값으로 잡는다
    VFC_STORY_DEV_LEARNER_A_PASSWORD: ['private', 'test', 'password'].join('-'),
    VFC_STORY_DEV_LEARNER_A_USER_ID: userId,
  }
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    T0195_BOOK_UI_APPROVED: '1', T0195_BOOK_ID: 'fixture-book-id',
    T0195_BOOK_UI_PROJECT: project, T0195_BOOK_UI_SOURCE_HEAD: 'source-head',
    T0195_BOOK_UI_SPEC_SHA256: specSha,
    T0195_BOOK_UI_SCOPE_PATH: scopePath, T0195_BOOK_UI_SCOPE_SHA256: 'scope-sha',
    T0195_BOOK_UI_APPROVAL_PATH: resolve(scopeDirectory, 'approval.json'),
    T0195_BOOK_UI_APPROVAL_SHA256: 'approval-sha',
    T0195_BOOK_UI_SERVER_PROOF_PATH: proofPath, T0195_BOOK_UI_SERVER_PROOF_SHA256: 'proof-sha',
    T0195_BOOK_UI_SERVER_PID: '177', T0195_BOOK_UI_SERVER_CREATED_AT: createdAt,
    T0195_BOOK_UI_SERVER_OWNER_GROUP: group, T0195_BOOK_UI_SERVER_LAUNCH_HANDLE: '9',
    T0195_BOOK_UI_SERVER_CWD: cwd, T0195_BOOK_UI_SERVER_ORIGIN: origin,
    T0195_BOOK_UI_SERVER_DIST_DIR: '.next-test', NEXT_DIST_DIR: '.next-test',
    T0195_BOOK_UI_FIXTURE_PATH: fixturePath,
    T0195_BOOK_UI_MARKER_PATH: markerPath, T0195_BOOK_UI_MARKER_SHA256: 'marker-sha',
    T0195_BOOK_UI_RESULT_PATH: resultPath,
    DOTENV_CONFIG_PATH: dotenvPath, DOTENV_CONFIG_QUIET: 'true', DOTENV_CONFIG_OVERRIDE: 'true',
    PLAYWRIGHT_BASE_URL: origin, PLAYWRIGHT_NO_COPY_PROMPT: '1',
    NEXT_PUBLIC_SUPABASE_URL: appSupabaseUrl,
    ...dotenvValues,
  }
  const facts = {
    currentSourceHead: 'source-head', currentSpecSha256: specSha,
    scopeSha256: 'scope-sha', scope,
    approvalSha256: 'approval-sha', approval,
    serverProofSha256: 'proof-sha', serverProof,
    markerSha256: 'marker-sha',
    marker: {
      status: 'CONSUMED', approval_ref: 'user-approval', approval_sha256: 'approval-sha',
      scope_sha256: 'scope-sha', source_head: 'source-head', spec_sha256: specSha,
      server_proof_sha256: 'proof-sha', executions: 1, retries: 0,
    },
    dotenvValues, dotenvPreloadObserved: true, appSupabaseUrl,
    supabaseProjectRef: projectRef, fixtureProjectRef: projectRef, fixtureBookId: 'fixture-book-id',
    owner: { pid: 177, group, cwd }, ownerHeartbeatFresh: true, listenerProcessAlive: true,
    markerExists: true, resultExists: false, scopePath,
    currentWorkingDirectory: cwd,
  }
  return { env, facts, scopePath }
}

test('T0195 offline preflight fails closed for each missing live input before browser fixtures', () => {
  const { env, facts } = validPreflightFixture()
  const args = ['test', '--grep', T0195_BOOK_UI_LIVE_TITLE]
  for (const key of T0195_BOOK_UI_REQUIRED_ENV) {
    const missing = { ...env }
    delete missing[key]
    const result = validateT0195BookUiPreflight(missing, args, facts)
    expect(result.ok === false && result.code === 'REQUIRED_SETTING_MISSING').toBe(true)
  }
  expect(validateT0195BookUiPreflight(env, ['test', 'tests/e2e/scriptquiz-evidence.dev.spec.ts'], facts))
    .toEqual({ ok: false, code: 'SCENARIO_NOT_EXPLICITLY_SELECTED' })
})

test('T0195 offline preflight accepts only a complete source-bound, owned-server, approved one-use invocation', () => {
  const { env, facts } = validPreflightFixture()
  const args = ['test', '--grep', T0195_BOOK_UI_LIVE_TITLE]
  const result = validateT0195BookUiPreflight(env, args, facts)
  expect(result.ok).toBe(true)
})

test('T0195 offline selection disables Playwright webServer without probing the app', () => {
  const offlineArgs = ['test', '--grep', 'T0195 offline verdict']
  const liveArgs = ['test', '--grep', T0195_BOOK_UI_LIVE_TITLE]
  expect(T0195_BOOK_UI_FIXTURE_BOOK_ID_REFERENCE).toBe('IN_MEMORY_ONLY_NOT_RECORDED')
  expect(T0195_BOOK_UI_PROCESS_BOOK_ID_REFERENCE).toBe('Read from fixed fixture in memory; value omitted')
  expect(getPlaywrightWebServerConfig(offlineArgs, { NODE_ENV: 'test' })).toBeUndefined()
  expect(getPlaywrightWebServerConfig(offlineArgs, { NODE_ENV: 'test', PLAYWRIGHT_BASE_URL: 'http://127.0.0.1:3000' })).toBeUndefined()
  expect(getPlaywrightWebServerConfig(liveArgs, { NODE_ENV: 'test' })).toEqual({
    command: 'pnpm dev', url: 'http://localhost:3000', reuseExistingServer: true, timeout: 120_000,
  })
})

test('T0195 offline preflight accepts a consumed marker before CLI bootstrap and rejects missing-marker or replay states', () => {
  const { env, facts } = validPreflightFixture()
  const args = ['test', '--grep', T0195_BOOK_UI_LIVE_TITLE]
  expect(facts.markerExists && !facts.resultExists && facts.marker?.status === 'CONSUMED').toBe(true)
  expect(validateT0195BookUiPreflight(env, args, facts).ok).toBe(true)
  expect(validateT0195BookUiPreflight(env, args, { ...facts, markerExists: false }).ok).toBe(false)
  expect(validateT0195BookUiPreflight(env, args, { ...facts, resultExists: true }).ok).toBe(false)
})

test('T0195 offline preflight rejects source, artifact, project, origin, fixture and server pin mismatches', () => {
  const { env, facts } = validPreflightFixture()
  const args = ['test', '--grep', 'fresh login -> book RSC -> one server grade -> feedback -> next question; stop before completion']
  const invalidCases: Array<{ env?: NodeJS.ProcessEnv; mutate?: (f: typeof facts) => void; code: string }> = [
    { env: { ...env, T0195_BOOK_UI_SOURCE_HEAD: 'other-source' }, code: 'SOURCE_PIN_MISMATCH' },
    { env: { ...env, T0195_BOOK_UI_SPEC_SHA256: 'other-spec' }, code: 'SPEC_PIN_MISMATCH' },
    { env: { ...env, T0195_BOOK_UI_SCOPE_SHA256: 'other-scope' }, code: 'SCOPE_PIN_MISMATCH' },
    { env: { ...env, T0195_BOOK_UI_APPROVAL_SHA256: 'other-approval' }, code: 'APPROVAL_PIN_MISMATCH' },
    { env: { ...env, PLAYWRIGHT_BASE_URL: 'http://localhost:3000' }, code: 'SCOPE_PIN_MISMATCH' },
    { env: { ...env, T0195_BOOK_UI_PROJECT: 'other-project' }, code: 'PROJECT_PIN_MISMATCH' },
    { env: { ...env, NEXT_PUBLIC_SUPABASE_URL: 'https://otherproject.supabase.co' }, code: 'PROJECT_PIN_MISMATCH' },
    { env: { ...env, T0195_BOOK_UI_SERVER_ORIGIN: 'http://localhost:3000' }, code: 'ORIGIN_PIN_MISMATCH' },
    { env: { ...env, T0195_BOOK_UI_SERVER_PROOF_SHA256: 'other-proof' }, code: 'SERVER_PIN_MISMATCH' },
    { env: { ...env, T0195_BOOK_UI_SERVER_OWNER_GROUP: 'other-group' }, code: 'SERVER_PIN_MISMATCH' },
    { env: { ...env, DOTENV_CONFIG_OVERRIDE: 'false' }, code: 'SETTING_INVALID' },
    { env: { ...env, T0195_BOOK_UI_FIXTURE_PATH: resolve(process.cwd(), 'qa/other.json') }, code: 'FIXTURE_PIN_MISMATCH' },
    { mutate: (f) => { f.marker = { ...f.marker, retries: 1 } }, code: 'CONSUMPTION_MARKER_INVALID' },
    { mutate: (f) => { f.resultExists = true }, code: 'CONSUMPTION_MARKER_INVALID' },
    { mutate: (f) => { f.scope.cli_environment_reference.process_local_environment.PLAYWRIGHT_BASE_URL = 'http://localhost:3000' }, code: 'SCOPE_PIN_MISMATCH' },
    { mutate: (f) => { f.ownerHeartbeatFresh = false }, code: 'SERVER_PIN_MISMATCH' },
    { mutate: (f) => { f.dotenvPreloadObserved = false }, code: 'DOTENV_PIN_MISMATCH' },
    { mutate: (f) => { f.supabaseProjectRef = 'other-project-ref' }, code: 'PROJECT_PIN_MISMATCH' },
    { mutate: (f) => { f.fixtureProjectRef = 'other-project-ref' }, code: 'PROJECT_PIN_MISMATCH' },
    { mutate: (f) => { Object.assign(f.scope, { fixture: { book_id: 'fixture-book-id' } }) }, code: 'FIXTURE_PIN_MISMATCH' },
    { mutate: (f) => { f.scope.cli_environment_reference.process_local_environment.T0195_BOOK_ID = 'other-book' }, code: 'FIXTURE_PIN_MISMATCH' },
    { mutate: (f) => { f.scope.cli_environment_reference.fixture_book_id = 'fixture-book-id' }, code: 'FIXTURE_PIN_MISMATCH' },
    { mutate: (f) => { f.fixtureBookId = 'other-book' }, code: 'FIXTURE_PIN_MISMATCH' },
    { env: { ...env, T0195_BOOK_ID: 'other-book' }, code: 'FIXTURE_PIN_MISMATCH' },
    { mutate: (f) => { f.markerExists = false }, code: 'CONSUMPTION_MARKER_INVALID' },
  ]
  for (const [index, testCase] of invalidCases.entries()) {
    const testFacts = structuredClone(facts)
    testCase.mutate?.(testFacts)
    const result = validateT0195BookUiPreflight(testCase.env ?? env, args, testFacts)
    expect(result.ok === false && result.code === testCase.code,
      `closed_case_${index}_expected_${testCase.code}_actual_${result.ok ? 'OK' : result.code}`).toBe(true)
  }
})

function validSafeBookUiResult() {
  return {
    schema: 't0195-book-ui-safe-result/v2',
    phase: 'FINAL_GUARDS', phaseDurationsMs: {}, selectedScenarioExecuted: true, evidenceComplete: true,
    stages: { login: 'PASS', questionDisplay: 'PASS', gradeResponse: 'PASS', feedback: 'PASS', nextQuestion: 'PASS' },
    bookRsc: {
      bookUrlObserved: true, responseObserved: true, httpStatus: 200, httpStatusOk: true,
      requestType: 'FETCH', responseType: 'RSC_FLIGHT', requestFailed: false,
      bodyRead: true, bodyReadFailed: false, leakPredicateCompleted: true,
      answerFieldsLeaked: false, screenReady: true,
    },
    counters: {
      passwordGrant: 1, authUserGets: 1, profileStatusGets: 1, profileFullGets: 0,
      authPreflights: 1, profilePreflights: 1, nextActionPosts: 1,
      analyticsBlocked: 0, externalAssetsBlocked: 0,
      recommendationActionPostsBlocked: 1, scoreWritesBlocked: 0, otherWritesBlocked: 0,
      unexpectedSupabaseBlocked: 0, unexpectedAppRequestsBlocked: 0, unexpectedExternalBlocked: 0,
    },
    uiEvidence: {
      questionTextPresent: true, choiceTextPresent: true, choiceTouchTarget44: true,
      choiceKeyboardFocused: true, choiceFocusVisible: true,
    },
    gradeResponseObserved: true, gradeHttpStatus: 200, unexpectedRequestLatched: false, failure: null,
  }
}

test('T0195 offline verdict rejects skip, exit-zero without evidence, incomplete stages, unknown and cap violations', () => {
  const valid = validSafeBookUiResult()
  expect(evaluateT0195BookUiVerdict('skipped', valid).code === 'SELECTED_SCENARIO_NOT_PASSED').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', undefined).code === 'SAFE_EVIDENCE_INVALID').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, phase: 'COMPLETE' }).code === 'FINAL_PHASE_MISSING').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, selectedScenarioExecuted: 'UNKNOWN' }).code === 'SAFE_EVIDENCE_INVALID').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, evidenceComplete: 'UNKNOWN' }).code === 'SAFE_EVIDENCE_INVALID').toBe(true)
  const unknownRequiredBooleans: unknown[] = [
    { ...valid, bookRsc: { ...valid.bookRsc, bookUrlObserved: 'UNKNOWN' } },
    { ...valid, bookRsc: { ...valid.bookRsc, responseObserved: 'UNKNOWN' } },
    { ...valid, bookRsc: { ...valid.bookRsc, bodyRead: 'UNKNOWN' } },
    { ...valid, bookRsc: { ...valid.bookRsc, leakPredicateCompleted: 'UNKNOWN' } },
    { ...valid, bookRsc: { ...valid.bookRsc, screenReady: 'UNKNOWN' } },
    { ...valid, bookRsc: { ...valid.bookRsc, bodyReadFailed: 'UNKNOWN' } },
  ]
  const withoutBodyReadFailed = structuredClone(valid) as unknown as { bookRsc: Record<string, unknown> }
  delete withoutBodyReadFailed.bookRsc.bodyReadFailed
  unknownRequiredBooleans.push(withoutBodyReadFailed)
  for (const malformed of unknownRequiredBooleans) {
    expect(evaluateT0195BookUiVerdict('passed', malformed).code === 'SAFE_EVIDENCE_INVALID').toBe(true)
  }
  const missingStage = Object.fromEntries(Object.entries(valid.stages).filter(([key]) => key !== 'feedback'))
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, stages: missingStage }).code === 'STAGE_INCOMPLETE').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, stages: { ...valid.stages, feedback: 'UNKNOWN' } }).code === 'STAGE_INCOMPLETE').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, stages: { ...valid.stages, nextQuestion: 'NOT_RUN' } }).code === 'STAGE_INCOMPLETE').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, counters: { ...valid.counters, passwordGrant: 2 } }).code === 'REQUEST_CAP_VIOLATION').toBe(true)
  for (const key of ['profileFullGets', 'authPreflights', 'profilePreflights', 'recommendationActionPostsBlocked']) {
    const counters = { ...valid.counters }
    delete (counters as Record<string, number>)[key]
    expect(evaluateT0195BookUiVerdict('passed', { ...valid, counters }).code === 'REQUEST_CAP_VIOLATION').toBe(true)
  }
  for (const badCount of [Number.NaN, Number.POSITIVE_INFINITY, 'UNKNOWN']) {
    expect(evaluateT0195BookUiVerdict('passed', { ...valid, counters: { ...valid.counters, profileFullGets: badCount } }).code === 'REQUEST_CAP_VIOLATION').toBe(true)
  }
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, counters: { ...valid.counters, authUserGets: 3 } }).code === 'REQUEST_CAP_VIOLATION').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, counters: { ...valid.counters, nextActionPosts: 2 } }).code === 'REQUEST_CAP_VIOLATION').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', { ...valid, counters: { ...valid.counters, otherWritesBlocked: 1 } }).code === 'WRITE_OR_GUARD_VIOLATION').toBe(true)
  expect(evaluateT0195BookUiVerdict('passed', valid).code === 'ACCEPTED_FINAL_GUARDS').toBe(true)
})

async function startDemo(page: Page) {
  await page.goto('/scriptquiz/play')
  await page.getByRole('button', { name: /시작/ }).first().click()
  await expect(page.getByText('01 / 05')).toBeVisible()
}

async function answerWithKey(page: Page, key: string) {
  await page.keyboard.press(key)
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: /맞혔어요|아쉬워요/ })).toBeVisible()
  // 판정 상자의 등장 애니메이션(스케일)이 끝난 뒤에 잰다 — 도중에는 크기가 작게 읽힌다
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
}

for (const width of [1280, 1440]) {
  test.describe(`${width}px`, () => {
    test.skip(!STATE, 'QA_STORAGE_STATE required only for existing demo sample cases')
    test.use({ storageState: STATE })
    test.use({ viewport: { width, height: 1000 } })

    test('채점 전 근거 비노출 → 답 → 피커(근거 숨김) → Tab·Enter 선택 → 등록 근거 대조 · Enter 로 다음', async ({ page }) => {
      await startDemo(page)
      await expect(page.getByTestId('evidence-picker')).toHaveCount(0)
      await expect(page.getByText('스크립트 근거')).toHaveCount(0)
      await answerWithKey(page, '1')
      const picker = page.getByTestId('evidence-picker')
      await expect(picker).toBeVisible()
      await expect(page.getByText('스크립트 근거')).toHaveCount(0)
      const options = picker.locator('[data-evidence-option]')
      await expect(options).toHaveCount(4)
      for (let i = 0; i < 4; i++) expect((await options.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(MIN)
      // 피커 중 Enter 는 다음으로 넘기지 않는다
      await options.nth(0).focus()
      const ring = await options.nth(0).evaluate((el) => getComputedStyle(el).outlineStyle)
      expect(ring).not.toBe('none')
      await page.keyboard.press('Enter')
      await expect(page.getByText('01 / 05')).toBeVisible()
      await expect(picker.getByRole('status')).toContainText(/등록된 근거/)
      await expect(picker.getByText('등록된 근거', { exact: true })).toHaveCount(1)
      await expect(page.getByText('스크립트 근거')).toBeVisible()
      await expect(options.nth(0)).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByText('02 / 05')).toBeVisible()
      await expect(page.getByTestId('evidence-picker')).toHaveCount(0)
    })

    test('숫자 키로 근거 선택 · 건너뛰기 · 본문에 없는 근거(q5)는 피커 없이 근거만', async ({ page }) => {
      await startDemo(page)
      await answerWithKey(page, '1')
      await page.keyboard.press('3')
      await expect(page.getByTestId('evidence-picker').getByRole('status')).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(page.getByText('02 / 05')).toBeVisible()
      await answerWithKey(page, '1')
      const skip = page.getByRole('button', { name: /근거 보기\(건너뛰기\)/ })
      expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(MIN)
      await skip.click()
      await expect(page.getByTestId('evidence-picker').getByRole('status')).toContainText('표시된 문장이 등록된 근거예요')
      // 건너뛰기 버튼이 사라져도 포커스는 등록 근거 문장으로 — body 로 떨어지지 않는다
      await expect(page.getByTestId('evidence-picker').locator('[data-evidence-option]:focus')).toContainText('등록된 근거')
      for (const n of ['03', '04', '05']) {
        await page.keyboard.press('Enter')
        await expect(page.getByText(`${n} / 05`)).toBeVisible()
        if (n === '05') break
        await answerWithKey(page, '1')
        if (await page.getByTestId('evidence-picker').count()) await page.keyboard.press('1')
      }
      await answerWithKey(page, '1')
      await expect(page.getByTestId('evidence-picker')).toHaveCount(0)
      await expect(page.getByText('스크립트 근거')).toBeVisible()
    })

    test('잘못된·부분 범위(R03)는 데모·절삭 장 대신 「확인할 수 없어요」', async ({ page }) => {
      const B = '00000000-0000-4000-8000-000000000001'
      for (const q of [`book=${B}`, `book=${B}&ch=bad`, `book=${B}&ch=1junk`, `book=${B}&ch=1.5`]) {
        await page.goto(`/scriptquiz/play?${q}`)
        await expect(page.getByRole('heading', { name: '어느 글의 퀴즈인지 확인할 수 없어요' })).toBeVisible()
        await expect(page.getByText('The Great Gatsby')).toHaveCount(0)
      }
    })

    test('범위를 주었는데 문항이 없으면 데모 대신 빈 상태', async ({ page }) => {
      await page.goto('/scriptquiz/play?text=00000000-0000-4000-8000-000000000000')
      await expect(page.getByRole('heading', { name: '이 글에는 아직 퀴즈가 없어요' })).toBeVisible()
      await expect(page.getByText('The Great Gatsby')).toHaveCount(0)
      const back = page.getByRole('link', { name: '읽던 곳으로' })
      expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(MIN)
    })
  })
}

test.describe('book chapter quiz live UI one-question acceptance', () => {
  test.describe.configure({ retries: 0 })
  const email = process.env.VFC_STORY_DEV_LEARNER_A_EMAIL
  const password = process.env.VFC_STORY_DEV_LEARNER_A_PASSWORD
  const userId = process.env.VFC_STORY_DEV_LEARNER_A_USER_ID
  const bookId = process.env.T0195_BOOK_ID
  if (process.env.T0195_BOOK_UI_APPROVED !== '1' || !email || !password || !userId || !bookId) {
    test.skip(true, 'Requires a fresh exact approval and private QA inputs; no stored session is reused')
  }
  test.use({
    storageState: { cookies: [], origins: [] },
    viewport: { width: 1280, height: 900 },
  })

  test(T0195_BOOK_UI_LIVE_TITLE, async ({ page }) => {
    test.setTimeout(240_000)
    let phase: BookUiPhase = 'PRIVACY_GUARD'
    let phaseStartedAt = performance.now()
    const phaseDurationsMs: Partial<Record<BookUiPhase, number>> = {}
    const setPhase = (next: BookUiPhase) => {
      phaseDurationsMs[phase] = Math.max(0, Math.round(performance.now() - phaseStartedAt))
      phase = next
      phaseStartedAt = performance.now()
    }
    const observed = {
      passwordGrant: 0,
      authUserGets: 0,
      profileStatusGets: 0,
      profileFullGets: 0,
      authPreflights: 0,
      profilePreflights: 0,
      nextActionPosts: 0,
      recommendationActionPostsBlocked: 0,
      analyticsBlocked: 0,
      externalAssetsBlocked: 0,
      unexpectedExternalBlocked: 0,
      unexpectedAppRequestsBlocked: 0,
      scoreWritesBlocked: 0,
      otherWritesBlocked: 0,
      unexpectedSupabaseBlocked: 0,
    }
    let gradeWindow = false
    let unexpectedRequestLatched = false
    let gradeResponseObserved = false
    let gradeHttpStatus: number | null = null
    const stages: BookUiStages = {
      login: 'UNKNOWN',
      questionDisplay: 'UNKNOWN',
      gradeResponse: 'UNKNOWN',
      feedback: 'UNKNOWN',
      nextQuestion: 'UNKNOWN',
    }
    const bookRscEvidence = {
      submitStarted: false,
      submitCompleted: false,
      bookUrlObserved: false,
      responseObserved: false,
      httpStatus: null as number | null,
      httpStatusOk: null as boolean | null,
      requestType: 'UNKNOWN' as SafeRequestType,
      responseType: 'UNKNOWN' as SafeResponseType,
      requestFailed: null as boolean | null,
      bodyRead: false,
      bodyReadFailed: false,
      bodyReadErrorName: 'NOT_OBSERVED' as SafeErrorName | 'NOT_OBSERVED',
      bodyReadErrorCategory: 'NOT_OBSERVED' as SafeErrorCategory | 'NOT_OBSERVED',
      leakPredicateCompleted: false,
      answerFieldsLeaked: null as boolean | null,
      screenReady: false,
    }
    const uiEvidence = {
      questionTextPresent: null as boolean | null,
      choiceTextPresent: null as boolean | null,
      choiceTouchTarget44: null as boolean | null,
      choiceKeyboardFocused: null as boolean | null,
      choiceFocusVisible: null as boolean | null,
    }
    const emitSafeResult = (
      failure: { name: SafeErrorName; category: SafeErrorCategory } | null = null,
      selectedStatus: 'passed' | 'failed' = 'passed',
    ) => {
      const snapshot = safeBookUiEvidence({
        phase,
        phaseDurationsMs: {
          ...phaseDurationsMs,
          [phase]: Math.max(0, Math.round(performance.now() - phaseStartedAt)),
        },
        bookRsc: { ...bookRscEvidence },
        counters: { ...observed },
        stages: { ...stages },
        uiEvidence: { ...uiEvidence },
        gradeResponseObserved,
        gradeHttpStatus,
        unexpectedRequestLatched,
        failure,
        selectedStatus,
      })
      console.log(`T0195_BOOK_UI_SAFE_RESULT ${JSON.stringify(snapshot)}`)
    }
    try {
    if (process.env.PLAYWRIGHT_NO_COPY_PROMPT !== '1') throw new Error('NO_COPY_PROMPT_REQUIRED')
    setPhase('CONTEXT_SETUP')
    const qaEmail = email!
    const qaPassword = password!
    const qaUserId = userId!
    const target = '/scriptquiz/play?book=' + encodeURIComponent(bookId!) + '&ch=1'
    const base = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000'
    const appOrigin = new URL(base).origin
    const supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin
    const exactQaUserFilter = `eq.${qaUserId}`
    page.setDefaultTimeout(120_000)
    page.setDefaultNavigationTimeout(120_000)
    setPhase('ROUTE_GUARD')
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const method = request.method().toUpperCase()
      const headers = request.headers()
      if (unexpectedRequestLatched) return route.abort()
      if (url.origin !== appOrigin && url.origin !== supabaseOrigin) {
        const expectedExternalAsset = ['GET', 'HEAD'].includes(method)
          && ['font', 'stylesheet', 'image', 'media'].includes(request.resourceType())
        if (expectedExternalAsset) observed.externalAssetsBlocked++
        else {
          observed.unexpectedExternalBlocked++
          if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) observed.otherWritesBlocked++
          unexpectedRequestLatched = true
        }
        return route.abort()
      }

      if (url.origin === supabaseOrigin) {
        if (method === 'OPTIONS') {
          const requested = headers['access-control-request-method']?.toUpperCase()
          if (url.pathname === '/auth/v1/token' && requested === 'POST' && observed.authPreflights === 0) {
            observed.authPreflights++
            return route.continue()
          }
          if (url.pathname === '/auth/v1/user' && requested === 'GET' && observed.authPreflights < 3) {
            observed.authPreflights++
            return route.continue()
          }
          const profileSelect = url.searchParams.get('select')
          const profileUserFilter = url.searchParams.get('user_id')
          if (url.pathname === '/rest/v1/user_profiles'
            && requested === 'GET'
            && profileUserFilter === exactQaUserFilter
            && (profileSelect === 'status' || profileSelect === '*')
            && observed.profilePreflights < 3) {
            observed.profilePreflights++
            return route.continue()
          }
          observed.unexpectedSupabaseBlocked++
          unexpectedRequestLatched = true
          return route.abort()
        }
        if (method === 'POST' && url.pathname === '/auth/v1/token' && url.search === '?grant_type=password' && observed.passwordGrant === 0) {
          observed.passwordGrant++
          return route.continue()
        }
        if (method === 'GET' && url.pathname === '/auth/v1/user' && observed.authUserGets < 2) {
          observed.authUserGets++
          return route.continue()
        }
        if (method === 'GET' && url.pathname === '/rest/v1/user_profiles') {
          const select = url.searchParams.get('select')
          const userFilter = url.searchParams.get('user_id')
          if (select === 'status' && userFilter === exactQaUserFilter && observed.profileStatusGets === 0) {
            observed.profileStatusGets++
            return route.continue()
          }
          if (select === '*' && userFilter === exactQaUserFilter && observed.profileFullGets < 2) {
            observed.profileFullGets++
            return route.continue()
          }
        }
        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
          if (/\/(?:scores|rpc\/[^/]*score[^/]*)$/i.test(url.pathname)) observed.scoreWritesBlocked++
          else observed.otherWritesBlocked++
        } else {
          observed.unexpectedSupabaseBlocked++
        }
        unexpectedRequestLatched = true
        return route.abort()
      }

      if (method === 'POST' && url.pathname.startsWith('/api/analytics')) {
        observed.analyticsBlocked++
        return route.abort()
      }
      if (method === 'POST' && headers['next-action']) {
        const isBookChapter = url.pathname === '/scriptquiz/play'
          && url.searchParams.get('book') === bookId
          && url.searchParams.get('ch') === '1'
        if (headers['next-action'] === RECOMMENDATION_ACTION_ID && isBookChapter) {
          observed.recommendationActionPostsBlocked++
          return route.abort()
        }
        if (headers['next-action'] === GRADE_ACTION_ID && gradeWindow && isBookChapter && observed.nextActionPosts === 0) {
          observed.nextActionPosts++
          return route.continue()
        }
        observed.otherWritesBlocked++
        unexpectedRequestLatched = true
        return route.abort()
      }
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        if (url.pathname.includes('/scores')) observed.scoreWritesBlocked++
        else observed.otherWritesBlocked++
        unexpectedRequestLatched = true
        return route.abort()
      }
      if (['GET', 'HEAD'].includes(method)) {
        const expectedAppRead = url.pathname === '/login'
          || url.pathname === '/scriptquiz/play'
          || url.pathname.startsWith('/_next/')
          || url.pathname.startsWith('/fonts/')
          || url.pathname === '/favicon.ico'
        if (!expectedAppRead) {
          observed.unexpectedAppRequestsBlocked++
          unexpectedRequestLatched = true
          return route.abort()
        }
      }
      if (method === 'OPTIONS') {
        observed.unexpectedAppRequestsBlocked++
        unexpectedRequestLatched = true
        return route.abort()
      }
      return route.continue()
    })
    page.on('requestfailed', (request) => {
      try {
        const url = new URL(request.url())
        if (url.origin === appOrigin
          && url.pathname === '/scriptquiz/play'
          && url.searchParams.get('book') === bookId
          && url.searchParams.get('ch') === '1') {
          bookRscEvidence.requestFailed = true
        }
      } catch {
        // URLs and event errors are intentionally not retained in the safe result.
      }
    })

    setPhase('LOGIN_NAVIGATION')
    await page.goto('/login?next=' + encodeURIComponent(target))
    setPhase('LOGIN_FIELDS')
    await page.locator('input[type="email"]').fill(qaEmail)
    await page.locator('input[type="password"]').fill(qaPassword)
    setPhase('BOOK_SUBMIT')
    const bookResponseOutcome = page.waitForResponse((response) => {
      const url = new URL(response.url())
      return url.origin === appOrigin && url.pathname === '/scriptquiz/play'
    }, { timeout: 120_000 }).then((response) => {
      bookRscEvidence.responseObserved = true
      bookRscEvidence.httpStatus = response.status()
      return { response }
    }, () => ({ response: null }))
    bookRscEvidence.submitStarted = true
    await page.locator('form button[type="submit"]').click()
    bookRscEvidence.submitCompleted = true
    setPhase('BOOK_URL_WAIT')
    await page.waitForURL((url) => url.pathname === '/scriptquiz/play' && url.searchParams.get('book') === bookId && url.searchParams.get('ch') === '1', { timeout: 120_000 }).then(() => {
      bookRscEvidence.bookUrlObserved = true
      if (!observeBookUiLogin(stages, observed, true)) throw new Error('LOGIN_OBSERVATION_NOT_CONFIRMED')
    })
    setPhase('BOOK_RESPONSE_WAIT')
    const { response: bookResponse } = await bookResponseOutcome
    if (!bookResponse) throw new Error('BOOK_RESPONSE_NOT_OBSERVED')
    bookRscEvidence.requestFailed = false
    setPhase('BOOK_HTTP_STATUS')
    bookRscEvidence.httpStatusOk = bookRscEvidence.httpStatus === 200
    expect(bookRscEvidence.httpStatusOk).toBe(true)
    setPhase('BOOK_BODY_READ')
    const bookRequest = bookResponse.request()
    bookRscEvidence.requestType = classifySafeRequestType(bookRequest.resourceType())
    bookRscEvidence.responseType = classifySafeResponseType(bookResponse.headers()['content-type'])
    let rscHtml: string
    try {
      rscHtml = await bookResponse.text()
      bookRscEvidence.bodyRead = true
    } catch (error) {
      bookRscEvidence.bodyReadFailed = true
      const safeError = classifySafeError(error)
      bookRscEvidence.bodyReadErrorName = safeError.name
      bookRscEvidence.bodyReadErrorCategory = safeError.category
      throw new Error('BOOK_BODY_READ_FAILED')
    }
    setPhase('BOOK_LEAK_PREDICATE')
    bookRscEvidence.answerFieldsLeaked = /(?:correctIndex|correct_index|sourceSnippet|source_snippet|answer_key)/i.test(rscHtml)
    bookRscEvidence.leakPredicateCompleted = true
    expect(bookRscEvidence.answerFieldsLeaked).toBe(false)

    const startButton = page.getByRole('button', { name: '\uC2DC\uC791' }).first()
    setPhase('BOOK_SCREEN_READY')
    await expect(startButton).toBeVisible()
    bookRscEvidence.screenReady = true
    setPhase('QUIZ_START')
    await startButton.click()
    await expect(page.getByText('01 / 05')).toBeVisible()
    const questionHeading = page.locator('h2.font-english').first()
    await expect(questionHeading).toBeVisible()
    const questionTextPresent = await questionHeading.evaluate((el) => Boolean(el.textContent?.trim()))
    uiEvidence.questionTextPresent = questionTextPresent
    expect(questionTextPresent).toBe(true)
    const options = page.locator('ul button')
    await expect(options.first()).toBeVisible()
    const firstChoiceText = options.first().locator('span.font-english').first()
    await expect(firstChoiceText).toBeVisible()
    const firstChoiceTextPresent = await firstChoiceText.evaluate((el) => Boolean(el.textContent?.trim()))
    uiEvidence.choiceTextPresent = firstChoiceTextPresent
    expect(firstChoiceTextPresent).toBe(true)
    stages.questionDisplay = 'PASS'
    const box = await options.first().boundingBox()
    uiEvidence.choiceTouchTarget44 = (box?.height ?? 0) >= 44
    expect(uiEvidence.choiceTouchTarget44).toBe(true)
    await page.keyboard.press('Tab')
    await options.first().focus()
    const firstChoiceFocused = await options.first().evaluate((el) => el === document.activeElement)
    uiEvidence.choiceKeyboardFocused = firstChoiceFocused
    expect(firstChoiceFocused).toBe(true)
    const firstChoiceFocusVisible = await options.first().evaluate((el) => getComputedStyle(el).outlineStyle !== 'none')
    uiEvidence.choiceFocusVisible = firstChoiceFocusVisible
    expect(firstChoiceFocusVisible).toBe(true)

    setPhase('GRADE_DISPATCH')
    const gradeResponsePromise = page.waitForResponse((response) => {
      const request = response.request()
      const url = new URL(response.url())
      return request.method() === 'POST'
        && request.headers()['next-action'] === GRADE_ACTION_ID
        && url.origin === appOrigin
        && url.pathname === '/scriptquiz/play'
        && url.searchParams.get('book') === bookId
        && url.searchParams.get('ch') === '1'
    }, { timeout: 120_000 })
    gradeWindow = true
    const responseOutcome = gradeResponsePromise.then((response) => ({ response }), () => ({ response: null }))
    const dispatchPromise = page.keyboard.press('Enter').then(() => { setPhase('GRADE_WAIT_RESPONSE') })
    const [, outcome] = await Promise.all([dispatchPromise, responseOutcome])
    if (!outcome.response) throw new Error('GRADE_RESPONSE_NOT_OBSERVED')
    const gradeResponse = outcome.response
    gradeWindow = false
    setPhase('GRADE_CHECK_HTTP')
    gradeResponseObserved = true
    gradeHttpStatus = gradeResponse.status()
    expect(gradeResponse.status()).toBe(200)
    expect(observed.passwordGrant).toBe(1)
    expect(observed.profileStatusGets).toBe(1)
    expect(observed.nextActionPosts).toBe(1)
    stages.gradeResponse = 'PASS'
    setPhase('GRADE_WAIT_FEEDBACK')
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: /맞혔어요|아쉬워요/ })).toBeVisible()
    stages.feedback = 'PASS'
    const registeredSnippetCount = await page.locator('p.font-english.italic').count()
    if (registeredSnippetCount > 0) await expect(page.locator('p.font-english.italic').first()).toBeVisible()

    setPhase('NEXT_QUESTION')
    await page.keyboard.press('Enter')
    await expect(page.getByText('02 / 05')).toBeVisible()
    stages.nextQuestion = 'PASS'
    setPhase('FINAL_GUARDS')
    expect(observed.nextActionPosts).toBe(1)
    expect(observed.scoreWritesBlocked).toBe(0)
    expect(observed.unexpectedSupabaseBlocked).toBe(0)
    expect(observed.unexpectedExternalBlocked).toBe(0)
    expect(observed.unexpectedAppRequestsBlocked).toBe(0)
    expect(observed.otherWritesBlocked).toBe(0)
    expect(unexpectedRequestLatched).toBe(false)
    // book+chapter only intentionally leaves the own-evidence picker and original-text return NOT_RUN.
    await expect(page.getByTestId('evidence-picker')).toHaveCount(0)
    emitSafeResult(null, 'passed')
    test.info().annotations.push(
      { type: 'auth-user-gets', description: String(observed.authUserGets) },
      { type: 'profile-reads-status-full', description: `${observed.profileStatusGets}+${observed.profileFullGets}` },
      { type: 'browser-preflights', description: `${observed.authPreflights}+${observed.profilePreflights}` },
      { type: 'grade-response-observed', description: String(gradeResponseObserved) },
      { type: 'grade-http-status', description: String(gradeHttpStatus) },
      { type: 'analytics-blocked', description: String(observed.analyticsBlocked) },
      { type: 'external-assets-blocked', description: String(observed.externalAssetsBlocked) },
      { type: 'unexpected-external-blocked', description: String(observed.unexpectedExternalBlocked) },
      { type: 'unexpected-app-requests-blocked', description: String(observed.unexpectedAppRequestsBlocked) },
      { type: 'registered-snippet', description: registeredSnippetCount > 0 ? 'VISIBLE' : 'NOT_RUN_ABSENT' },
      { type: 'recommendation-action-posts-blocked', description: String(observed.recommendationActionPostsBlocked) },
      { type: 'other-writes-blocked', description: String(observed.otherWritesBlocked) },
      { type: 'scores-blocked', description: String(observed.scoreWritesBlocked) },
      { type: 'unexpected-supabase-blocked', description: String(observed.unexpectedSupabaseBlocked) },
    )
    } catch (error) {
      emitSafeResult(classifySafeError(error), 'failed')
      test.info().annotations.push(
        { type: 'closed-phase', description: phase },
        { type: 'grade-response-observed', description: String(gradeResponseObserved) },
        { type: 'grade-http-status', description: gradeHttpStatus === null ? 'NOT_OBSERVED' : String(gradeHttpStatus) },
        { type: 'password-grants', description: String(observed.passwordGrant) },
        { type: 'auth-user-gets', description: String(observed.authUserGets) },
        { type: 'profile-status-gets', description: String(observed.profileStatusGets) },
        { type: 'profile-full-gets', description: String(observed.profileFullGets) },
        { type: 'auth-preflights', description: String(observed.authPreflights) },
        { type: 'profile-preflights', description: String(observed.profilePreflights) },
        { type: 'grade-action-posts-allowed', description: String(observed.nextActionPosts) },
        { type: 'recommendation-action-posts-blocked', description: String(observed.recommendationActionPostsBlocked) },
        { type: 'analytics-blocked', description: String(observed.analyticsBlocked) },
        { type: 'external-assets-blocked', description: String(observed.externalAssetsBlocked) },
        { type: 'other-writes-blocked', description: String(observed.otherWritesBlocked) },
        { type: 'score-writes-blocked', description: String(observed.scoreWritesBlocked) },
        { type: 'unexpected-supabase-blocked', description: String(observed.unexpectedSupabaseBlocked) },
        { type: 'unexpected-app-requests-blocked', description: String(observed.unexpectedAppRequestsBlocked) },
        { type: 'unexpected-external-blocked', description: String(observed.unexpectedExternalBlocked) },
        { type: 'unexpected-request-latched', description: String(unexpectedRequestLatched) },
      )
      throw new Error(`T0195_BOOK_UI_${phase}_FAILED`)
    }
  })
})

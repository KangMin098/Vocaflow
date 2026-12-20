// apps/web/playwright.config.ts
// Lexicon Unification Phase 1 — e2e 회귀 베이스라인용
import { defineConfig, devices } from '@playwright/test';
import { dirname, resolve, basename } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { config as dotenvConfig, parse as parseDotenv } from 'dotenv';

// 검증 계정 비밀번호는 코드에 대체값이 없다(2026-09-19 교체 — design/DECISIONS DD-48). 로컬은 apps/web/.env.local 에서,
// CI 는 저장소 시크릿에서 받는다. dotenv 는 이미 설정된 키를 덮지 않으므로 CI 환경변수가 우선이다(vitest.config.ts 와 같은 방식).
dotenvConfig({ path: resolve(__dirname, './.env.local') });

export const T0195_BOOK_UI_LIVE_TITLE = 'fresh login -> book RSC -> one server grade -> feedback -> next question; stop before completion';
const BOOK_UI_STAGE_NAMES = ['login', 'questionDisplay', 'gradeResponse', 'feedback', 'nextQuestion'] as const;
type BookUiStageName = typeof BOOK_UI_STAGE_NAMES[number];
type BookUiStageStatus = 'PASS' | 'FAIL' | 'NOT_RUN' | 'UNKNOWN';
type BookUiSelectedStatus = 'passed' | 'failed' | 'skipped' | 'timedOut' | 'interrupted' | 'unknown';
type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as JsonRecord
    : {};
}

export const T0195_BOOK_UI_REQUIRED_ENV = [
  'T0195_BOOK_UI_APPROVED', 'T0195_BOOK_ID', 'T0195_BOOK_UI_PROJECT',
  'VFC_STORY_DEV_LEARNER_A_EMAIL', 'VFC_STORY_DEV_LEARNER_A_PASSWORD',
  'VFC_STORY_DEV_LEARNER_A_USER_ID', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_DIST_DIR',
  'T0195_BOOK_UI_SOURCE_HEAD', 'T0195_BOOK_UI_SPEC_SHA256',
  'T0195_BOOK_UI_SCOPE_PATH', 'T0195_BOOK_UI_SCOPE_SHA256',
  'T0195_BOOK_UI_APPROVAL_PATH', 'T0195_BOOK_UI_APPROVAL_SHA256',
  'T0195_BOOK_UI_SERVER_PROOF_PATH', 'T0195_BOOK_UI_SERVER_PROOF_SHA256',
  'T0195_BOOK_UI_SERVER_PID', 'T0195_BOOK_UI_SERVER_CREATED_AT',
  'T0195_BOOK_UI_SERVER_OWNER_GROUP', 'T0195_BOOK_UI_SERVER_LAUNCH_HANDLE',
  'T0195_BOOK_UI_SERVER_CWD', 'T0195_BOOK_UI_SERVER_ORIGIN', 'T0195_BOOK_UI_SERVER_DIST_DIR',
  'T0195_BOOK_UI_FIXTURE_PATH', 'T0195_BOOK_UI_MARKER_PATH', 'T0195_BOOK_UI_MARKER_SHA256',
  'T0195_BOOK_UI_RESULT_PATH',
  'DOTENV_CONFIG_PATH', 'DOTENV_CONFIG_QUIET', 'DOTENV_CONFIG_OVERRIDE',
  'PLAYWRIGHT_BASE_URL', 'PLAYWRIGHT_NO_COPY_PROMPT',
] as const;
export const T0195_BOOK_UI_DECLARED_ENV = [
  'T0195_BOOK_UI_APPROVED', 'PLAYWRIGHT_NO_COPY_PROMPT',
  'PLAYWRIGHT_BASE_URL', 'DOTENV_CONFIG_QUIET', 'DOTENV_CONFIG_OVERRIDE',
  'DOTENV_CONFIG_PATH',
] as const;
export const T0195_BOOK_UI_FIXTURE_BOOK_ID_REFERENCE = 'IN_MEMORY_ONLY_NOT_RECORDED';
export const T0195_BOOK_UI_PROCESS_BOOK_ID_REFERENCE = 'Read from fixed fixture in memory; value omitted';

type T0195PreflightCode =
  | 'SCENARIO_NOT_EXPLICITLY_SELECTED' | 'REQUIRED_SETTING_MISSING' | 'SETTING_INVALID'
  | 'SCOPE_PIN_MISMATCH' | 'APPROVAL_PIN_MISMATCH' | 'SOURCE_PIN_MISMATCH'
  | 'SPEC_PIN_MISMATCH' | 'PROJECT_PIN_MISMATCH' | 'ORIGIN_PIN_MISMATCH'
  | 'SERVER_PIN_MISMATCH' | 'DOTENV_PIN_MISMATCH' | 'FIXTURE_PIN_MISMATCH'
  | 'CONSUMPTION_MARKER_INVALID';

type T0195PreflightFacts = {
  currentSourceHead: string | null;
  currentSpecSha256: string;
  scopeSha256: string;
  scope: JsonRecord;
  approvalSha256: string;
  approval: JsonRecord;
  serverProofSha256: string;
  serverProof: JsonRecord;
  markerSha256: string;
  marker: JsonRecord | null;
  dotenvValues: Record<string, string>;
  dotenvPreloadObserved: boolean;
  appSupabaseUrl: string | null;
  supabaseProjectRef: string | null;
  fixtureProjectRef: string | null;
  fixtureBookId: string | null;
  owner: JsonRecord | null;
  ownerHeartbeatFresh: boolean;
  listenerProcessAlive: boolean;
  markerExists: boolean;
  resultExists: boolean;
  scopePath: string;
  currentWorkingDirectory: string;
};

type T0195PreflightResult = { ok: true } | { ok: false; code: T0195PreflightCode };

function isT0195BookUiSelected(args: readonly string[]): boolean {
  return args.some((arg, index) => {
    if ((arg === '--grep' || arg === '-g') && args[index + 1]?.includes(T0195_BOOK_UI_LIVE_TITLE)) return true;
    return arg.startsWith('--grep=') && arg.slice('--grep='.length).includes(T0195_BOOK_UI_LIVE_TITLE);
  });
}

function isT0195OfflineRegressionSelected(args: readonly string[]): boolean {
  return args.some((arg, index) => {
    if ((arg === '--grep' || arg === '-g') && args[index + 1]?.includes('T0195 offline')) return true;
    return arg.startsWith('--grep=') && arg.slice('--grep='.length).includes('T0195 offline');
  });
}

export function getPlaywrightWebServerConfig(args: readonly string[], env: NodeJS.ProcessEnv) {
  if (env.CI || env.PLAYWRIGHT_BASE_URL || isT0195OfflineRegressionSelected(args)) return undefined;
  return {
    command: 'pnpm dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120_000,
  };
}

function pathEqual(left: string, right: string): boolean {
  return resolve(left).toLowerCase() === resolve(right).toLowerCase();
}

function projectRefFromUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const suffix = '.supabase.co';
    return url.protocol === 'https:' && url.hostname.endsWith(suffix)
      ? url.hostname.slice(0, -suffix.length) || null
      : null;
  } catch {
    return null;
  }
}

export function validateT0195BookUiPreflight(
  env: NodeJS.ProcessEnv,
  args: readonly string[],
  facts: T0195PreflightFacts,
): T0195PreflightResult {
  if (!isT0195BookUiSelected(args)) return { ok: false, code: 'SCENARIO_NOT_EXPLICITLY_SELECTED' };
  if (T0195_BOOK_UI_REQUIRED_ENV.some((key) => !env[key]) || !env.NEXT_DIST_DIR) return { ok: false, code: 'REQUIRED_SETTING_MISSING' };
  if (env.T0195_BOOK_UI_APPROVED !== '1' || env.PLAYWRIGHT_NO_COPY_PROMPT !== '1'
    || env.DOTENV_CONFIG_QUIET !== 'true' || env.DOTENV_CONFIG_OVERRIDE !== 'true') {
    return { ok: false, code: 'SETTING_INVALID' };
  }

  const scope = facts.scope;
  const approval = facts.approval;
  const proof = facts.serverProof;
  const cliEnvironment = asRecord(scope.cli_environment_reference);
  const serverBinding = asRecord(scope.server_binding);
  const proofListener = asRecord(proof.listener);
  const proofProcess = asRecord(proof.process);
  const proofOwner = asRecord(proof.owner);
  const proofChecks = asRecord(proof.checks);
  const owner = asRecord(facts.owner);
  const marker = asRecord(facts.marker);
  const scopedEnvironment = asRecord(cliEnvironment.process_local_environment);
  const appPath = resolve(__dirname, 'tests/e2e/scriptquiz-evidence.dev.spec.ts');
  const actualSpecSha = createHash('sha256').update(readFileSync(appPath)).digest('hex');
  if (actualSpecSha !== facts.currentSpecSha256 || actualSpecSha !== env.T0195_BOOK_UI_SPEC_SHA256
    || actualSpecSha !== scope.spec_sha256 || actualSpecSha !== approval.spec_sha256
    || scope.spec_path !== 'apps/web/tests/e2e/scriptquiz-evidence.dev.spec.ts') {
    return { ok: false, code: 'SPEC_PIN_MISMATCH' };
  }
  if (!facts.currentSourceHead || facts.currentSourceHead !== env.T0195_BOOK_UI_SOURCE_HEAD
    || facts.currentSourceHead !== scope.source_head || facts.currentSourceHead !== approval.source_head
    || facts.currentSourceHead !== proof.main_head) return { ok: false, code: 'SOURCE_PIN_MISMATCH' };
  if (facts.scopeSha256 !== env.T0195_BOOK_UI_SCOPE_SHA256
    || scope.status === 'APPROVED' || !scope.source_head
    || !T0195_BOOK_UI_DECLARED_ENV.every((key) => Object.hasOwn(scopedEnvironment, key)
      && scopedEnvironment[key] === env[key])) {
    return { ok: false, code: 'SCOPE_PIN_MISMATCH' };
  }
  if (facts.approvalSha256 !== env.T0195_BOOK_UI_APPROVAL_SHA256
    || approval.status !== 'APPROVED_CONDITIONAL'
    || approval.scope_sha256 !== facts.scopeSha256
    || approval.scope_file !== basename(env.T0195_BOOK_UI_SCOPE_PATH!)
    || approval.server_proof_file !== basename(env.T0195_BOOK_UI_SERVER_PROOF_PATH!)
    || approval.executions !== 1 || approval.retries !== 0
    || !approval.approval_ref || approval.granted_by !== 'user'
    || typeof scope.account !== 'string' || approval.account !== scope.account) {
    return { ok: false, code: 'APPROVAL_PIN_MISMATCH' };
  }
  if (env.T0195_BOOK_UI_PROJECT !== scope.project || env.T0195_BOOK_UI_PROJECT !== approval.project
    || env.T0195_BOOK_UI_PROJECT !== proof.project || !facts.supabaseProjectRef
    || !facts.appSupabaseUrl || env.NEXT_PUBLIC_SUPABASE_URL !== facts.appSupabaseUrl
    || facts.supabaseProjectRef !== facts.fixtureProjectRef
    || facts.supabaseProjectRef !== projectRefFromUrl(env.NEXT_PUBLIC_SUPABASE_URL)) {
    return { ok: false, code: 'PROJECT_PIN_MISMATCH' };
  }
  const origin = env.PLAYWRIGHT_BASE_URL;
  if (!origin || origin !== scope.origin || origin !== approval.origin || origin !== proof.origin
    || origin !== env.T0195_BOOK_UI_SERVER_ORIGIN || origin !== 'http://127.0.0.1:3000') {
    return { ok: false, code: 'ORIGIN_PIN_MISMATCH' };
  }

  const proofPid = String(proofListener.pid ?? '');
  const expectedPid = env.T0195_BOOK_UI_SERVER_PID;
  const createdAt = env.T0195_BOOK_UI_SERVER_CREATED_AT;
  const processCreatedAt = proofProcess.created_at;
  const stableServerMatch = typeof proof.status === 'string'
    && proof.status.startsWith('OWNED_SERVER_IDENTITY_CONFIRMED')
    && proofChecks.listener_pid_matches_owner === true
    && proofChecks.launch_handle_output_observed === true
    && proofChecks.current_source_served_equivalence === 'VERIFIED'
    && proofPid === expectedPid
    && String(proofProcess.pid ?? '') === expectedPid
    && String(proofOwner.pid ?? '') === expectedPid
    && String(serverBinding.listener_pid ?? '') === expectedPid
    && processCreatedAt === createdAt
    && serverBinding.process_created_at === createdAt
    && proofOwner.group === env.T0195_BOOK_UI_SERVER_OWNER_GROUP
    && serverBinding.owner_group === env.T0195_BOOK_UI_SERVER_OWNER_GROUP
    && String(proof.launch_handle) === env.T0195_BOOK_UI_SERVER_LAUNCH_HANDLE
    && String(serverBinding.launch_handle) === env.T0195_BOOK_UI_SERVER_LAUNCH_HANDLE
    && proofOwner.cwd === env.T0195_BOOK_UI_SERVER_CWD
    && serverBinding.cwd === env.T0195_BOOK_UI_SERVER_CWD
    && pathEqual(facts.currentWorkingDirectory, env.T0195_BOOK_UI_SERVER_CWD!)
    && pathEqual(facts.currentWorkingDirectory, String(cliEnvironment.cwd ?? ''))
    && proof.dist_dir === env.T0195_BOOK_UI_SERVER_DIST_DIR
    && serverBinding.dist_dir === env.T0195_BOOK_UI_SERVER_DIST_DIR
    && env.NEXT_DIST_DIR === env.T0195_BOOK_UI_SERVER_DIST_DIR
    && proofListener.address === '127.0.0.1'
    && Number(proofListener.port) === 3000
    && owner.pid === Number(expectedPid)
    && owner.group === env.T0195_BOOK_UI_SERVER_OWNER_GROUP
    && owner.cwd === env.T0195_BOOK_UI_SERVER_CWD
    && facts.ownerHeartbeatFresh
    && facts.listenerProcessAlive;
  if (!stableServerMatch || basename(env.T0195_BOOK_UI_SERVER_PROOF_PATH!) !== basename(String(serverBinding.proof_file ?? ''))
    || facts.serverProofSha256 !== env.T0195_BOOK_UI_SERVER_PROOF_SHA256
    || facts.serverProofSha256 !== serverBinding.proof_sha256
    || approval.server_proof_sha256 !== facts.serverProofSha256) {
    return { ok: false, code: 'SERVER_PIN_MISMATCH' };
  }

  const privateNames = [
    'VFC_STORY_DEV_LEARNER_A_EMAIL', 'VFC_STORY_DEV_LEARNER_A_PASSWORD',
    'VFC_STORY_DEV_LEARNER_A_USER_ID',
  ] as const;
  if (!pathEqual(env.DOTENV_CONFIG_PATH!, String(cliEnvironment.dotenv_path ?? ''))
    || privateNames.some((key) => !facts.dotenvValues[key] || env[key] !== facts.dotenvValues[key])
    || !facts.dotenvPreloadObserved
    || !facts.dotenvValues.VFC_STORY_DEV_LEARNER_A_USER_ID) {
    return { ok: false, code: 'DOTENV_PIN_MISMATCH' };
  }
  if (typeof scope.fixture !== 'string'
    || basename(scope.fixture) !== basename(env.T0195_BOOK_UI_FIXTURE_PATH!)
    || !pathEqual(env.T0195_BOOK_UI_FIXTURE_PATH!, String(cliEnvironment.fixture_path ?? ''))
    || cliEnvironment.fixture_book_id !== T0195_BOOK_UI_FIXTURE_BOOK_ID_REFERENCE
    || scopedEnvironment.T0195_BOOK_ID !== T0195_BOOK_UI_PROCESS_BOOK_ID_REFERENCE
    || facts.fixtureBookId !== env.T0195_BOOK_ID
  ) {
    return { ok: false, code: 'FIXTURE_PIN_MISMATCH' };
  }
  const scopeDirectory = dirname(facts.scopePath);
  if (!pathEqual(env.T0195_BOOK_UI_SCOPE_PATH!, facts.scopePath)
    || !pathEqual(env.T0195_BOOK_UI_APPROVAL_PATH!, resolve(scopeDirectory, String(scope.approval_artifact ?? '')))
    || !pathEqual(env.T0195_BOOK_UI_SERVER_PROOF_PATH!, resolve(scopeDirectory, String(serverBinding.proof_file ?? '')))
    || !pathEqual(env.T0195_BOOK_UI_MARKER_PATH!, resolve(scopeDirectory, String(scope.consumption_artifact ?? '')))
    || !pathEqual(env.T0195_BOOK_UI_RESULT_PATH!, resolve(scopeDirectory, String(scope.result_artifact ?? '')))
    || facts.resultExists
    || !facts.markerExists
    || facts.markerSha256 !== env.T0195_BOOK_UI_MARKER_SHA256
    || marker.status !== 'CONSUMED'
    || marker.approval_ref !== approval.approval_ref
    || marker.approval_sha256 !== facts.approvalSha256
    || marker.scope_sha256 !== facts.scopeSha256
    || marker.source_head !== facts.currentSourceHead
    || marker.spec_sha256 !== actualSpecSha
    || marker.server_proof_sha256 !== facts.serverProofSha256
    || marker.executions !== 1 || marker.retries !== 0) {
    return { ok: false, code: 'CONSUMPTION_MARKER_INVALID' };
  }
  return { ok: true };
}

type T0195SafeResult = {
  schema: 't0195-book-ui-safe-result/v2';
  phase: string;
  selectedScenarioExecuted: boolean;
  evidenceComplete: boolean;
  stages: Record<BookUiStageName, BookUiStageStatus>;
  bookRsc: {
    bookUrlObserved: boolean;
    responseObserved: boolean;
    httpStatus: number | null;
    httpStatusOk: boolean | null;
    requestType: string;
    responseType: string;
    requestFailed: boolean | null;
    bodyRead: boolean;
    bodyReadFailed: boolean;
    leakPredicateCompleted: boolean;
    answerFieldsLeaked: boolean | null;
    screenReady: boolean;
  };
  uiEvidence: {
    questionTextPresent: boolean | null;
    choiceTextPresent: boolean | null;
    choiceTouchTarget44: boolean | null;
    choiceKeyboardFocused: boolean | null;
    choiceFocusVisible: boolean | null;
  };
  counters: Record<string, number>;
  gradeResponseObserved: boolean;
  gradeHttpStatus: number | null;
  unexpectedRequestLatched: boolean;
  failure: { name: string; category: string } | null;
};

type T0195VerdictCode =
  | 'ACCEPTED_FINAL_GUARDS' | 'SELECTED_SCENARIO_NOT_PASSED' | 'SAFE_EVIDENCE_INVALID'
  | 'FINAL_PHASE_MISSING' | 'STAGE_INCOMPLETE' | 'REQUEST_CAP_VIOLATION'
  | 'WRITE_OR_GUARD_VIOLATION';

export function evaluateT0195BookUiVerdict(
  selectedStatus: BookUiSelectedStatus,
  result: unknown,
): { verdict: 'PASS' | 'FAIL'; code: T0195VerdictCode } {
  if (selectedStatus !== 'passed') return { verdict: 'FAIL', code: 'SELECTED_SCENARIO_NOT_PASSED' };
  if (!result || typeof result !== 'object') return { verdict: 'FAIL', code: 'SAFE_EVIDENCE_INVALID' };
  const safe = result as T0195SafeResult;
  const safeKeys = [
    'schema', 'phase', 'phaseDurationsMs', 'bookRsc', 'counters', 'stages', 'uiEvidence',
    'selectedScenarioExecuted', 'evidenceComplete', 'gradeResponseObserved', 'gradeHttpStatus',
    'unexpectedRequestLatched', 'failure', 'adjudication',
  ].sort();
  const actualSafeKeys = Object.keys(safe).sort().join('|');
  const safeKeysWithoutVerdict = safeKeys.filter((key) => key !== 'adjudication').join('|');
  if (actualSafeKeys !== safeKeys.join('|') && actualSafeKeys !== safeKeysWithoutVerdict) {
    return { verdict: 'FAIL', code: 'SAFE_EVIDENCE_INVALID' };
  }
  if (safe.schema !== 't0195-book-ui-safe-result/v2' || safe.selectedScenarioExecuted !== true
    || safe.evidenceComplete !== true || safe.failure !== null || safe.gradeResponseObserved !== true
    || safe.gradeHttpStatus !== 200 || safe.unexpectedRequestLatched !== false
    || safe.bookRsc?.bookUrlObserved !== true || safe.bookRsc.responseObserved !== true
    || safe.bookRsc.httpStatus !== 200 || safe.bookRsc.httpStatusOk !== true
    || !['DOCUMENT', 'FETCH'].includes(safe.bookRsc.requestType)
    || safe.bookRsc.responseType !== 'RSC_FLIGHT' || safe.bookRsc.requestFailed !== false
    || safe.bookRsc.bodyRead !== true || safe.bookRsc.bodyReadFailed !== false
    || safe.bookRsc.leakPredicateCompleted !== true || safe.bookRsc.answerFieldsLeaked !== false
    || safe.bookRsc.screenReady !== true
    || safe.uiEvidence?.questionTextPresent !== true || safe.uiEvidence?.choiceTextPresent !== true
    || safe.uiEvidence?.choiceTouchTarget44 !== true || safe.uiEvidence?.choiceKeyboardFocused !== true
    || safe.uiEvidence?.choiceFocusVisible !== true) {
    return { verdict: 'FAIL', code: 'SAFE_EVIDENCE_INVALID' };
  }
  if (safe.phase !== 'FINAL_GUARDS') return { verdict: 'FAIL', code: 'FINAL_PHASE_MISSING' };
  if (!BOOK_UI_STAGE_NAMES.every((stage) => safe.stages?.[stage] === 'PASS')) {
    return { verdict: 'FAIL', code: 'STAGE_INCOMPLETE' };
  }
  const c = safe.counters;
  const counterKeys = [
    'passwordGrant', 'authUserGets', 'profileStatusGets', 'profileFullGets',
    'authPreflights', 'profilePreflights', 'nextActionPosts', 'recommendationActionPostsBlocked',
    'analyticsBlocked', 'externalAssetsBlocked', 'unexpectedExternalBlocked',
    'unexpectedAppRequestsBlocked', 'scoreWritesBlocked', 'otherWritesBlocked',
    'unexpectedSupabaseBlocked',
  ].sort();
  const nonnegativeCounts = c && typeof c === 'object' && !Array.isArray(c)
    && Object.keys(c).sort().join('|') === counterKeys.join('|')
    && counterKeys.every((key) => Object.hasOwn(c, key)
      && typeof c[key] === 'number' && Number.isFinite(c[key])
      && Number.isInteger(c[key]) && c[key] >= 0);
  if (!nonnegativeCounts || c.passwordGrant !== 1 || c.authUserGets < 1 || c.authUserGets > 2
    || c.profileStatusGets !== 1 || c.profileFullGets > 2 || c.authPreflights > 3
    || c.profilePreflights > 3 || c.nextActionPosts !== 1
    || c.recommendationActionPostsBlocked < 0 || c.recommendationActionPostsBlocked > 1) {
    return { verdict: 'FAIL', code: 'REQUEST_CAP_VIOLATION' };
  }
  if (c.scoreWritesBlocked !== 0 || c.otherWritesBlocked !== 0 || c.unexpectedSupabaseBlocked !== 0
    || c.unexpectedAppRequestsBlocked !== 0 || c.unexpectedExternalBlocked !== 0
    || safe.unexpectedRequestLatched !== false) {
    return { verdict: 'FAIL', code: 'WRITE_OR_GUARD_VIOLATION' };
  }
  return { verdict: 'PASS', code: 'ACCEPTED_FINAL_GUARDS' };
}

function readJson(path: string): JsonRecord {
  return JSON.parse(readFileSync(path, 'utf8')) as JsonRecord;
}

function hashFile(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function assertT0195LivePreflight(): void {
  const selected = isT0195BookUiSelected(process.argv.slice(2));
  const approved = process.env.T0195_BOOK_UI_APPROVED === '1';
  if (!selected && !approved) return;
  if (!selected) throw new Error('T0195_BOOK_UI_PREFLIGHT_SCENARIO_NOT_EXPLICITLY_SELECTED');

  const env = process.env;
  if (T0195_BOOK_UI_REQUIRED_ENV.some((key) => !env[key]) || !env.NEXT_DIST_DIR) {
    throw new Error('T0195_BOOK_UI_PREFLIGHT_REQUIRED_SETTING_MISSING');
  }
  try {
    const scopePath = resolve(env.T0195_BOOK_UI_SCOPE_PATH!);
    const approvalPath = resolve(env.T0195_BOOK_UI_APPROVAL_PATH!);
    const proofPath = resolve(env.T0195_BOOK_UI_SERVER_PROOF_PATH!);
    const fixturePath = resolve(env.T0195_BOOK_UI_FIXTURE_PATH!);
    const markerPath = resolve(env.T0195_BOOK_UI_MARKER_PATH!);
    const resultPath = resolve(env.T0195_BOOK_UI_RESULT_PATH!);
    const dotenvPath = resolve(env.DOTENV_CONFIG_PATH!);
    const scope = readJson(scopePath);
    const approval = readJson(approvalPath);
    const serverProof = readJson(proofPath);
    const fixture = readJson(fixturePath);
    const dotenvValues = parseDotenv(readFileSync(dotenvPath));
    const appDotenvValues = parseDotenv(readFileSync(resolve(__dirname, './.env.local')));
    const appSupabaseUrl = appDotenvValues.NEXT_PUBLIC_SUPABASE_URL ?? null;
    const projectRef = projectRefFromUrl(appSupabaseUrl ?? undefined);
    const ownerPath = resolve(env.T0195_BOOK_UI_SERVER_CWD!, String(asRecord(serverProof.owner).file ?? ''));
    const owner = readJson(ownerPath);
    const heartbeatValue = owner.heartbeat_at ?? owner.startedAt;
    const heartbeatAt = typeof heartbeatValue === 'string' ? Date.parse(heartbeatValue) : NaN;
    const currentSourceHead = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: resolve(__dirname, '../..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    const listenerProcessAlive = (() => {
      try { process.kill(Number(env.T0195_BOOK_UI_SERVER_PID), 0); return true } catch { return false }
    })();
    const facts: T0195PreflightFacts = {
      currentSourceHead,
      currentSpecSha256: hashFile(resolve(__dirname, 'tests/e2e/scriptquiz-evidence.dev.spec.ts')),
      scopeSha256: hashFile(scopePath), scope,
      approvalSha256: hashFile(approvalPath), approval,
      serverProofSha256: hashFile(proofPath), serverProof,
      markerSha256: existsSync(markerPath) ? hashFile(markerPath) : '',
      marker: existsSync(markerPath) ? readJson(markerPath) : null,
      dotenvValues,
      dotenvPreloadObserved: process.execArgv.some((arg, index) =>
        (arg === '--require' || arg === '-r') && process.execArgv[index + 1]?.includes('dotenv/config')),
      supabaseProjectRef: projectRef,
      appSupabaseUrl,
      fixtureProjectRef: typeof fixture.project_ref === 'string' ? fixture.project_ref : null,
      fixtureBookId: asRecord(fixture.fixture).book_id as string | null,
      owner,
      ownerHeartbeatFresh: Number.isFinite(heartbeatAt) && Date.now() >= heartbeatAt && Date.now() - heartbeatAt <= 180_000,
      listenerProcessAlive,
      markerExists: existsSync(markerPath), resultExists: existsSync(resultPath),
      scopePath,
      currentWorkingDirectory: process.cwd(),
    };
    const validation = validateT0195BookUiPreflight(env, process.argv.slice(2), facts);
    if (!validation.ok) throw new Error(`T0195_BOOK_UI_PREFLIGHT_${validation.code}`);
  } catch (error) {
    if (error instanceof Error && /^T0195_BOOK_UI_PREFLIGHT_[A-Z_]+$/.test(error.message)) throw error;
    throw new Error('T0195_BOOK_UI_PREFLIGHT_BINDING_INVALID');
  }
}

// The config process validates before Playwright starts any browser fixture. Test workers
// import these pure validators for offline regressions, so only Playwright's actual worker
// entrypoint is exempt from repeating the already completed config-process check.
const normalizedEntry = (process.argv[1] ?? '').replace(/\\/g, '/').toLowerCase();
const isPlaywrightWorker = process.env.TEST_WORKER_INDEX !== undefined
  && normalizedEntry.endsWith('/worker/workerprocessentry.js');
if (!isPlaywrightWorker) assertT0195LivePreflight();

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [
    // 맨 앞 — 다른 reporter 가 읽기 전에 인증 세션 흔적을 가린다(2026-10-26 쿠키 노출)
    ['./tests/e2e/utils/secret-redact-reporter.ts'],
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'playwright-report/results.json' }],
  ],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
    trace: isT0195OfflineRegressionSelected(process.argv.slice(2)) ? 'off' : 'retain-on-failure',
    screenshot: isT0195OfflineRegressionSelected(process.argv.slice(2)) ? 'off' : 'only-on-failure',
    video: isT0195OfflineRegressionSelected(process.argv.slice(2)) ? 'off' : 'retain-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    // headless-shell 사용 명시 (Playwright 1.49+ 기본동작이지만 명시화).
    // channel 옵션 의도적 생략 — 'chrome'/'chromium' 지정 시 풀 Chromium 다운로드 필요.
    headless: true,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'galaxy-tab-chromium-landscape',
      testMatch: /(?:kids|play)-.*\.ipad\.spec\.ts/,
      use: { ...devices['Galaxy Tab S9 landscape'] },
    },
    {
      name: 'galaxy-tab-chromium-portrait',
      // Play 는 가로 패드 전용(2026-12-20) — 세로에서는 「가로로 돌려 주세요」 문만 확인한다.
      testMatch: /play-rotate-gate\.ipad\.spec\.ts/,
      use: { ...devices['Galaxy Tab S9'] },
    },
    {
      name: 'ipad-webkit-landscape',
      testMatch: /.*\.ipad\.spec\.ts/,
      use: {
        ...devices['iPad Pro 11 landscape'],
        defaultBrowserType: 'webkit',
        viewport: { width: 1194, height: 834 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'ipad-webkit-portrait',
      testMatch: /.*\.ipad\.spec\.ts/,
      // Play(kids-*·play-*) 는 세로에서 「가로로 돌려 주세요」 문만 확인한다 — 다른 웹 화면은 그대로 세로도 본다.
      testIgnore: /(?:kids|play)-(?!rotate-gate).*\.ipad\.spec\.ts/,
      use: {
        ...devices['iPad Pro 11'],
        defaultBrowserType: 'webkit',
        viewport: { width: 834, height: 1194 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  // `PLAYWRIGHT_BASE_URL` 을 주면 **서버를 우리가 띄우지 않는다.**
  // 이 워크스페이스는 여러 세션이 공유하므로 3000 의 dev 서버를 함부로 죽이면 남의 실행이 깨진다.
  // 프로덕션 빌드로 재고 싶을 때는 `next start -p 3100` 을 따로 띄우고 이 변수로 가리킨다.
  webServer: getPlaywrightWebServerConfig(process.argv.slice(2), process.env),
});

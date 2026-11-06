// scripts/vuda/followup.mjs
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { hash } from './evidence.mjs'
import { failure } from './store.mjs'
import { localDiagnosticActor, redactDiagnostic } from './advice-diagnostics.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
/** Only canonical verification artifacts; never execute recorded commands or follow links. */
export function readPlanArtifact(root, ref) {
  if (ref == null) return { ref: null, state: 'NOT_RECORDED' }
  if (typeof ref !== 'string' || !/^verification\/[a-zA-Z0-9_./-]+$/.test(ref) || ref.split('/').includes('..')) return { ref, state: 'OUT_OF_SCOPE' }
  let file = fs.realpathSync(root)
  try {
    for (const segment of ref.split('/')) { file = path.join(file, segment); if (fs.lstatSync(file).isSymbolicLink()) return { ref, state: 'LINK_BLOCKED' } }
    if (!fs.statSync(file).isFile() || fs.statSync(file).size > 2e6) return { ref, state: 'INVALID' }
    const bytes = fs.readFileSync(file)
    return { ref, state: 'READ', sha256: sha(bytes), text: bytes.toString('utf8') }
  } catch (e) { return { ref, state: e.code === 'ENOENT' ? 'MISSING' : 'UNREADABLE' } }
}

/** Enrich the existing unsent draft shape; this route has no API, transport or command writer. */
export function createFollowupPlanner({ store, evidence, controlRoot, repoRoot }) {
  const git = args => execFileSync('git', ['-C', repoRoot, ...args], { encoding: 'utf8', timeout: 10000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  return async (actor, { requestId }) => {
    localDiagnosticActor(actor)
    const state = store.read(), source = state.consultations?.find(c => c.requestId === requestId && c.principal === actor.principal)
    if (!source || source.state !== 'ANSWERED' || source.report?.classification?.grounding !== 'GROUNDING_PASS' ||
      source.report.policy?.authorityChanged || source.report.policy?.targetMismatch || source.diagnostic?.outputRedacted || source.diagnostic?.outputTruncated) throw failure('FOLLOWUP_SOURCE_UNVERIFIED')
    const snapshot = await evidence()
    const queue = JSON.parse(fs.readFileSync(path.join(controlRoot, 'state/TASK_QUEUE.json'), 'utf8').replace(/^\uFEFF/, ''))
    // Existing source report scopes the plan; task IDs never come from generated prose.
    const ids = [...new Set([source.report.context.task.id, ...(source.report.context.relatedResults || [])
      .filter(t => !t.commit || queue.tasks.find(q => q.task_id === t.task)?.evidence?.some(e => e.result === 'fail')).map(t => t.task)])]
    const plans = ids.map(id => {
      const task = snapshot.tasks.find(t => t.id === id), raw = queue.tasks.find(t => t.task_id === id)
      if (!task || !raw) throw failure('FOLLOWUP_TASK_UNKNOWN')
      const records = raw.evidence || [], review = readPlanArtifact(controlRoot, raw.review_record)
      const commits = new Map()
      if (task.recordedCommit) commits.set(task.recordedCommit, ['VFC verified_commit'])
      for (const e of records) for (const match of (e.command_or_protocol || '').matchAll(/(?:commit\s+|@)([a-f0-9]{7,40})\b/gi)) {
        const refs = commits.get(match[1]) || []; refs.push(e.evidence_id); commits.set(match[1], refs)
      }
      const integration = [...commits].map(([ref, sources]) => {
        if (!/^[a-f0-9]{7,40}$/i.test(ref)) return { ref, sources, state: 'UNKNOWN' }
        let commit
        try { commit = git(['rev-parse', '--verify', `${ref}^{commit}`]) } catch { return { ref, sources, state: 'UNKNOWN' } }
        try { git(['merge-base', '--is-ancestor', commit, 'main']); return { ref, commit, sources, state: 'INCLUDED' } }
        catch (e) { return { ref, commit, sources, state: e.status === 1 ? 'NOT_INCLUDED' : 'UNKNOWN' } }
      })
      const artifacts = records.map(e => { const a = readPlanArtifact(controlRoot, e.artifact_path_or_url); return { evidenceId: e.evidence_id, recordedResult: e.result, observedAt: e.observed_at, ...a, text: undefined } })
      const requests = state.commands.filter(c => c.principal === actor.principal && c.task === id && c.sentAt).map(c => ({ requestId: c.requestId || c.id,
        state: c.state, sentAt: c.sentAt, transportAcked: !!c.ackProof, officialAck: !!c.ackProof ? 'ACKED' : 'ACK_PENDING', reason: c.reason || null }))
      const chronology = records.filter(e => Number.isFinite(Date.parse(e.observed_at))).map(e => ({ evidenceId: e.evidence_id, at: e.observed_at,
        result: e.result, scope: e.type || 'UNKNOWN', protocol: redactDiagnostic(e.command_or_protocol || '').slice(0, 1200) })).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
      const gap = task.status === 'COMPLETED'
        ? integration.length && integration.every(c => c.state === 'INCLUDED')
          ? review.state === 'READ' ? 'ACCEPTANCE_SCOPE_NOT_WHOLE_PRODUCT' : 'REVIEW_ARTIFACT_UNAVAILABLE'
          : 'COMMIT_INCLUSION_UNKNOWN'
        : requests.length ? 'EXISTING_HANDOFF_NOT_EXECUTION_PROOF' : 'TASK_NOT_STARTED'
      const steps = task.status === 'COMPLETED'
        ? [{ action: 'REUSE_EVIDENCE', target: integration, expected: 'Explicit task-bound commit references resolved against main; no rerun of valid tests.' },
          { action: 'REVIEW_ACCEPTANCE_SCOPE', target: raw.review_record || null, expected: 'Separate task review, goal PARTIAL, historical QA and actual product acceptance; missing scope remains UNKNOWN.' }]
        : [{ action: 'RECONCILE_EXISTING_HANDOFF', target: requests, expected: 'Report actual ACK and latest VFC run separately; no resend or READY-to-RUNNING inference.' },
          { action: 'REPORT_START_BLOCKERS', target: { contract: task.contract, dependencies: task.dependencies, approvalRequired: task.approvalRequired, dbMode: task.dbMode }, expected: 'List unfulfilled owner/authority/dependency conditions; do not start task.' }]
      const ownerKnown = !!task.owner && !!task.session && !!task.contract
      return { taskId: id, observedAt: snapshot.at, currentStatus: task.status, contract: task.contract,
        targetOwner: task.owner, targetSession: task.session, role: 'Existing official VFC owner; read-only evidence reviewer',
        purpose: gap, provenance: 'VUDA_CANONICAL_RULE_EXPANSION_NOT_MODEL_ACTION_QUALITY',
        evidence: { integration, artifacts, review: { ...review, text: undefined,
          recordedVerdict: review.state === 'READ' ? /VERDICT:\s*(APPROVE|REJECT|HOLD)\b/.exec(review.text)?.[1] || 'UNKNOWN' : 'UNKNOWN',
          partialScopeRecorded: review.state === 'READ' && /\bPARTIAL\b/.test(review.text), acceptance: 'NOT_INFERRED_FROM_MARKER' }, chronology, requests,
          hasRunRecord: task.hasRun, activeRunObserved: ['RUNNING', 'IN_PROGRESS'].includes(task.status) && !raw.run?.ended_at && task.started,
          historicalContextAt: source.report.context.observedAt },
        steps, acceptance: [task.status === 'COMPLETED'
          ? `For ${id}, report each listed commit as INCLUDED/NOT_INCLUDED/UNKNOWN with its exact source evidence ID; report ${raw.review_record || 'missing review'} and scope separately. Do not require a new QA run.`
          : `For ${id}, report latest VFC status/run and each existing request ID/ACK/state. No ACK or run means ACK_PENDING/not started; preserve the exact recorded blocker.`,
          'Every factual conclusion names its VFC record/artifact hash or resolved commit and observation time.',
          'Missing, mismatched or inaccessible evidence is UNKNOWN; protocol ACK is not execution; historical failure is not current regression.',
          'Task completion, main inclusion, QA scope and product/learner acceptance remain separate.'],
        prerequisites: { contract: task.contract, dependencies: task.dependencies, ownerKnown, approvalRequired: task.approvalRequired,
          freshSendApprovalRequired: true, taskExecutionApproved: false },
        allowedPaths: raw.allowed_paths || [], forbidden: ['No message/resend, TASK start/reopen, QA, DB, code, VFC or approval changes'],
        onFailure: 'Return UNKNOWN/BLOCKED with the exact missing ref; never fabricate a SHA, owner, ACK or acceptance.',
        duplicateKey: hash([requestId, id, task.contract, integration, requests]),
        text: `수신자: ${task.owner || 'UNKNOWN'} (${task.session || 'UNKNOWN'}). ${id}: ${gap}. ` +
          `관측 ${snapshot.at}, 계약 ${task.contract}. 기존 근거 ${integration.map(c => `${c.commit || c.ref}:${c.state}`).join(', ') || 'commit UNKNOWN'}; ` +
          `리뷰 ${raw.review_record || 'UNKNOWN'} (${review.sha256 || review.state}). ` +
          (task.status === 'COMPLETED' ? '연결된 기존 통합·검증 기록으로 보고하고, 수용 범위 밖은 UNKNOWN으로 남긴다. ' :
            `기존 인계 ${requests.map(r => `${r.requestId}:${r.officialAck}/${r.state}`).join(', ') || '없음'}와 현재 run을 대조해 차단 항목을 보고한다. `) +
          '완료 조건: 각 결론에 출처·SHA·시점을 명시하고 TASK/통합/QA/제품 수용을 구분한다. 근거가 없으면 정확한 누락 참조와 UNKNOWN을 보고한다. 재전송·착수·QA·DB·제품 변경 금지. 이 초안의 전송은 별도 명시 승인이 필요하다.',
        reportTo: { principal: actor.principal, format: 'Facts / UNKNOWN / evidence references / proposed next action / required authority' },
        validation: ownerKnown ? 'DRAFT_VALID' : 'BLOCKED_OWNER_OR_CONTRACT_UNKNOWN', sendAuthorized: false, executionAuthorized: false }
    })
    const fresh = await evidence()
    if (fresh.head !== snapshot.head || hash(fresh.tasks) !== hash(snapshot.tasks) || git(['rev-parse', 'main']) !== snapshot.head ||
      hash(JSON.parse(fs.readFileSync(path.join(controlRoot, 'state/TASK_QUEUE.json'), 'utf8').replace(/^\uFEFF/, ''))) !== hash(queue)) throw failure('FOLLOWUP_AUTHORITY_CHANGED')
    return { kind: 'followup_plan', requestId, observedAt: snapshot.at, head: snapshot.head,
      source: { outputSha256: source.diagnostic?.outputSha256, modelRecommendation: source.report.modelJudgment.recommendedNextAction,
        modelActionQuality: state.apiVerifications?.find(v => v.requestId === requestId)?.qualityAssessment?.scores?.ACTION_QUALITY?.state || 'UNKNOWN' },
      provenance: 'VUDA_RULE_PLAN_SEPARATE_FROM_GPT_JUDGMENT', plans,
      stage4A: plans.every(p => p.validation === 'DRAFT_VALID') ? 'PASS' : 'BLOCKED', stage4B: 'NOT_AUTHORIZED',
      sendAuthorized: false, executionAuthorized: false, acceptance: 'NOT_GRANTED', apiCalls: 0 }
  }
}

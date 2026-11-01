// apps/web/src/lib/learner/reading-goals/controller.ts
//
// 읽기 목표 컨트롤러 — ReadingGoalPort 위의 상태 기계. 화면 프레임워크와 무관하다(subscribe/getSnapshot).
//
// - load 는 own · signed_out · unavailable 을 구분한다. 실패 · 모양 불일치를 빈 목록으로 접지 않는다.
// - 쓰기 하나(op)는 요청 키가 **확인될 때까지** 같은 키 · 같은 본문을 유지한다. 상태는 보내기 전에 동기적으로 바뀌어
//   같은 프레임의 두 번째 클릭 · Enter 는 아무것도 보내지 않는다.
// - pause/resume 는 지금 보이는 개정을 expectedPreviousRevision 으로 보내고, 성공하면 서버가 돌려준 개정을 그대로 보인다.
// - 확인 안 됨(unconfirmed)은 같은 요청 키로 상태를 읽은 뒤에만 명시적으로 다시 보낼 수 있다(새 키 · 맹목 재삽입 없음).
// - 충돌은 의도(draft)를 남기고 더 새 확인 개정을 보인다 — 조용히 덮지 않는다. 취소는 확인된 상태를 바꾸지 않는다.
// - dispose 뒤 도착한 응답은 버린다(계정 교체 · A→B→A 의 옛 콜백).
// - 모든 쓰기 · 상태 처리기는 동기 관문(살아 있음 · 주인 · 인증 허용)을 먼저 보고, 포트를 부르기 **바로 전**에 다시 본다.
//   관문이 닫힌 컨트롤러(붙잡힌 옛 핸들러 · 인증이 바뀐 화면)는 포트를 0 번 부른다.
// - 포트에는 expectedOwnerId 를 비교 인자로 넘기고, 응답의 ownerId 가 다르면 표시 · 상태 갱신 · 다음 요청 전에 닫는다.

import { CURRENT_READING_GOAL_TEMPLATE } from './template'
import type { ReadingGoalAction, ReadingGoalAppendRequest, ReadingGoalPort, ReadingGoalRevision } from './types'
import { checkAppend, checkKeyStatus, isLowerUuid, parseLoad } from './validation'

export const CREATE_OP = 'create'

export type ReadingGoalOpPhase =
  /** 만들기 확인 대기(아직 보내지 않음) */
  | 'draft'
  | 'sending'
  /** 보냈지만 결과를 모름 — 같은 키 상태 읽기만 */
  | 'unconfirmed'
  | 'checking'
  /** 같은 키 상태 읽기 결과 「없음」 — 같은 키로 명시적 다시 보내기 가능 */
  | 'absent'
  /** 더 새 개정이 있다 — 의도는 남김 */
  | 'conflict'
  | 'invalid'

export interface ReadingGoalOp {
  /** CREATE_OP 또는 goalId */
  id: string
  req: ReadingGoalAppendRequest
  phase: ReadingGoalOpPhase
  /** 충돌 때 보인 더 새 확인 개정 */
  current?: ReadingGoalRevision
  /** 상태 읽기가 실패한 적이 있는가(unconfirmed 안내 문구용) */
  statusReadFailed?: boolean
}

export interface ReadingGoalSnapshot {
  view: 'loading' | 'own' | 'signed_out' | 'unavailable' | 'owner_mismatch'
  ownerId: string | null
  /** 목표마다 최신 개정 */
  goals: ReadingGoalRevision[]
  /** 모든 개정(불변 기록) — 시각 오름차순 */
  history: ReadingGoalRevision[]
  ops: Record<string, ReadingGoalOp>
  reloading: boolean
}

const INITIAL: ReadingGoalSnapshot = { view: 'loading', ownerId: null, goals: [], history: [], ops: {}, reloading: false }

function invoke<T>(f: () => Promise<T>): Promise<T> {
  try {
    return Promise.resolve(f())
  } catch (e) {
    return Promise.reject(e)
  }
}

const sameRow = (a: ReadingGoalRevision, b: ReadingGoalRevision) => a.goalId === b.goalId && a.revision === b.revision

export class ReadingGoalController {
  private snap: ReadingGoalSnapshot = INITIAL
  private readonly listeners = new Set<() => void>()
  private disposed = false
  /** 응답이 다른 주인을 말한 뒤에는 이 컨트롤러로 아무것도 보내지 않는다 */
  private foreign = false

  /**
   * @param ownerId 이 화면이 그리는 주인(서버가 확인한 viewerId) — 포트에 비교 인자로만 넘긴다
   * @param allowed 인증 관문 — 화면의 useStoryAuthGuard 가 만든 시점 토큰으로 isCurrent 인가(바뀌면 영영 닫힌다)
   */
  constructor(
    private readonly port: ReadingGoalPort,
    private readonly newRequestKey: () => string,
    readonly ownerId: string,
    private readonly allowed: () => boolean,
  ) {}

  /** 동기 관문 — 살아 있고 · 주인 거부가 없었고 · 인증이 지금도 이 주인이다 */
  private open(): boolean {
    return !this.disposed && !this.foreign && this.allowed()
  }

  private rejectOwner(): void {
    this.foreign = true
    this.set({ view: 'owner_mismatch', ownerId: null, goals: [], history: [], ops: {}, reloading: false })
  }

  readonly subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l)
    return () => {
      this.listeners.delete(l)
    }
  }

  readonly getSnapshot = (): ReadingGoalSnapshot => this.snap

  /** 계정 교체 · 언마운트 — 이후 도착하는 응답은 모두 버린다 */
  dispose(): void {
    this.disposed = true
  }

  /** 같은 컨트롤러의 효과가 다시 붙을 때(개발 StrictMode 의 두 번 실행) — 주인이 같은 같은 객체만 되살린다 */
  activate(): void {
    this.disposed = false
  }

  get isDisposed(): boolean {
    return this.disposed
  }

  private set(next: Partial<ReadingGoalSnapshot>): void {
    if (this.disposed) return
    this.snap = { ...this.snap, ...next }
    for (const l of [...this.listeners]) l()
  }

  private setOp(id: string, op: ReadingGoalOp | null): void {
    const ops = { ...this.snap.ops }
    if (op) ops[id] = op
    else delete ops[id]
    this.set({ ops })
  }

  /** 확인된 자기 개정 하나를 목록 · 기록에 합친다(더 새 개정만 최신으로) */
  private merge(rev: ReadingGoalRevision): void {
    const goals = [...this.snap.goals]
    const i = goals.findIndex((g) => g.goalId === rev.goalId)
    if (i < 0) goals.push(rev)
    else if (goals[i].revision < rev.revision) goals[i] = rev
    const history = this.snap.history.some((h) => sameRow(h, rev)) ? this.snap.history : [...this.snap.history, rev]
    this.set({ goals, history })
  }

  // ── 읽기 ──
  /** 처음 한 번 — 이미 불러왔거나 불러오는 중이면 아무것도 하지 않는다 */
  loadIfIdle(): Promise<void> {
    return this.snap.view === 'loading' && !this.snap.reloading ? this.load() : Promise.resolve()
  }

  load(): Promise<void> {
    if (!this.open() || this.snap.reloading) return Promise.resolve()
    this.set({ reloading: true })
    const owner = this.ownerId
    return invoke(() => (this.open() ? this.port.load(owner) : Promise.reject(new Error('closed')))).then(
      (raw) => {
        if (!this.open()) return
        const l = parseLoad(raw, owner)
        if (l === 'owner_mismatch') return this.rejectOwner()
        if (!l || l.state === 'unavailable') return this.set({ view: 'unavailable', reloading: false })
        if (l.state === 'signed_out') return this.set({ view: 'signed_out', ownerId: null, goals: [], history: [], ops: {}, reloading: false })
        // 다른 주인의 결과가 오면 앞서 보이던 것을 버린다(같은 컨트롤러는 한 주인 몫)
        const keepOps = this.snap.ownerId === null || this.snap.ownerId === l.ownerId ? this.snap.ops : {}
        this.set({ view: 'own', ownerId: l.ownerId, goals: l.goals, history: [...l.history], ops: keepOps, reloading: false })
      },
      () => {
        if (this.open()) this.set({ view: 'unavailable', reloading: false })
      },
    )
  }

  // ── 만들기 ──
  /** 만들기 확인 열기 — 이미 진행 중인 만들기가 있으면 그대로(같은 키 유지) */
  draftCreate(): void {
    if (!this.open() || this.snap.view !== 'own' || this.snap.ops[CREATE_OP]) return
    const t = CURRENT_READING_GOAL_TEMPLATE
    if (this.snap.goals.some((g) => g.templateId === t.templateId)) return
    const key = this.newRequestKey()
    if (!isLowerUuid(key)) return
    this.setOp(CREATE_OP, {
      id: CREATE_OP,
      phase: 'draft',
      req: { requestKey: key, action: 'create', goalId: null, expectedPreviousRevision: null, templateId: t.templateId, templateVersion: t.templateVersion },
    })
  }

  // ── 멈추기 · 다시 시작 ──
  /** 지금 보이는 개정을 기준으로 바로 보낸다. 같은 목표에 진행 중 쓰기가 있으면 아무것도 하지 않는다 */
  change(goalId: string, action: Exclude<ReadingGoalAction, 'create'>): void {
    if (!this.open() || this.snap.view !== 'own' || this.snap.ops[goalId]) return
    const g = this.snap.goals.find((x) => x.goalId === goalId)
    if (!g || g.lifecycle === (action === 'pause' ? 'paused' : 'active')) return
    const key = this.newRequestKey()
    if (!isLowerUuid(key)) return
    const req: ReadingGoalAppendRequest = { requestKey: key, action, goalId, expectedPreviousRevision: g.revision, templateId: g.templateId, templateVersion: g.templateVersion }
    this.send({ id: goalId, req, phase: 'draft' })
  }

  /** 확인 — draft(처음) · absent(상태 읽기로 없음이 확인된 뒤 같은 키 다시 보내기)에서만 */
  confirm(id: string): void {
    if (!this.open()) return
    const op = this.snap.ops[id]
    if (!op || (op.phase !== 'draft' && op.phase !== 'absent')) return
    this.send(op)
  }

  private send(op: ReadingGoalOp): void {
    if (!this.open()) return
    const req = op.req
    const owner = this.ownerId
    this.setOp(op.id, { ...op, phase: 'sending', current: undefined })
    // 포트 호출 바로 전 — 관문을 다시 본다(같은 틱이라도 setOp 의 구독자가 인증을 바꿀 수 있다)
    if (!this.open()) return
    invoke(() => this.port.append(owner, req)).then(
      (raw) => {
        if (!this.open() || this.snap.ops[op.id]?.req !== req) return
        const c = checkAppend(raw, req, owner)
        if (c.kind === 'owner_mismatch') return this.rejectOwner()
        if (c.kind === 'saved') {
          this.merge(c.revision)
          this.setOp(op.id, null)
        } else if (c.kind === 'conflict') {
          this.merge(c.current)
          this.setOp(op.id, { ...op, phase: 'conflict', current: c.current })
        } else if (c.kind === 'invalid') this.setOp(op.id, { ...op, phase: 'invalid' })
        else if (c.kind === 'signed_out') this.set({ view: 'signed_out', ownerId: null, goals: [], history: [], ops: {} })
        else this.setOp(op.id, { ...op, phase: 'unconfirmed' })
      },
      () => {
        if (!this.open() || this.snap.ops[op.id]?.req !== req) return
        this.setOp(op.id, { ...op, phase: 'unconfirmed' })
      },
    )
  }

  /** 확인 안 됨 → 같은 요청 키로 상태만 읽는다 */
  checkStatus(id: string): void {
    if (!this.open()) return
    const op = this.snap.ops[id]
    if (!op || op.phase !== 'unconfirmed') return
    const req = op.req
    const owner = this.ownerId
    this.setOp(id, { ...op, phase: 'checking' })
    if (!this.open()) return
    invoke(() => this.port.statusByRequestKey(owner, req.requestKey)).then(
      (raw) => {
        if (!this.open() || this.snap.ops[id]?.req !== req) return
        const c = checkKeyStatus(raw, req, owner)
        if (c.kind === 'owner_mismatch') return this.rejectOwner()
        if (c.kind === 'saved') {
          this.merge(c.revision)
          this.setOp(id, null)
        } else if (c.kind === 'absent') this.setOp(id, { ...op, phase: 'absent' })
        else if (c.kind === 'conflict') this.setOp(id, { ...op, phase: 'conflict', current: c.current })
        else if (c.kind === 'signed_out') this.set({ view: 'signed_out', ownerId: null, goals: [], history: [], ops: {} })
        else this.setOp(id, { ...op, phase: 'unconfirmed', statusReadFailed: true })
      },
      () => {
        if (!this.open() || this.snap.ops[id]?.req !== req) return
        this.setOp(id, { ...op, phase: 'unconfirmed', statusReadFailed: true })
      },
    )
  }

  /**
   * 충돌 뒤 의도를 더 새 개정에 다시 적용 — 새 기준 개정이라 본문이 달라지므로 새 요청 키.
   * 더 새 개정이 이미 그 상태면 의도를 거두기만 한다.
   */
  applyOnNewer(id: string): void {
    if (!this.open()) return
    const op = this.snap.ops[id]
    if (!op || op.phase !== 'conflict' || !op.current || op.req.action === 'create') return
    const cur = op.current
    const want = op.req.action === 'pause' ? 'paused' : 'active'
    if (cur.lifecycle === want) return this.setOp(id, null)
    const key = this.newRequestKey()
    if (!isLowerUuid(key)) return
    this.send({ id, phase: 'draft', req: { ...op.req, requestKey: key, expectedPreviousRevision: cur.revision } })
  }

  /** 취소 — 보내지 않은 의도만 거둔다. 진행 중 · 결과 모름은 취소할 수 없다(이미 떠난 쓰기를 취소했다고 하지 않는다) */
  cancel(id: string): void {
    if (!this.open()) return
    const op = this.snap.ops[id]
    if (!op || op.phase === 'sending' || op.phase === 'checking' || op.phase === 'unconfirmed') return
    this.setOp(id, null)
  }
}

// 이중: 서버 액션 대신 고정 응답 — DB·Auth 없음.
export type TeacherClass = { id: string; name: string; invite_code: string; member_count: number }
export type MyMembership = { class_id: string; class_name: string }
export async function createClass() { return { ok: false, error: '하네스' } }
export async function joinClassByCode() { return { ok: false, error: '하네스' } }
export async function noteInviteShared() {}

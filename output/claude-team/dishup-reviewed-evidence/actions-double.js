// output/claude-team/dishup-reviewed-evidence/actions-double.js
// Server-action double: the fixture passes its own grade/recordCause, so any default call is counted as a violation.
export async function gradeDcpItem() { window.__calls.defaultGrade = (window.__calls.defaultGrade ?? 0) + 1; return { ok: false, error: 'double' } }
export async function recordDcpErrorCause() { window.__calls.defaultCause = (window.__calls.defaultCause ?? 0) + 1; return { ok: false, error: 'double' } }

// apps/web/src/components/kids/__tests__/child-text-scan.ts
// R9 정적 검사 도우미: 아이 화면 컴포넌트 모듈(.tsx)의 JSX 에서 「보이는 글」로 그려질 한국어를 찾는다.
// 보이는 글 = JSX 글 마디 + JSX 자식 자리의 문자열·템플릿(조건식·논리식 안 포함) + placeholder·title 속성 값.
// 화면 읽기 전용 칸(className 에 kids-sr · sr-only · pc-sr, 또는 hidden 속성) 안은 보이지 않으므로 뺀다. aria-* 는 화면 읽기 이름이라 이 도우미는 세지 않는다.
// 찾은 자리마다 파일 안 최상위 선언 이름(함수·상수)을 붙인다 — 한 파일 안에서 보호자 화면 함수만 허용 목록에 올릴 수 있게.
// 한계: JSX 밖 상수(배열·문구 함수)에서 오는 글은 여기서 못 본다 — 그 화면은 렌더 검사(child-surface-no-korean.test)가 맡는다.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

export const HANGUL = /[가-힣ㄱ-ㆎ]/
const HIDDEN_CLASS = /(^|\s)(kids-sr|sr-only|pc-sr)(\s|$)/
const VISIBLE_ATTRS = new Set(['placeholder', 'title'])

export interface KoreanHit { file: string; owner: string; line: number; text: string }

/** dir 아래 .tsx(테스트 폴더 제외)를 저장소 상대 경로(posix)로 */
export function componentFiles(dir: string): string[] {
  const out: string[] = []
  const walk = (at: string) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const full = path.join(at, entry.name)
      if (entry.isDirectory()) { if (entry.name !== '__tests__') walk(full) }
      else if (entry.name.endsWith('.tsx')) out.push(full)
    }
  }
  walk(dir)
  return out.sort()
}

function attrText(attr: ts.JsxAttribute): string | null {
  const init = attr.initializer
  if (!init) return ''
  if (ts.isStringLiteral(init)) return init.text
  if (ts.isJsxExpression(init) && init.expression) {
    const e = init.expression
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text
    if (ts.isTemplateExpression(e)) return e.head.text + e.templateSpans.map(span => span.literal.text).join(' ')
    if (e.kind === ts.SyntaxKind.TrueKeyword) return ''
  }
  return null
}

function hiddenElement(el: ts.JsxOpeningElement | ts.JsxSelfClosingElement): boolean {
  for (const prop of el.attributes.properties) {
    if (!ts.isJsxAttribute(prop)) continue
    const name = prop.name.getText()
    if (name === 'hidden' && attrText(prop) === '') return true
    if (name === 'className') { const value = attrText(prop); if (value && HIDDEN_CLASS.test(value)) return true }
  }
  return false
}

/** 이 마디를 감싼 JSX 요소 중 화면 읽기 전용(숨김) 칸이 있나 */
function insideHidden(node: ts.Node): boolean {
  for (let at: ts.Node | undefined = node.parent; at; at = at.parent) {
    if (ts.isJsxElement(at) && hiddenElement(at.openingElement)) return true
    if (ts.isJsxSelfClosingElement(at) && hiddenElement(at)) return true
  }
  return false
}

/** 문자열이 JSX 자식 자리(보이는 글)로 들어가는가 — 속성·함수 인자 안이면 아니다(placeholder·title 은 예외) */
function jsxChildPlace(node: ts.Node): 'child' | 'attr' | null {
  for (let at: ts.Node = node; at.parent; at = at.parent) {
    const parent = at.parent
    if (ts.isJsxExpression(parent)) {
      const holder = parent.parent
      if (ts.isJsxElement(holder) || ts.isJsxFragment(holder)) return 'child'
      if (ts.isJsxAttribute(holder)) return VISIBLE_ATTRS.has(holder.name.getText()) ? 'attr' : null
      return null
    }
    // 조건식·논리식·괄호·템플릿 안에서는 계속 올라간다. 그 밖(함수 호출·화살표·객체 등)은 보이는 글이 아니라고 본다.
    if (!(ts.isConditionalExpression(parent) || ts.isBinaryExpression(parent) || ts.isParenthesizedExpression(parent) || ts.isTemplateSpan(parent) || ts.isTemplateExpression(parent) || ts.isAsExpression(parent))) return null
  }
  return null
}

function ownerOf(node: ts.Node): string {
  let at: ts.Node = node
  while (at.parent && !ts.isSourceFile(at.parent)) at = at.parent
  if (ts.isFunctionDeclaration(at) && at.name) return at.name.text
  if (ts.isVariableStatement(at)) return at.declarationList.declarations.map(d => d.name.getText()).join(',')
  if (ts.isClassDeclaration(at) && at.name) return at.name.text
  return '(module)'
}

export interface KoreanLiteral { owner: string; line: number; prop: string | null; text: string }

/** 한 파일의 한국어 글(주석 제외 — 문자열·템플릿·JSX 글 전부). prop = 객체 속성 값이면 그 속성 이름(예: Phrase 의 ko) */
export function koreanLiteralsIn(file: string): KoreanLiteral[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const out: KoreanLiteral[] = []
  const visit = (node: ts.Node) => {
    let text: string | null = null
    if (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) text = node.text
    else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) text = node.text
    if (text !== null && HANGUL.test(text)) {
      // 템플릿 조각은 템플릿 식 전체가 속성 값인지 본다(머리 → 식, 가운데·끝 → 칸 → 식)
      const holder = ts.isTemplateHead(node) ? node.parent : ts.isTemplateMiddle(node) || ts.isTemplateTail(node) ? node.parent.parent : node
      const parent = holder.parent
      out.push({
        owner: ownerOf(node),
        line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
        prop: parent && ts.isPropertyAssignment(parent) ? parent.name.getText(source) : null,
        text: text.trim().slice(0, 80),
      })
    }
    node.forEachChild(visit)
  }
  visit(source)
  return out
}

/** 한 파일의 보이는 한국어 자리 */
export function visibleKoreanIn(file: string, repoRoot: string): KoreanHit[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const rel = path.relative(repoRoot, file).split(path.sep).join('/')
  const hits: KoreanHit[] = []
  const add = (node: ts.Node, text: string) => {
    if (!HANGUL.test(text) || insideHidden(node)) return
    hits.push({ file: rel, owner: ownerOf(node), line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, text: text.trim().slice(0, 80) })
  }
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) add(node, node.text)
    else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (ts.isJsxAttribute(node.parent)) { if (VISIBLE_ATTRS.has(node.parent.name.getText())) add(node, node.text) }
      else if (jsxChildPlace(node)) add(node, node.text)
    } else if (ts.isTemplateExpression(node)) {
      if (jsxChildPlace(node)) add(node, node.head.text + node.templateSpans.map(span => span.literal.text).join(' '))
    }
    node.forEachChild(visit)
  }
  visit(source)
  return hits
}

const A11Y_ATTRS = new Set(['aria-label', 'aria-description', 'aria-valuetext', 'alt'])

/** 이 마디가 들어가는 JSX 속성 이름(조건식·템플릿 안까지 올라가 본다) — 화살표 함수·호출 안이면 null */
function attrOwner(node: ts.Node): string | null {
  for (let at: ts.Node = node; at.parent; at = at.parent) {
    const parent = at.parent
    if (ts.isJsxAttribute(parent)) return parent.name.getText()
    if (ts.isJsxExpression(parent)) { const holder = parent.parent; return ts.isJsxAttribute(holder) ? holder.name.getText() : null }
    if (!(ts.isConditionalExpression(parent) || ts.isBinaryExpression(parent) || ts.isParenthesizedExpression(parent) || ts.isTemplateSpan(parent) || ts.isTemplateExpression(parent) || ts.isAsExpression(parent))) return null
  }
  return null
}

/**
 * 화면 읽기로만 들리는 한국어 — aria-label · aria-description · aria-valuetext · alt 값과 화면 읽기 전용 칸(kids-sr · sr-only · pc-sr) 안의 글.
 * 보이는 글 검사(visibleKoreanIn)는 숨김 칸을 빼므로, 「영어는 aria-hidden · 한국어는 kids-sr」로 바꿔 끼운 이름은 이 검사가 잡는다.
 */
export function a11yKoreanIn(file: string, repoRoot: string): KoreanHit[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const rel = path.relative(repoRoot, file).split(path.sep).join('/')
  const hits: KoreanHit[] = []
  const add = (node: ts.Node, text: string, where: string) => {
    if (HANGUL.test(text)) hits.push({ file: rel, owner: ownerOf(node), line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, text: `${where}: ${text.trim().slice(0, 80)}` })
  }
  const visit = (node: ts.Node) => {
    let text: string | null = null
    if (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) text = node.text
    if (text !== null && HANGUL.test(text)) {
      const holder = ts.isTemplateHead(node) ? node.parent : ts.isTemplateMiddle(node) || ts.isTemplateTail(node) ? node.parent.parent : node
      const attr = attrOwner(holder)
      if (attr && A11Y_ATTRS.has(attr)) add(node, text, attr)
      else if (insideHidden(node) && (ts.isJsxText(node) || jsxChildPlace(holder))) add(node, text, 'sr-only')
    }
    node.forEachChild(visit)
  }
  visit(source)
  return hits
}

/** 남은 날 · 마감 · 다음 보상까지 남은 수를 아이에게 말하는 문구(문자열·템플릿·JSX 글 — 주석 제외) */
export const GAP_PATTERNS: readonly RegExp[] = [
  /\d*\s*일\s*남(았|음|은)/, /오늘까지/, /마지막 날이에요/, /일 더 놀/, /번 더 (놀면|하면|하고)/, /개 더 모으/, /더 모으면/, /종 더 모으/, /남은 \S*\s*(걸음|카드|장)/, /\d*개 남음/, /\d+\s*개 더$/, /개 더 (기억|채우|놓)/, /\d+\s*번 더 놀/,
  /days? left/i, /\bleft to go\b/i, /\bmore to (go|unlock|open)\b/i,
]

/** 파일 안 글(주석 제외)에서 GAP_PATTERNS 에 걸리는 것 — 템플릿은 조각을 이어 ${} 자리를 숫자 0 으로 본다 */
export function gapTextIn(file: string): { line: number; text: string }[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const out: { line: number; text: string }[] = []
  const visit = (node: ts.Node) => {
    let text: string | null = null
    if (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) text = node.text
    else if (ts.isTemplateExpression(node)) text = node.head.text + node.templateSpans.map(span => `0${span.literal.text}`).join('')
    if (text !== null && GAP_PATTERNS.some(pattern => pattern.test(text!))) out.push({ line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, text: text.trim().slice(0, 80) })
    node.forEachChild(visit)
  }
  visit(source)
  return out
}

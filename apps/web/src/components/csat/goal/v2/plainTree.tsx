// apps/web/src/components/csat/goal/v2/plainTree.tsx
//
// 새 화면(screenV2)에서 옛 컴포넌트의 글자를 쉬운 말로 — 그린 결과의 글자(자식 문자열 · aria-label)만 plainText 로 바꾼다.
// 꺼짐(plainOn false)이면 그린 결과를 그대로 돌려준다(글자 불변). 하위 컴포넌트 안쪽 글자는 그 컴포넌트가 그릴 때라 닿지 않는다.
import { Children, cloneElement, createContext, isValidElement, useContext, type ComponentType, type ReactNode } from 'react'

import { plainText } from '@/lib/csat/map/v5/plain-words'

export function plainTree(node: ReactNode, on: boolean): ReactNode {
  if (!on) return node
  if (typeof node === 'string') return plainText(node)
  if (Array.isArray(node)) return node.map((n) => plainTree(n, on))
  if (!isValidElement(node)) return node
  const props = node.props as { children?: ReactNode; 'aria-label'?: unknown }
  const next: Record<string, unknown> = {}
  if (typeof props['aria-label'] === 'string') next['aria-label'] = plainText(props['aria-label'])
  if (props.children !== undefined) {
    const kids = Children.toArray(props.children).length === 1 && !Array.isArray(props.children) ? plainTree(props.children, on) : Children.map(props.children, (c) => plainTree(c, on))
    return cloneElement(node, next, kids)
  }
  return Object.keys(next).length ? cloneElement(node, next) : node
}

/** 화면 전체의 쉬운 말 켜짐 — 안쪽 컴포넌트는 prop 없이 이것을 읽는다 */
export const PlainContext = createContext(false)

/** 옛 컴포넌트를 감싼다 — plainOn(없으면 PlainContext)이 켜지면 그린 결과의 글자를 쉬운 말로 */
export function withPlain<P extends object>(Comp: (p: P) => ReactNode): ComponentType<P & { plainOn?: boolean }> {
  const Wrapped = ({ plainOn, ...rest }: P & { plainOn?: boolean }) => {
    const ctx = useContext(PlainContext)
    return <>{plainTree(Comp(rest as P), plainOn ?? ctx)}</>
  }
  Wrapped.displayName = `Plain(${Comp.name})`
  return Wrapped
}

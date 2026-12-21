import type { ReactNode } from "react"
import { Link, useMatch } from "react-router"
import { useParentSection, type Section } from "../navSection"

type Props = { to: string; section: Section; end?: boolean; className?: string; "aria-label"?: string; children: ReactNode }

export function SectionLink({ to, section, end = false, className, children, ...rest }: Props) {
  const onPath = useMatch({ path: to, end }) !== null
  const parent = useParentSection()
  const current = onPath || parent === section
  return (
    <Link to={to} className={className} aria-current={current ? "page" : undefined} {...rest}>
      {children}
    </Link>
  )
}

import * as React from "react"

import { toTitleCase } from "@/lib/title-case"

/** Title-case plain string children; leave elements (icons, marks) alone. */
export function titleCaseChildren(children: React.ReactNode): React.ReactNode {
  if (typeof children === "string") return toTitleCase(children)
  if (typeof children === "number") return children
  if (Array.isArray(children)) {
    return children.map((child, i) => (
      <React.Fragment key={i}>{titleCaseChildren(child)}</React.Fragment>
    ))
  }
  return children
}

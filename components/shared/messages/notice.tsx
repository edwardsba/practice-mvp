"use client"

import type { ReactNode } from "react"

import { noticeAttentionLook, noticeProblemLook } from "@/lib/ui/message-look"

/**
 * Kind 3 (attention) and kind 4 (problem). Yellow or red box at the top of
 * what it is about. Never blocks. Kind 4 is only for a client who has opted out.
 */
export function Notice({
  tone,
  heading,
  items,
  children,
}: {
  tone: "attention" | "problem"
  heading?: string
  items?: ReactNode[]
  children?: ReactNode
}) {
  const look = tone === "problem" ? noticeProblemLook : noticeAttentionLook
  return (
    <div className={look}>
      {heading ? <p className="font-medium">{heading}</p> : null}
      {children}
      {items && items.length > 0 ? (
        <ul className={heading ? "mt-2 list-disc space-y-1 pl-5" : "list-disc space-y-1 pl-5"}>
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

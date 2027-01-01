"use client"

import { useRef } from "react"

import { useOnThisDevice } from "@/components/onboarding/hand-back"
import { clientThankYouContent } from "@/lib/assessments/client-form-copy"
import { useScrollToTopOnMount } from "@/lib/ui/use-scroll-to-top-on-mount"
import { titleWords } from "@/lib/ui/title-words"

/**
 * One universal thank-you screen for every client assessment (CP-5).
 * Shows practice name, "Thank you", "Your answers have been submitted.",
 * and "You can close this page now.", or to hand the device back when it is the practitioner's. Never mentions "your psychologist".
 */
export function ClientThankYou({ practiceName }: { practiceName: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useScrollToTopOnMount(headingRef)
  const copy = clientThankYouContent(practiceName, useOnThisDevice())
  return (
    <div className="flex min-h-full flex-1 items-center justify-center px-4 py-16">
      <div className="max-w-md space-y-2 text-center">
        {copy.practiceName ? (
          <p className="text-sm text-muted-foreground">{copy.practiceName}</p>
        ) : null}
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight outline-none"
        >
          {titleWords(copy.heading)}
        </h1>
        <p className="text-base">{copy.line1}</p>
        <p className="text-sm text-muted-foreground">{copy.line2}</p>
      </div>
    </div>
  )
}

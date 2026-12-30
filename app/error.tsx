"use client"

import { useEffect } from "react"

import { PageFailed } from "@/components/shared/page-message"
import { logError } from "@/lib/log-error"

export default function PageError({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => logError("A page couldn't load", error), [error])
  return <PageFailed onTryAgain={retry} />
}

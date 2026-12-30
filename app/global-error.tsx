"use client"

import "./globals.css"

import { useEffect } from "react"

import { PageFailed } from "@/components/shared/page-message"
import { logError } from "@/lib/log-error"

/** When even the page's outer frame failed, so it draws its own. */
export default function GlobalError({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => logError("The app couldn't load", error), [error])
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <PageFailed onTryAgain={retry} />
      </body>
    </html>
  )
}

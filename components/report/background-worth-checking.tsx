import { Link } from "@/components/shared/page-link"

import { Notice } from "@/components/shared/messages"
import type { BackgroundCheck } from "@/lib/client-background/checks"
import type {
  BackgroundReportOmission,
  BackgroundReportOmissionTarget,
} from "@/lib/reports/generate-background-report"
import { panelHref } from "@/lib/navigation/panel-url"

function hrefFor(clientId: string, target: BackgroundCheck["target"] | BackgroundReportOmissionTarget): string {
  if (target === "practitioner") return panelHref("/practitioner", "edit-practitioner")
  if (target === "interview") return `/clients/${clientId}/background/interview`
  return `/clients/${clientId}/background#check-${target}`
}

export function BackgroundWorthChecking({
  clientId,
  checks,
  omissions,
}: {
  clientId: string
  checks: BackgroundCheck[]
  omissions: BackgroundReportOmission[]
}) {
  const seen = new Set<string>()
  const items = [
    ...checks.map((check) => ({
      id: `check-${check.id}`,
      message: check.message,
      href: hrefFor(clientId, check.target),
    })),
    ...omissions.map((item) => ({
      id: `omitted-${item.id}`,
      message: item.message,
      href: hrefFor(clientId, item.target),
    })),
  ].filter((item) => {
    if (seen.has(item.message)) return false
    seen.add(item.message)
    return true
  })
  if (items.length === 0) return null

  return (
    <Notice
      tone="attention"
      heading={`Worth checking before finalising (${items.length})`}
      items={items.map((item) => (
        <Link key={item.id} href={item.href} className="underline">
          {item.message}
        </Link>
      ))}
    />
  )
}

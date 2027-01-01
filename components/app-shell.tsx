import { Link } from "@/components/shared/page-link"

import { AppNav } from "@/components/app-nav"
import { ClosedWhenHandedOver } from "@/components/shared/leaving"
import { PanelHost } from "@/components/shared/record-panel/panel-host"

/** The app's name, menu and grey page, down to the bottom of the screen. */
export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link
            href="/dashboard"
            className="shrink-0 text-sm font-semibold tracking-tight"
          >
            Practice MVP
          </Link>
          <AppNav />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  )
}

/** The frame, and the side panel the address asks for. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppFrame>{children}</AppFrame>
      <PanelHost />
      <ClosedWhenHandedOver />
    </>
  )
}

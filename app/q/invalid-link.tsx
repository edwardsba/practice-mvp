import { INVALID_LINK_MESSAGE } from "@/lib/assessments/client-form-shared"

export function InvalidLink() {
  return (
    <div className="flex min-h-full flex-1 items-center justify-center px-4 py-16">
      <p className="text-center text-lg text-muted-foreground">
        {INVALID_LINK_MESSAGE}
      </p>
    </div>
  )
}

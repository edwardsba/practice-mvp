"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { usePageMove } from "@/components/shared/leaving"

import { TextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SectionCard } from "@/components/shared/section-card"
import { createClient } from "@/lib/supabase/client"
import { SIGNING_IN, signInFailed } from "@/lib/ui/message-words"
import { SaveForm } from "@/components/shared/save-form"

export default function LoginPage() {
  const router = useRouter()
  const move = usePageMove()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setLoading(true)

    const supabase = createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    setLoading(false)

    if (signInError) {
      setError(signInFailed())
      return
    }

    move.saved("/dashboard")
    router.refresh()
  }

  return (
    <div className="flex min-h-full flex-1 items-center justify-center bg-muted/40 px-4 py-12">
      <div className="w-full max-w-md">
      <SectionCard title="Sign in">
<SaveForm onSubmit={handleSubmit} className="space-y-4">
            <TextField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={setEmail}
              placeholder="you@practice.com.au"
            />
            <TextField
              id="password"
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={setPassword}
            />
            <ButtonRow
              error={error}
              main={
                <Button kind="main" type="submit" disabled={loading} pending={loading} pendingWords={SIGNING_IN}>
                  Sign in
                </Button>
              }
            />
          </SaveForm>
</SectionCard>
      </div>
    </div>
  )
}
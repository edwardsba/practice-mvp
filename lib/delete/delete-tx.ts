import { db } from "@/lib/db"

export type DeleteTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type FoundRecord = {
  id: string
  practiceId: string
  clientId: string | null
  status?: string | null
  templateKey?: string | null
  professionalId?: string | null
  reportTypeName?: string | null
  previousVersionId?: string | null
}

export type FindInput = {
  id: string
  practiceId: string
  clientId?: string
}

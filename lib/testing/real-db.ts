/**
 * A real Postgres in memory, for selftests only (GU-10).
 * Runs the app's own code with no network, no login and no shared database.
 * Call startTestDb() before importing anything that reads "@/lib/db".
 */

import Module, { createRequire } from "node:module"

import { PGlite } from "@electric-sql/pglite"
import { citext } from "@electric-sql/pglite/contrib/citext"

import * as schema from "@/db/schema"

/** The signed-in practitioner the code under test sees. Set it in each test. */
export const testContext: Record<string, string> = {}

const recordedQueries: string[] = []

/** Queries the in-memory database has run, in order. */
export function getRecordedQueries(): string[] {
  return [...recordedQueries]
}

export function clearRecordedQueries(): void {
  recordedQueries.length = 0
}

type Load = (request: string, ...rest: unknown[]) => unknown
const loader = Module as unknown as { _load: Load }

function stubServerModules() {
  const load = loader._load
  loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
    if (request === "server-only") return {}
    if (request === "next/cache") return { revalidatePath() {}, revalidateTag() {} }
    if (request === "@/lib/auth") {
      return {
        requirePractitionerContext: async () => testContext,
        getPractitionerContext: async () => testContext,
      }
    }
    return load.call(this, request, ...rest)
  }
}

export async function startTestDb() {
  // Never let a selftest reach a real database.
  process.env.DATABASE_URL = "postgres://selftest:selftest@localhost:9/none"
  stubServerModules()

  const { generateDrizzleJson, generateMigration } = createRequire(import.meta.url)("drizzle-kit/api")
  const statements: string[] = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema)
  )
  const pg = new PGlite({ extensions: { citext } })
  await pg.exec("create extension if not exists citext;")
  await pg.exec(statements.join("\n"))

  // Same date text the pg driver hands to drizzle.
  const text = (value: string) => value
  const parsers = { 1082: text, 1114: text, 1184: text, 1186: text }
  const run = async (
    query: string | { text: string; values?: unknown[]; rowMode?: string },
    values?: unknown[]
  ) => {
    const q = typeof query === "string" ? { text: query } : query
    recordedQueries.push(q.text)
    const result = await pg.query(q.text, values ?? q.values ?? [], {
      rowMode: q.rowMode === "array" ? "array" : "object",
      parsers,
    })
    return { rows: result.rows, rowCount: result.affectedRows || result.rows.length, fields: result.fields }
  }

  // One connection. A transaction holds it until it ends, so code inside a
  // transaction that reads through db instead of tx waits forever and fails.
  let last: Promise<void> = Promise.resolve()
  const take = async () => {
    let release!: () => void
    const before = last
    last = new Promise<void>((resolve) => (release = resolve))
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([
      before,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Selftest: a query inside a transaction went through db, not tx")),
          5000
        )
      }),
    ])
    clearTimeout(timer)
    return release
  }
  class Pool {
    async query(query: string, values?: unknown[]) {
      const release = await take()
      try {
        return await run(query, values)
      } finally {
        release()
      }
    }
    async connect() {
      const release = await take()
      return { query: run, release }
    }
  }
  ;(globalThis as unknown as { pool: unknown }).pool = new Pool()
}

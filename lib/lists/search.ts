import "server-only"

import { sql, type SQL, type SQLWrapper } from "drizzle-orm"

/** What a list was asked for (LS-7): the words typed in its search, and how many rows. */
export type ListAsk = { search?: string; count?: number }

const EVERY_ROW = 2_147_483_647
export const rowsAsked = (ask: ListAsk | undefined) => ask?.count ?? EVERY_ROW

/** How many rows there are in all, beside each row that is sent. */
export const rowsInAll = sql<number>`(count(*) over())::int`.as("rows_in_all")

export function totalOf(rows: { rowsInAll: number }[]): number {
  return rows[0]?.rowsInAll ?? 0
}

// The same letters `matchesSearch` treats as one in the pickers: accents and curly apostrophes.
const ACCENTED = "àáâãäåāăąçćčďèéêëēęěìíîïīłñńňòóôõöøōřśšşťùúûüūůýÿžźż‘’"
const PLAIN = "aaaaaaaaacccdeeeeeeeiiiiilnnnooooooorssstuuuuuuyyzzz''"

const plainColumn = (text: SQL) => sql`translate(lower(${text}), ${ACCENTED}, ${PLAIN})`
const plainWord = (word: string) =>
  [...word.toLowerCase()].map((letter) => PLAIN[ACCENTED.indexOf(letter)] ?? letter).join("")

/** Every word typed is somewhere in these columns, in any order. Nothing typed matches everything. */
export function searchIn(search: string | undefined, ...columns: SQLWrapper[]): SQL | undefined {
  const words = (search ?? "").normalize("NFC").trim().slice(0, 100).split(/\s+/).filter(Boolean)
  if (words.length === 0) return undefined
  const text = plainColumn(sql`concat_ws(' ', ${sql.join(columns, sql`, `)})`)
  return sql.join(
    words.map((word) => sql`${text} like ${`%${plainWord(word).replace(/[\\%_]/g, "\\$&")}%`}`),
    sql` and `
  )
}

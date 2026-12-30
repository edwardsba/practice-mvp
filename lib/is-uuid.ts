const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** An id from a web address or a form, before it goes near the database. */
export const isUuid = (value: string | null | undefined): value is string => Boolean(value && UUID.test(value))

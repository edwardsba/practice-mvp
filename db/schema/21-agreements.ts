import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import { clients, practices } from "./01-core"
import { assessmentInstances } from "./03-assessment-instances"

/**
 * Immutable agreement text versions per practice.
 * RLS is enabled with no policies (deny by default).
 */
export const agreementVersions = pgTable(
  "agreement_versions",
  {
    agreementVersionId: uuid("agreement_version_id").primaryKey().defaultRandom(),
    practiceId: uuid("practice_id")
      .notNull()
      .references(() => practices.practiceId),
    versionNumber: integer("version_number").notNull(),
    title: text("title").notNull(),
    bodyJson: jsonb("body_json").notNull(),
    bodySha256: text("body_sha256").notNull(),
    isDraft: boolean("is_draft").notNull().default(true),
    isCurrent: boolean("is_current").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("agreement_versions_practice_version_uidx").on(
      table.practiceId,
      table.versionNumber
    ),
  ]
)

/**
 * One acceptance per link submit. Survives assessment_instance deletes
 * (assessment_instance_id ON DELETE SET NULL).
 * RLS is enabled with no policies (deny by default).
 */
export const agreementAcceptances = pgTable("agreement_acceptances", {
  agreementAcceptanceId: uuid("agreement_acceptance_id")
    .primaryKey()
    .defaultRandom(),
  practiceId: uuid("practice_id")
    .notNull()
    .references(() => practices.practiceId),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.clientId),
  agreementVersionId: uuid("agreement_version_id")
    .notNull()
    .references(() => agreementVersions.agreementVersionId),
  assessmentInstanceId: uuid("assessment_instance_id").references(
    () => assessmentInstances.assessmentInstanceId,
    { onDelete: "set null" }
  ),
  acceptedName: text("accepted_name").notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull(),
  bodySha256: text("body_sha256").notNull(),
  pdfStoragePath: text("pdf_storage_path"),
  pdfSha256: text("pdf_sha256"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})

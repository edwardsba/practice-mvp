/** `assessment_results.structured_score_json` of NETSCID5 and NETSCID5_PD: what the report prints. */

/** One line of the report's table, in its own words and order. */
export type NetscidItem = {
  /** The interview's own number: A1, F2, PD4. */
  reference: string
  /** The disorder or part of the interview it belongs to, such as "Panic Disorder". */
  section: string
  question: string
  /** Threshold, Subthreshold, Absent, Present, Yes, No, True, False, or what was typed. */
  rating: string
  /** The interviewer's note on the item. */
  note: string | null
}

export type NetscidDiagnosis = {
  label: string
  /** As printed under the diagnosis, such as "Current In Past Month". */
  specifier: string | null
  /** The current code. The interview report prints the older ones. */
  icd10Code: string | null
}

export type NetscidStoredData = {
  diagnoses: NetscidDiagnosis[]
  items: NetscidItem[]
  /** Personality interview: below the threshold, with features the interviewer marked as significant. */
  significantFeatures: string[]
  /** The notes for the whole interview. */
  notes: string | null
}

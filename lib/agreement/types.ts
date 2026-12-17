export type AgreementRun = { text: string; bold?: boolean }
export type AgreementBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; runs: AgreementRun[] }
  | { type: "list"; items: AgreementRun[][] }

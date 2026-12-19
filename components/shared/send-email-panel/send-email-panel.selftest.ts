/**
 * DB-free: communication panel honours optional initialTemplateKey (PN-7, IN.4b).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { pickInitialCommunicationTemplate } from "@/components/shared/send-email-panel/initial-template"

const options = [
  {
    emailTemplateId: "tpl-assessment",
    name: "Send assessment",
    templateKey: "send_assessment",
  },
  {
    emailTemplateId: "tpl-adhoc",
    name: "Ad hoc",
    templateKey: "ad_hoc",
  },
  {
    emailTemplateId: "tpl-background",
    name: "Background questionnaire",
    templateKey: "background_questionnaire",
  },
]

{
  const picked = pickInitialCommunicationTemplate(options)
  assert.equal(picked?.emailTemplateId, "tpl-assessment")
  console.log("ok — without initialTemplateKey, send_assessment is chosen")
}

{
  const picked = pickInitialCommunicationTemplate(
    options,
    "background_questionnaire"
  )
  assert.equal(picked?.emailTemplateId, "tpl-background")
  console.log("ok — initialTemplateKey selects that template on open")
}

{
  const picked = pickInitialCommunicationTemplate(options, "missing_key")
  assert.equal(picked?.emailTemplateId, "tpl-assessment")
  console.log(
    "ok — unknown initialTemplateKey falls back to the usual default"
  )
}

{
  const panel = readFileSync(
    join(import.meta.dirname, "send-email-panel.tsx"),
    "utf8"
  )
  assert.match(panel, /initialTemplateKey/)
  const kinds = readFileSync(join(import.meta.dirname, "send-kinds.tsx"), "utf8")
  assert.match(kinds, /pickInitialCommunicationTemplate\(/)
  assert.match(kinds, /data\.initialTemplateKey/)
  console.log("ok — communication kind load uses initialTemplateKey")
}

{
  const kinds = readFileSync(join(import.meta.dirname, "send-kinds.tsx"), "utf8")
  assert.match(kinds, /WELCOME_SEND_ASSESSMENT_CODES/)
  assert.match(
    kinds,
    /createQuestionnaireLink\(data, \[\.\.\.WELCOME_SEND_ASSESSMENT_CODES\]\)/
  )
  console.log("ok — welcome send requests the INTAKE battery codes")
}

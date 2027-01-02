/**
 * Round TB.1 name/template/instructions values for seed and generate scripts.
 * Matches migration 0105 / Ben's sheet. Keep in sync with the migration.
 */

export type Tb1AssessmentTemplate =
  | "questionnaire"
  | "practitioner_assessment"
  | "client_form"
  | "imported"

export type Tb1AssessmentNameRow = {
  template: Tb1AssessmentTemplate
  nickname: string
  clientFacingName: string | null
  formalName: string
  instructions: string | null
}

const PHQ9_STYLE =
  "Over the last 2 weeks, how often have you been bothered by any of the following problems?"

export const TB1_NAMES_BY_CODE: Record<string, Tb1AssessmentNameRow> = {
  GAD7: {
    template: "questionnaire",
    nickname: "GAD-7",
    clientFacingName: "Anxiety",
    formalName: "Generalised Anxiety Disorder 7-item (GAD-7)",
    instructions: PHQ9_STYLE,
  },
  PHQ9: {
    template: "questionnaire",
    nickname: "PHQ-9",
    clientFacingName: "Mood",
    formalName: "Patient Health Questionnaire-9 (PHQ-9)",
    instructions: PHQ9_STYLE,
  },
  DASS21: {
    template: "questionnaire",
    nickname: "DASS-21",
    clientFacingName: "Mood, worry and stress",
    formalName: "Depression Anxiety Stress Scales - 21 Item (DASS-21)",
    instructions:
      "Please select the statement that best applied to you over the past week.",
  },
  PCL5: {
    template: "questionnaire",
    nickname: "PTSD PCL-5",
    clientFacingName: "Upsetting experiences",
    formalName: "PTSD Checklist for DSM-5 (PCL-5)",
    instructions:
      "Below is a list of problems that people sometimes have in response to a very stressful experience. In the past month, how much were you bothered by:",
  },
  PC_PTSD5: {
    template: "questionnaire",
    nickname: "PC PTSD DSM5",
    clientFacingName: "Upsetting experiences",
    formalName: "Primary Care PTSD Screen for DSM-5 (PC-PTSD-5)",
    instructions: "Please answer the following questions as honestly as you can.",
  },
  ASSIST: {
    template: "questionnaire",
    nickname: "ASSIST",
    clientFacingName: "Alcohol and other drugs",
    formalName:
      "Alcohol, Smoking and Substance Involvement Screening Test (ASSIST)",
    instructions: PHQ9_STYLE,
  },
  SUBSTANCE_USE_L2: {
    template: "questionnaire",
    nickname: "APA L2 NIDA ASSIST",
    clientFacingName: "Substance use",
    formalName:
      "DSM-5-TR Level 2 Substance Use - Adult (adapted NIDA-Modified ASSIST Q1)",
    instructions:
      "Please select how often you have used these medicines and/or substances during the past 2 weeks.",
  },
  ASQ: {
    template: "questionnaire",
    nickname: "ASQ",
    clientFacingName: null,
    formalName: "Ask Suicide-Screening Questions (ASQ)",
    instructions: null,
  },
  ASRM: {
    template: "questionnaire",
    nickname: "APA L2 ASRM",
    clientFacingName: "High moods",
    formalName: "Altman Self-Rating Mania Scale (ASRM)",
    instructions:
      "Choose the one statement in each group that best describes the way you have been feeling for the past week.",
  },
  ASRS_PART_A: {
    template: "questionnaire",
    nickname: "ADHD ASRS A",
    clientFacingName: "Attention and focus",
    formalName: "Adult ADHD Self-Report Scale v1.1, Part A (ASRS)",
    instructions:
      "Please select the answer that best describes how you have felt and conducted yourself in the past 6 months.",
  },
  ASRS_PART_B: {
    template: "questionnaire",
    nickname: "ADHD ASRS B",
    clientFacingName: "Attention and focus, part 2",
    formalName: "Adult ADHD Self-Report Scale v1.1, Part B (ASRS)",
    instructions:
      "Please select the answer that best describes how you have felt and conducted yourself in the past 6 months.",
  },
  DES_B: {
    template: "questionnaire",
    nickname: "APA L2 DES-B",
    clientFacingName: "Feeling disconnected",
    formalName:
      "Severity of Dissociative Symptoms - Adult (Brief Dissociative Experiences Scale, DES-B - Modified)",
    instructions:
      "Please select how often any of these things were true for you in the past 7 days.",
  },
  LEVEL1_XC: {
    template: "questionnaire",
    nickname: "APA DSM5 L1",
    clientFacingName: "How you've been",
    formalName: "DSM-5-TR Level 1 Cross-Cutting Symptom Measure - Adult",
    instructions:
      "During the past 2 weeks, how often have you been bothered by any of the following problems?",
  },
  PHQ15: {
    template: "questionnaire",
    nickname: "APA L2 PHQ15",
    clientFacingName: "Physical symptoms",
    formalName: "DSM-5-TR Level 2 Somatic Symptom - Adult (PHQ-15, adapted)",
    instructions:
      "Please select how often you have been bothered by any of these symptoms during the past 7 days.",
  },
  SPECIFIC_DISORDER_SELECTOR: {
    template: "questionnaire",
    nickname: "APA L2 Anxiety Screen",
    clientFacingName: "Worries and fears",
    formalName: "Specific Disorder Selector Assessment",
    instructions: PHQ9_STYLE,
  },
  PANIC_DISORDER: {
    template: "questionnaire",
    nickname: "APA L2 Panic",
    clientFacingName: "Panic",
    formalName: "DSM-5-TR Severity Measure for Panic Disorder - Adult",
    instructions: "During the past 7 days, I have…",
  },
  AGORAPHOBIA: {
    template: "questionnaire",
    nickname: "APA L2 Agoraphobia",
    clientFacingName: "Places and situations",
    formalName: "DSM-5-TR Severity Measure for Agoraphobia - Adult",
    instructions: "During the past 7 days, I have…",
  },
  SOCIAL_ANXIETY: {
    template: "questionnaire",
    nickname: "APA L2 Social",
    clientFacingName: "Social situations",
    formalName:
      "DSM-5-TR Severity Measure for Social Anxiety Disorder (Social Phobia) - Adult",
    instructions: "During the past 7 days, I have…",
  },
  SEPARATION_ANXIETY: {
    template: "questionnaire",
    nickname: "APA L2 Separation",
    clientFacingName: "Being apart from others",
    formalName: "DSM-5-TR Severity Measure for Separation Anxiety Disorder - Adult",
    instructions: "During the past 7 days, I have…",
  },
  SPECIFIC_PHOBIA: {
    template: "questionnaire",
    nickname: "APA L2 Phobia",
    clientFacingName: "Specific fears",
    formalName: "DSM-5-TR Severity Measure for Specific Phobia - Adult",
    instructions:
      "Please select the statement that best applied to you over the past 7 days.",
  },
  SCI: {
    template: "questionnaire",
    nickname: "APA L2 SCI",
    clientFacingName: "Sleep",
    formalName: "Sleep Condition Indicator (SCI)",
    instructions: "Thinking about a typical night in the last month …",
  },
  PID5_FBF: {
    template: "questionnaire",
    nickname: "PID-5-FBF",
    clientFacingName: "How you tend to be",
    formalName:
      "Personality Inventory for DSM-5 - Faceted Brief Form (PID-5-FBF)",
    instructions:
      "This is a list of things different people might say about themselves. We are interested in how you would describe yourself. There are no right or wrong answers, so you can describe yourself as honestly as possible. Please take your time and read each statement carefully, selecting the response that best describes you.",
  },
  STRESSORS: {
    template: "questionnaire",
    nickname: "Stressors",
    clientFacingName: "Things causing you stress",
    formalName: "Stressors",
    instructions:
      'These questions are about what might be causing you stress at the moment. Nothing is required — you can skip any question, and for anything sensitive you can choose "I\'d rather talk about it in person".',
  },
  PSF: {
    template: "questionnaire",
    nickname: "PSF",
    clientFacingName: "Session feedback",
    formalName: "Post-Session Feedback",
    instructions:
      "As a result of this session... Please choose the answer that best describes you.",
  },
  BTP: {
    template: "questionnaire",
    nickname: "BTP",
    clientFacingName: "Your progress",
    formalName: "Behavioural Targets Progress",
    instructions:
      "Over the past 2 weeks, how frequently did you practice your target behaviour, and how effective was it?",
  },
  LRAMP: {
    template: "practitioner_assessment",
    nickname: "LRAMP",
    clientFacingName: null,
    formalName: "Linehan Risk Assessment and Management Protocol (LRAMP)",
    instructions: null,
  },
  mse: {
    template: "practitioner_assessment",
    nickname: "MSE",
    clientFacingName: null,
    formalName: "Mental Status Examination",
    instructions: null,
  },
  BACKGROUND_SR: {
    template: "client_form",
    nickname: "Background SR",
    clientFacingName: "About you",
    formalName: "Background questionnaire (client self-report)",
    instructions:
      'Please tell us a bit about yourself. Nothing is required — you can skip any question, and for anything sensitive you can choose "I\'d rather talk about it in person".',
  },
  SAGE_SR_BACKGROUND: {
    template: "imported",
    nickname: "SAGE-SR Background",
    clientFacingName: null,
    formalName: "SAGE-SR Background",
    instructions: null,
  },
  SAGE_SR_CORE: {
    template: "imported",
    nickname: "SAGE-SR Core",
    clientFacingName: null,
    formalName: "SAGE-SR Core",
    instructions: null,
  },
  SAGE_SR_PERSONALITY: {
    template: "imported",
    nickname: "SAGE-SR Personality",
    clientFacingName: null,
    formalName: "SAGE-SR Personality",
    instructions: null,
  },
  NETSCID5: {
    template: "imported",
    nickname: "NetSCID-5",
    clientFacingName: null,
    formalName: "Structured Clinical Interview for DSM-5",
    instructions: null,
  },
  NETSCID5_PD: {
    template: "imported",
    nickname: "NetSCID-5 PD",
    clientFacingName: null,
    formalName: "Structured Clinical Interview for DSM-5 Personality Disorders",
    instructions: null,
  },
}

/** Fields for Drizzle inserts of assessment definition names. */
export function tb1SeedDefinitionFields(assessmentCode: string) {
  const row = TB1_NAMES_BY_CODE[assessmentCode]
  if (!row) {
    throw new Error(`TB.1: no name row for assessment code ${assessmentCode}`)
  }
  return {
    template: row.template,
    formalName: row.formalName,
    nickname: row.nickname,
    clientFacingName: row.clientFacingName,
    instructions: row.instructions,
  }
}

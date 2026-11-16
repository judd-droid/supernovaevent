// The survey variants an event can use. Each event picks one in admin; the
// device shows that variant's form. Add a variant here, then give it a form in
// src/components and an entry in FORMS (src/app/page.tsx).

export const SURVEYS = [
  { id: "fws-2026-10", label: "Financial Wellness Survey (Oct 2026)" },
  { id: "career-2026-11", label: "Career Survey (Job Fair)" },
] as const;

export type SurveyId = (typeof SURVEYS)[number]["id"];

export const DEFAULT_SURVEY: SurveyId = "fws-2026-10";

export const surveyLabel = (id: string | null | undefined) =>
  SURVEYS.find((s) => s.id === id)?.label ?? SURVEYS[0].label;

export const isSurvey = (id: unknown): id is SurveyId => SURVEYS.some((s) => s.id === id);

// The Career Survey is for recruitment (job fairs and the like). Its respondents
// are candidates, not clients, and are labeled that way wherever leads show.
export const CAREER_SURVEY: SurveyId = "career-2026-11";
export const isCandidateSurvey = (id: string | null | undefined) => !!id && id.startsWith("career");

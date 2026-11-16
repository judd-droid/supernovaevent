import type { ComponentType } from "react";
import { SurveyForm } from "@/components/SurveyForm";
import { CareerForm } from "@/components/CareerForm";
import type { SurveyId } from "@/lib/surveys";
import type { AnyAnswers, Contact } from "@/lib/survey";

export type FormProps = { onSubmit: (a: AnyAnswers, c: Contact, consent: boolean) => void };

// The form for each survey variant in src/lib/surveys.ts.
export const FORMS: Record<SurveyId, ComponentType<FormProps>> = {
  "fws-2026-10": SurveyForm,
  "career-2026-11": CareerForm,
};

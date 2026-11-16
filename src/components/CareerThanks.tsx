"use client";

import { wantsTalk, type CareerAnswers } from "@/lib/career";
import { firstName, type SurveyResponse } from "@/lib/survey";

// Shown after a Career Survey. A candidate who left details and wants the career
// talk is told what happens next and how to reach the advisor; everyone else is thanked.
export function CareerThanks({ response, advisorMobile, onNext }: {
  response: Pick<SurveyResponse, "answers" | "contact" | "consent" | "advisor" | "eventName">;
  advisorMobile: string;
  onNext?: () => void;
}) {
  const a = response.answers as CareerAnswers;
  const first = response.consent ? firstName(response.contact.name) : "";
  const invited = response.consent && wantsTalk(a);
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <h1 className="font-display text-3xl font-bold tracking-tight">Thank you{first ? `, ${first}` : ""}!</h1>
      <div className="mx-auto mt-3 h-1 w-12 rounded bg-accent" />
      {invited ? (
        <>
          <p className="mt-4 text-[17px] text-muted">
            {response.advisor} will send you the date, time and place of our next free career talk. We look forward
            to seeing you there!
          </p>
          {advisorMobile && (
            <p className="mt-4 text-[17px]">
              Questions before then? Reach {firstName(response.advisor)} at{" "}
              <a href={`tel:${advisorMobile.replace(/[\s-]/g, "")}`} className="font-semibold underline">{advisorMobile}</a>.
            </p>
          )}
        </>
      ) : (
        <p className="mt-4 text-[17px] text-muted">
          Your answers help us understand what people look for in a career.{response.eventName ? " Enjoy the rest of the event!" : ""}
        </p>
      )}
      {onNext && <button onClick={onNext} className="mt-10 h-12 rounded-lg bg-foreground px-8 font-medium text-white">New survey</button>}
    </div>
  );
}

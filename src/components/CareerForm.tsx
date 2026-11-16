"use client";

import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { PrivacyPopup } from "@/components/PrivacyNotice";
import { CAREER_PART1, CAREER_PART2, emptyCareerAnswers, type CareerAnswers, type CareerQuestion } from "@/lib/career";
import { emptyContact, type Contact } from "@/lib/survey";
import type { FormProps } from "@/lib/forms";

const CONSENT_NEEDED = "To leave your name or mobile, please tick the consent box at the bottom.";
const BOTH_NEEDED = "Please enter both your name and mobile number.";
const DETAILS_ERRORS = [CONSENT_NEEDED, BOTH_NEEDED];

// The Career Survey (Job Fair): one page, two columns on an iPad, laid out like
// the Financial Wellness Survey. Respondents are candidates.
export function CareerForm({ onSubmit }: FormProps) {
  const [a, setA] = useState<CareerAnswers>(emptyCareerAnswers);
  const [c, setC] = useState<Contact>(emptyContact);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [privacy, setPrivacy] = useState(false);

  const set = <K extends keyof CareerAnswers>(k: K, v: CareerAnswers[K]) => setA((x) => ({ ...x, [k]: v }));
  const toggle = (v: string) => setA((x) => ({ ...x, contactBy: x.contactBy.includes(v) ? x.contactBy.filter((y) => y !== v) : [...x.contactBy, v] }));
  const rank = (v: string) => setA((x) => {
    const r = x.ranked;
    return { ...x, ranked: r.includes(v) ? r.filter((y) => y !== v) : r.length < 3 ? [...r, v] : r };
  });

  const hasContact = !!(c.name.trim() || c.mobile.trim());
  const submit = () => {
    if (!a.status && !a.statusOther.trim()) return setError("Please answer question 1.");
    if (!a.ranked.length) return setError("Please choose at least what matters most to you in question 2.");
    if (!a.interest) return setError("Please answer question 6.");
    // Name and mobile go together: a respondent who leaves any details (or ticks consent) gives both.
    const anyDetail = hasContact || !!(c.gender || c.civilStatus || c.birthDate) || consent;
    if (anyDetail && !(c.name.trim() && c.mobile.trim())) return setError(BOTH_NEEDED);
    if (hasContact && !consent) return setError(CONSENT_NEEDED);
    if (c.mobile.trim() && !/^(\+?63|0)9\d{9}$/.test(c.mobile.replace(/[\s-]/g, ""))) return setError("Please check the mobile number (e.g. 0917 123 4567).");
    setError("");
    onSubmit(a, c, hasContact && consent);
  };

  const q = (x: CareerQuestion) => (
    <fieldset key={x.no} className="mt-5">
      <legend className="font-medium leading-snug">{x.no}. {x.text}</legend>
      {x.hint && <p className="mt-0.5 text-sm text-muted">{x.hint}</p>}
      <div className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {x.options.map((o) => {
          const rankNo = x.rank ? a.ranked.indexOf(o) + 1 : 0;
          const on = x.rank ? rankNo > 0 : x.multi ? a.contactBy.includes(o) : a[x.key] === o;
          const pick = () => {
            if (x.rank) return rank(o);
            if (x.multi) return toggle(o);
            const k = x.key as "status" | "time" | "education" | "considered" | "interest";
            set(k, on ? "" : o);
            if (k === "status" && !on) set("statusOther", "");
          };
          return (
            <button key={o} type="button" onClick={pick}
              className={`flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left ${on ? "bg-accent-soft" : "active:bg-background"}`}>
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center border text-sm font-semibold
                ${x.multi || x.rank ? "rounded-md" : "rounded-full"} ${on ? "border-accent bg-accent text-white" : "border-line bg-white"}`}>
                {x.rank ? (rankNo || "") : on && <Check size={14} strokeWidth={3} />}
              </span>
              <span className="leading-snug">{o}</span>
            </button>
          );
        })}
        {x.other && (
          <label className="flex min-h-12 items-center gap-3 px-3.5 py-2">
            <span className="text-muted">Other:</span>
            {/* Typing an "Other" answer replaces a ticked option, since question 1 takes one answer. */}
            <input value={a.statusOther} onChange={(e) => { set("statusOther", e.target.value); if (e.target.value) set("status", ""); }}
              className="h-10 flex-1 rounded-lg border border-line bg-white px-2" />
          </label>
        )}
      </div>
      {x.key === "contactBy" && (
        <label className="mt-2 block text-sm text-muted">Preferred day or time
          <input value={a.contactWhen} onChange={(e) => set("contactWhen", e.target.value)} placeholder="e.g. weekdays after 6 PM"
            className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-3 text-foreground" />
        </label>
      )}
    </fieldset>
  );

  const input = (label: string, k: keyof Contact, props: React.InputHTMLAttributes<HTMLInputElement> = {}, required = false) => (
    <label className="text-sm text-muted">{label}{required && <span className="text-accent"> *</span>}
      <input value={c[k]} onChange={(e) => setC((x) => ({ ...x, [k]: e.target.value }))} {...props}
        className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-3 text-foreground" />
    </label>
  );

  return (
    <div>
      <h1 className="font-display text-2xl font-bold tracking-tight md:text-3xl">Career Survey</h1>
      <div className="mt-2 h-1 w-12 rounded bg-accent" />
      <p className="mt-3 max-w-3xl text-[15px] text-muted">
        Good day! We are a team of professional financial advisors, and we&rsquo;re growing. We&rsquo;d like to know what
        you look for in a career. Your answers take about two minutes.
      </p>

      <div className="mt-2 grid gap-x-8 md:grid-cols-2">
        <section>
          <h2 className="mt-5 border-b border-line pb-1.5 font-display font-semibold">Part 1 · About you</h2>
          {CAREER_PART1.map(q)}
        </section>
        <section>
          <h2 className="mt-5 border-b border-line pb-1.5 font-display font-semibold">Part 2 · Your next step</h2>
          {CAREER_PART2.map(q)}
        </section>
      </div>

      <div className="mt-8 flex items-start gap-3 rounded-xl border border-accent-line bg-accent-soft px-4 py-3">
        <Sparkles size={22} className="mt-0.5 shrink-0 text-accent" />
        <div>
          <p className="font-display text-lg font-semibold leading-snug">Get invited to our next free career talk!</p>
          <p className="mt-0.5 text-[15px] leading-snug">
            Fill in your contact details and an advisor will send you the date, time and place.
          </p>
        </div>
      </div>
      <section className="mt-3 rounded-xl border border-line bg-surface p-4">
        <h2 className="font-display font-semibold">Your Details</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {input("Name", "name", { autoComplete: "name" }, true)}
          {input("Mobile number", "mobile", { inputMode: "tel", placeholder: "09xx xxx xxxx" }, true)}
          {input("Date of birth", "birthDate", { type: "date" })}
          <label className="text-sm text-muted">Gender
            <select value={c.gender} onChange={(e) => setC((x) => ({ ...x, gender: e.target.value }))}
              className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-2 text-foreground">
              <option value=""></option><option>Female</option><option>Male</option><option>Prefer not to say</option>
            </select>
          </label>
          <label className="text-sm text-muted">Civil status
            <select value={c.civilStatus} onChange={(e) => setC((x) => ({ ...x, civilStatus: e.target.value }))}
              className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-2 text-foreground">
              <option value=""></option><option>Single</option><option>Married</option><option>Separated</option><option>Widowed</option>
            </select>
          </label>
        </div>
        <div className={`mt-4 flex w-full items-start gap-3 rounded-lg border px-3 py-3 text-left text-sm ${consent ? "border-accent-line bg-accent-soft" : "border-line"}`}>
          <button type="button" onClick={() => setConsent((v) => !v)} role="checkbox" aria-checked={consent} aria-label="I agree to be contacted"
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${consent ? "border-accent bg-accent text-white" : "border-line bg-white"}`}>
            {consent && <Check size={13} strokeWidth={3} />}
          </button>
          <p>
            <span onClick={() => setConsent((v) => !v)} className="cursor-pointer">
              I agree that the financial advisor who gave me this survey may keep my details and contact me about career
              opportunities, as described in the{" "}
            </span>
            <button type="button" onClick={() => setPrivacy(true)} className="underline">privacy notice</button>.
          </p>
        </div>
        {privacy && <PrivacyPopup career onClose={() => setPrivacy(false)} />}
      </section>

      {error && (
        <div className="mt-4 flex items-center gap-3 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
          <p className="flex-1">
            {error}
            {DETAILS_ERRORS.includes(error) && " Or clear your details to submit without them (you won’t get a career talk invitation)."}
          </p>
          {DETAILS_ERRORS.includes(error) && (
            <button type="button" onClick={() => { setC(emptyContact()); setError(""); }}
              className="h-9 shrink-0 rounded-lg border border-accent-line bg-white px-4 font-medium text-accent">
              Clear Details
            </button>
          )}
        </div>
      )}
      <button onClick={submit} className="mt-4 h-14 w-full rounded-xl bg-accent font-display text-lg font-semibold text-white">Submit</button>
      <p className="mt-3 text-center text-sm text-muted">
        Thank you for your time. Your responses will be kept confidential.
      </p>
    </div>
  );
}

// The event report for a Career Survey event: how the booth did, which
// candidates to call first, and what candidates look for in a career.

import { CAREER_PART1, CAREER_PART2, CURIOUS, EXPERIENCED, FULL_TIME, INTERESTED, PART_TIME, VALUES, type CareerAnswers } from "@/lib/career";
import type { Contact } from "@/lib/survey";
import { age, CHANNEL_LABEL, hourLabel, hourOf, pct, short, type Count, type Reason } from "@/lib/stats";

export type CandidateRow = {
  id: string; advisor: string; created_at: string; reassigned_from: string | null;
  data: { source?: string; qr?: string; answers: CareerAnswers; contact: Contact; consent: boolean };
};
export type CandidateFollowUp = { row: CandidateRow; score: number; reasons: Reason[] };

// The points behind "Who to call first", for the (i) tooltip.
export const CANDIDATE_POINTS: Reason[] = [
  { text: "Said yes to the career talk", pts: 6 },
  { text: "Said maybe (wants the details first)", pts: 3 },
  { text: "Interested in financial advising, or has worked in insurance or finance", pts: 2 },
  { text: "Curious about financial advising", pts: 1 },
  { text: "Can give full-time or part-time", pts: 1 },
  { text: "Graduating this school year, or looking for work", pts: 1 },
  { text: "College graduate or postgraduate", pts: 1 },
];

const isYes = (a: CareerAnswers) => a.interest === "Yes";
const isMaybe = (a: CareerAnswers) => (a.interest ?? "").startsWith("Maybe");
const COLLEGE = ["College graduate", "Postgraduate"];
const READY_NOW = ["A student graduating this school year", "Looking for work"];
export const candidateContactable = (r: CandidateRow) => !!(r.data.consent && (r.data.contact.name || r.data.contact.mobile));
const channelOf = (r: CandidateRow): "device" | "booth" | "advisor" =>
  r.data.source !== "qr" ? "device" : r.data.qr === "advisor" ? "advisor" : "booth";

// Short answer labels for charts and the call list.
const CAREER_SHORT: Record<string, string> = {
  "A student graduating this school year": "Graduating student",
  "Self-employed or a business owner": "Self-employed or business owner",
  [PART_TIME]: "Part-time",
  [INTERESTED]: "Interested",
  [CURIOUS]: "Curious",
  [EXPERIENCED]: "Has worked in insurance or finance",
  "Maybe, send me the details first.": "Maybe",
};
export const cshort = (s: string) => CAREER_SHORT[s] ?? short(s);

const optionsOf = (key: string) => [...CAREER_PART1, ...CAREER_PART2].find((q) => q.key === key)?.options ?? [];
function single(rows: CandidateRow[], key: "status" | "time" | "education" | "considered" | "interest"): Count[] {
  return optionsOf(key).map((o) => ({ label: cshort(o), n: rows.filter((r) => r.data.answers[key] === o).length }));
}

// Why this candidate is worth an early call, strongest first.
function followUp(r: CandidateRow): CandidateFollowUp {
  const a = r.data.answers;
  const reasons: Reason[] = [];
  if (isYes(a)) reasons.push({ text: "Said yes to the career talk", pts: 6 });
  else if (isMaybe(a)) reasons.push({ text: "Wants the details first", pts: 3 });
  if (a.considered === INTERESTED) reasons.push({ text: "Interested in financial advising", pts: 2 });
  else if (a.considered === EXPERIENCED) reasons.push({ text: "Has worked in insurance or finance", pts: 2 });
  else if (a.considered === CURIOUS) reasons.push({ text: "Curious about financial advising", pts: 1 });
  if (a.time === FULL_TIME) reasons.push({ text: "Can go full-time", pts: 1 });
  else if (a.time === PART_TIME) reasons.push({ text: "Can go part-time", pts: 1 });
  if (READY_NOW.includes(a.status)) reasons.push({ text: cshort(a.status), pts: 1 });
  if (COLLEGE.includes(a.education)) reasons.push({ text: a.education, pts: 1 });
  return { row: r, score: reasons.reduce((s, x) => s + x.pts, 0), reasons };
}

export function candidateReport(rows: CandidateRow[], eventDate: Date) {
  const total = rows.length;
  const leads = rows.filter(candidateContactable);
  const yes = rows.filter((r) => isYes(r.data.answers));
  const maybe = rows.filter((r) => isMaybe(r.data.answers));
  const hot = leads.filter((r) => isYes(r.data.answers) || isMaybe(r.data.answers));

  const byAdvisor = [...new Set(rows.map((r) => r.advisor))].map((advisor) => {
    const mine = rows.filter((r) => r.advisor === advisor);
    return {
      advisor, surveys: mine.length, leads: mine.filter(candidateContactable).length,
      yes: mine.filter((r) => isYes(r.data.answers)).length, maybe: mine.filter((r) => isMaybe(r.data.answers)).length,
      moved: mine.filter((r) => r.reassigned_from).length,
    };
  }).sort((a, b) => b.surveys - a.surveys || b.leads - a.leads);

  const channels = (["device", "booth", "advisor"] as const).map((c) => {
    const mine = rows.filter((r) => channelOf(r) === c);
    return { key: c, label: CHANNEL_LABEL[c], surveys: mine.length, leads: mine.filter(candidateContactable).length, yes: mine.filter((r) => isYes(r.data.answers)).length };
  }).filter((c) => c.surveys);

  const hours = new Map<number, number>();
  rows.forEach((r) => hours.set(hourOf(r.created_at), (hours.get(hourOf(r.created_at)) ?? 0) + 1));
  const hourKeys = [...hours.keys()];
  const byHour: Count[] = hourKeys.length
    ? Array.from({ length: Math.max(...hourKeys) - Math.min(...hourKeys) + 1 }, (_, i) => Math.min(...hourKeys) + i)
      .map((h) => ({ label: hourLabel(h), n: hours.get(h) ?? 0 }))
    : [];

  // What matters most: how many put each value in their top 3, and first.
  const values = VALUES.map((v) => ({
    value: v,
    top3: rows.filter((r) => (r.data.answers.ranked ?? []).includes(v)).length,
    first: rows.filter((r) => (r.data.answers.ranked ?? [])[0] === v).length,
  })).sort((a, b) => b.top3 - a.top3 || b.first - a.first);

  const status = single(rows, "status");
  const otherStatus = rows.filter((r) => !r.data.answers.status && r.data.answers.statusOther).length;
  if (otherStatus) status.push({ label: "Other", n: otherStatus });

  const ages = rows.map((r) => age(r.data.contact.birthDate, eventDate)).filter((x): x is number => x !== null);
  const oldest = Math.max(25, ...ages);
  const ageBands: Count[] = [{ label: "Under 21", n: ages.filter((a) => a < 21).length }];
  for (let lo = 21; lo <= oldest; lo += 5) ageBands.push({ label: `${lo} to ${lo + 4}`, n: ages.filter((a) => a >= lo && a <= lo + 4).length });
  const tally = (key: "gender" | "civilStatus") => {
    const m = new Map<string, number>();
    rows.forEach((r) => { const v = r.data.contact[key]; if (v) m.set(v, (m.get(v) ?? 0) + 1); });
    return [...m].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n);
  };
  const contactBy = optionsOf("contactBy").map((o) => ({ label: cshort(o), n: leads.filter((r) => (r.data.answers.contactBy ?? []).includes(o)).length }));

  const follow = leads.map(followUp).filter((f) => f.score > 0)
    .sort((a, b) => b.score - a.score || a.row.created_at.localeCompare(b.row.created_at));

  const time = single(rows, "time");
  const considered = single(rows, "considered");

  // Takeaways in plain sentences
  const takeaways: string[] = [];
  if (total) {
    takeaways.push(`${total} surveys gave ${leads.length} candidates with contact details (${pct(leads.length, total)}%). ${yes.length} said yes to the career talk and ${maybe.length} want the details first.`);
    const top = byAdvisor[0];
    if (byAdvisor.length > 1 && top) takeaways.push(`${top.advisor} took the most surveys (${top.surveys}), with ${top.leads} candidates.`);
    const peak = [...byHour].sort((a, b) => b.n - a.n)[0];
    if (peak && byHour.length > 1) takeaways.push(`The busiest hour was ${peak.label}, with ${peak.n} surveys. Staff the next booth fully around that time.`);
    const v = values[0];
    if (v && v.top3) takeaways.push(`What candidates want most: ${v.value.toLowerCase()} (${v.top3} put it in their top 3, ${v.first} first). Lead the career talk invitation with it.`);
    const ft = time.find((t) => t.label === FULL_TIME)?.n ?? 0, pt = time.find((t) => t.label === "Part-time")?.n ?? 0;
    if (ft + pt) takeaways.push(`${ft} could give a new career full-time and ${pt} part-time.`);
    const open = considered.filter((c) => c.label !== "Not really").reduce((s, c) => s + c.n, 0);
    if (open) takeaways.push(`${open} (${pct(open, total)}%) are interested in or curious about financial advising, or have worked in insurance or finance.`);
  }

  return {
    total, leads: leads.length, yes: yes.length, maybe: maybe.length, hot: hot.length, takeaways,
    byAdvisor, channels, byHour, values, follow,
    interest: single(rows, "interest"), status, time, education: single(rows, "education"), considered, contactBy,
    ageBands, agesKnown: ages.length, gender: tally("gender"), civil: tally("civilStatus"),
  };
}

"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { channel, CHANNEL_LABEL, contactable, pct, POINTS, report, short, type StatRow } from "@/lib/stats";
import { isCandidateSurvey, surveyLabel } from "@/lib/surveys";
import { BAR, Bars, Card, Columns, PointsInfo, Tile } from "@/components/ReportParts";
import { CandidateReport } from "@/components/CandidateReport";
import type { CandidateRow } from "@/lib/candidate-stats";

type Ev = { id: string; name: string; date: string | null; venue: string; active: boolean; survey: string; leader: string | null };

export default function Stats({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [ev, setEv] = useState<Ev | null>(null);
  const [rows, setRows] = useState<StatRow[] | null>(null);
  const [error, setError] = useState("");
  const [allFollow, setAllFollow] = useState(false);
  // The summary for people outside the team (e.g. AIA Marketing): no respondent names or numbers.
  const [share, setShare] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/events").then((r) => r.json()),
      fetch(`/api/admin/responses?event=${encodeURIComponent(id)}`).then((r) => r.json()),
    ]).then(([e, r]) => {
      const found = (e.events ?? []).find((x: Ev) => x.id === id);
      if (!found) return setError(e.error ?? "Event not found.");
      setEv(found);
      setRows(r.responses ?? []);
      if (r.error) setError(r.error);
    }).catch(() => setError("Couldn't reach the server."));
  }, [id]);

  const candidates = !!ev && isCandidateSurvey(ev.survey);
  // A sales event can also hold Career Surveys (recruitment leads); they're counted
  // apart so the sales figures cover sales surveys only.
  const isCareer = (x: StatRow) => isCandidateSurvey((x.data as { survey?: string }).survey);
  const career = useMemo(() => (rows && ev && !isCandidateSurvey(ev.survey) ? rows.filter(isCareer) : []), [rows, ev]);
  const r = useMemo(() => (rows && ev && !isCandidateSurvey(ev.survey)
    ? report(rows.filter((x) => !isCareer(x)), ev.date ? new Date(`${ev.date}T12:00:00+08:00`) : new Date()) : null), [rows, ev]);

  if (error) return <main className="mx-auto max-w-5xl px-5 py-10"><p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">{error}</p></main>;
  if (!ev || !rows || (!r && !candidates)) return <main className="mx-auto max-w-5xl px-5 py-10 text-sm text-muted">Loading the report…</main>;

  const follow = r ? (allFollow ? r.follow : r.follow.slice(0, 15)) : [];

  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-16 pt-8 md:px-8 print:max-w-none print:p-0">
      <header className="flex items-center justify-between gap-3 print:hidden">
        <Link href="/admin" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-medium">
          <ArrowLeft size={15} /> Back to admin
        </Link>
        <div className="ml-auto flex rounded-full border border-line bg-surface p-0.5 text-sm" role="group" aria-label="Report version">
          <button onClick={() => setShare(false)} className={`h-8 rounded-full px-3 ${!share ? "bg-foreground font-medium text-white" : "text-muted"}`}>Full report</button>
          <button onClick={() => setShare(true)} className={`h-8 rounded-full px-3 ${share ? "bg-foreground font-medium text-white" : "text-muted"}`}>Summary to share</button>
        </div>
        <button onClick={() => window.print()} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-medium">
          <Printer size={15} /> Print or save as PDF
        </button>
      </header>

      {/* Printed letterhead: logo, report name and when it was printed. */}
      <div className="hidden items-center justify-between border-b border-line pb-3 print:flex">
        <img src="/supernova-logo.png" alt="Supernova" className="h-6 w-auto" />
        <div className="text-right text-[10px] leading-tight text-muted">
          <div className="font-medium text-foreground">{share ? "Event summary" : "Event report"}</div>
          <div>Printed {new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date())}</div>
        </div>
      </div>

      <h1 className="mt-6 font-display text-2xl font-bold tracking-tight print:mt-4 print:text-xl">{ev.name}</h1>
      <div className="mt-2 h-1 w-12 rounded bg-accent" />
      <p className="mt-3 text-sm text-muted">
        {share ? "Event summary" : "Event report"} · {surveyLabel(ev.survey)}{ev.leader ? ` · Team leader: ${ev.leader}` : ""} · {ev.active ? "Open" : "Closed"}
      </p>

      {candidates ? (
        <CandidateReport share={share} rows={rows as unknown as CandidateRow[]} eventDate={ev.date ? new Date(`${ev.date}T12:00:00+08:00`) : new Date()} />
      ) : !r ? null : !r.total ? (
        <p className="mt-8 rounded-xl border border-line bg-surface px-4 py-8 text-center text-muted">No surveys for this event yet.</p>
      ) : (
        <>
          {/* The whole report is one panel; sections are separated by hairlines, not gaps. */}
          <div data-panel className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line">
          <div data-tiles className="grid grid-cols-2 gap-px md:grid-cols-5">
            <Tile label="Surveys" value={r.total} />
            <Tile label="Leads" value={r.leads} sub={`${pct(r.leads, r.total)}% left details`} />
            <Tile label="Said yes" value={r.yes} sub={`${pct(r.yes, r.total)}% of surveys`} accent />
            <Tile label="Want more info" value={r.maybe} sub={`${pct(r.maybe, r.total)}% of surveys`} />
            <Tile label="To call this week" value={r.hot} sub="Leads who said yes or maybe" />
          </div>

          {career.length > 0 && (
            <section className="bg-surface p-5 text-[15px]">
              <span className="font-semibold">Recruitment leads:</span> {career.length} {career.length === 1 ? "person" : "people"} also answered the Career Survey
              {" "}({career.filter(contactable).length} left contact details). They aren&rsquo;t in the figures above.
            </section>
          )}

          {r.takeaways.length > 0 && (
            <section data-takeaways className="bg-surface p-5">
              <h2 className="font-display text-base font-semibold">Takeaways</h2>
              <ul className="mt-3 grid list-disc gap-1.5 pl-5 text-[15px] leading-relaxed">
                {r.takeaways.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </section>
          )}

          <div data-cards className="grid gap-px md:grid-cols-2">
            <Card title="From survey to conversation" note="How many respondents reached each step.">
              <Bars of={r.total} hl="Said yes" data={[
                { label: "Answered the survey", n: r.total },
                { label: "Left contact details", n: r.leads },
                { label: "Said yes or maybe", n: r.yes + r.maybe },
                { label: "Said yes", n: r.yes },
              ]} />
            </Card>

            <Card title="When surveys came in" note="Surveys per hour. The busiest hour is in red.">
              {r.byHour.length ? <Columns data={r.byHour} /> : <p className="text-sm text-muted">No times recorded.</p>}
            </Card>

            {!share && (
              <Card title="Who to call first" info={<PointsInfo points={POINTS} />} long newPage note="Leads ranked by points for interest and need; ties go to whoever answered first. Reasons show what to open the conversation with." wide>
                {!r.follow.length ? <p className="text-sm text-muted">No leads with contact details yet.</p> : (
                  <>
                    <div data-table className="overflow-x-auto">
                      <table className="w-full min-w-[50rem] text-left text-sm">
                        <thead className="text-muted">
                          <tr className="border-b border-line">
                            <th className="py-2.5 pr-6 font-medium">#</th><th className="py-2.5 pr-6 font-medium">Name</th><th className="py-2.5 pr-6 font-medium">Mobile</th>
                            <th className="py-2.5 pr-6 font-medium">Owner</th><th className="w-44 py-2.5 pr-6 font-medium">Prefers</th>
                            <th className="py-2.5 pr-6 text-right font-medium">Points</th><th className="py-2.5 font-medium">Why call</th>
                          </tr>
                        </thead>
                        <tbody>
                          {follow.map((f, i) => {
                            const a = f.row.data.answers, c = f.row.data.contact;
                            return (
                              <tr key={f.row.id} className="border-b border-line align-top last:border-0">
                                <td className="py-2.5 pr-6 tabular-nums text-muted">{i + 1}</td>
                                <td className="py-2.5 pr-6 font-medium">{c.name || "No name"}</td>
                                <td className="whitespace-nowrap py-2.5 pr-6 tabular-nums">{c.mobile || "-"}</td>
                                <td className="py-2.5 pr-6">{f.row.advisor}</td>
                                <td className="py-2.5 pr-6 text-muted">{[a.contactBy.map(short).join(", "), a.contactWhen].filter(Boolean).join(" · ") || "-"}</td>
                                <td className="py-2.5 pr-6 text-right font-semibold tabular-nums">{f.score}</td>
                                <td className="py-2.5">
                                  {f.reasons.map((x, j) => (
                                    <span key={x.text}>{j > 0 && " · "}{x.text} <span className="whitespace-nowrap tabular-nums text-muted">+{x.pts}</span></span>
                                  ))}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {r.follow.length > 15 && (
                      <button onClick={() => setAllFollow((v) => !v)} className="mt-3 text-sm text-muted underline print:hidden">
                        {allFollow ? "Show the top 15" : `Show all ${r.follow.length}`}
                      </button>
                    )}
                    {r.follow.length > 15 && !allFollow && (
                      <p className="mt-2 hidden text-xs text-muted print:block">
                        The top 15 of {r.follow.length} leads. To print them all, tap &ldquo;Show all&rdquo; on the report before printing.
                      </p>
                    )}
                  </>
                )}
              </Card>
            )}

            <Card title="By advisor" note="Surveys each advisor owns now, including leads moved to them." wide>
              <div data-table className="overflow-x-auto">
                <table className="w-full min-w-[36rem] text-left text-sm">
                  <thead className="text-muted">
                    <tr className="border-b border-line">
                      <th className="py-2.5 pr-6 font-medium">Advisor</th><th className="py-2.5 pr-6 font-medium">Surveys</th>
                      <th className="py-2.5 pr-6 font-medium">Leads</th><th className="py-2.5 pr-6 font-medium">Left details</th>
                      <th className="py-2.5 pr-6 font-medium">Yes</th><th className="py-2.5 font-medium">Maybe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.byAdvisor.map((a) => (
                      <tr key={a.advisor} className="border-b border-line last:border-0">
                        <td className="py-2.5 pr-6 font-medium">{a.advisor}{a.moved ? <span className="ml-1 text-xs font-normal text-muted">({a.moved} moved in)</span> : null}</td>
                        <td className="py-2.5 pr-6">
                          <div className="flex items-center gap-2">
                            <div className="h-2.5 rounded-r" style={{ width: `${(a.surveys / r.byAdvisor[0].surveys) * 6}rem`, background: BAR }} />
                            <span className="tabular-nums">{a.surveys}</span>
                          </div>
                        </td>
                        <td className="py-2.5 pr-6 tabular-nums">{a.leads}</td>
                        <td className="py-2.5 pr-6 tabular-nums text-muted">{pct(a.leads, a.surveys)}%</td>
                        <td className="py-2.5 pr-6 tabular-nums">{a.yes}</td>
                        <td className="py-2.5 tabular-nums">{a.maybe}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {r.channels.length > 1 && (
              <Card title="How surveys came in" note="Where respondents answered, and how often each way left details." wide>
                <div data-table className="overflow-x-auto">
                  <table className="w-full min-w-[30rem] text-left text-sm">
                    <thead className="text-muted">
                      <tr className="border-b border-line">
                        <th className="py-2.5 pr-6 font-medium">Channel</th><th className="py-2.5 pr-6 font-medium">Surveys</th>
                        <th className="py-2.5 pr-6 font-medium">Left details</th><th className="py-2.5 font-medium">Said yes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.channels.map((c) => (
                        <tr key={c.key} className="border-b border-line last:border-0">
                          <td className="py-2.5 pr-6 font-medium">{c.label}</td>
                          <td className="py-2.5 pr-6 tabular-nums">{c.surveys} <span className="text-muted">· {pct(c.surveys, r.total)}%</span></td>
                          <td className="py-2.5 pr-6 tabular-nums">{pct(c.leads, c.surveys)}%</td>
                          <td className="py-2.5 tabular-nums">{pct(c.yes, c.surveys)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            <Card title="Goals: priority versus action" note="How many rank each goal in their top 3, and how many of them aren't saving for it yet. The gap is the opening." wide>
              <div data-table className="overflow-x-auto">
                <table className="w-full min-w-[40rem] text-left text-sm">
                  <thead className="text-muted">
                    <tr className="border-b border-line">
                      <th className="py-2.5 pr-6 font-medium">Goal</th><th className="py-2.5 pr-6 font-medium">In top 3</th>
                      <th className="py-2.5 pr-6 font-medium">Ranked first</th><th className="py-2.5 pr-6 font-medium">Saving for it</th>
                      <th className="py-2.5 font-medium">Top-3 but not saving</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.goals.map((g) => {
                      const gapPct = pct(g.unfunded, g.top3);
                      const worst = r.goals.filter((x) => x.top3 >= 3).sort((a, b) => b.unfunded / b.top3 - a.unfunded / a.top3)[0]?.goal === g.goal;
                      return (
                        <tr key={g.goal} className="border-b border-line last:border-0">
                          <td className="py-2.5 pr-6 font-medium">{g.goal}</td>
                          <td className="py-2.5 pr-6">
                            <div className="flex items-center gap-2">
                              <div className="h-2.5 rounded-r" style={{ width: `${(g.top3 / Math.max(1, r.goals[0].top3)) * 6}rem`, background: BAR }} />
                              <span className="tabular-nums">{g.top3}</span>
                            </div>
                          </td>
                          <td className="py-2.5 pr-6 tabular-nums">{g.first}</td>
                          <td className="py-2.5 pr-6 tabular-nums">{g.saving}</td>
                          <td className={`py-2 tabular-nums ${worst && g.unfunded ? "font-semibold text-accent" : ""}`}>{g.unfunded}{g.top3 ? ` · ${gapPct}%` : ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card title="Opportunity groups" note="Respondents whose answers point to a clear need. Some fall in more than one group." wide>
              <div data-groups className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-2">
                {r.groups.filter((g) => g.rows.length).map((g, i, list) => {
                  const leads = g.rows.filter(contactable);
                  const warm = leads.filter((x) => x.data.answers.interest === "Yes" || x.data.answers.interest.startsWith("Maybe"));
                  return (
                    <div key={g.key} className={`bg-surface p-4 ${list.length % 2 && i === list.length - 1 ? "md:col-span-2" : ""}`}>
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="font-medium">{g.label}</div>
                        <div className="shrink-0 font-display text-2xl font-semibold tabular-nums">{g.rows.length}</div>
                      </div>
                      <div className="mt-1 text-sm text-muted">{g.why}</div>
                      <div className="mt-2 text-sm">{pct(g.rows.length, r.total)}% of respondents · {leads.length} with contact details · {warm.length} said yes or maybe</div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card title="Interest in a conversation">
              <Bars data={r.interest} of={r.total} hl="Yes" />
            </Card>
            <Card title="How leads want to be contacted" note="Among leads who left details. Several allowed.">
              <Bars data={r.contactBy} of={r.leads} />
            </Card>

            <Card title="Emergency cushion" note="How long savings would cover expenses if the main income stopped.">
              <Bars data={r.emergency} of={r.total} hl="Less than one month" />
            </Card>
            <Card title="Retirement preparation">
              <Bars data={r.retirement} of={r.total} />
            </Card>
            <Card title="Satisfaction with savings">
              <Bars data={r.satisfied} of={r.total} />
            </Card>
            <Card title="Where they keep their money" note="Several allowed.">
              <Bars data={r.where} of={r.total} />
            </Card>

            <Card title="Household role">
              <Bars data={r.role} of={r.total} />
            </Card>
            <Card title="Dependents">
              <Bars data={r.dependents} of={r.total} />
            </Card>
            <Card title="Age" note={`From ${r.agesKnown} respondents who gave a date of birth.`}>
              <Bars data={r.ageBands} of={r.agesKnown} />
            </Card>
            <Card title="Gender and civil status" note="From respondents who gave them.">
              <Bars data={[...r.gender, ...r.civil]} of={r.total} />
            </Card>
          </div>
          </div>

          <p className="mt-6 text-xs text-muted">
            {rows.filter((x) => channel(x) !== "device").length} of {r.total} surveys came from QR scans ({Object.values(CHANNEL_LABEL).slice(1).join(" or ")}).
            Report as of {new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date())}.
          </p>
        </>
      )}
    </main>
  );
}

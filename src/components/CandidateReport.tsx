"use client";

import { useMemo, useState } from "react";
import { CANDIDATE_POINTS, candidateReport, cshort, type CandidateRow } from "@/lib/candidate-stats";
import { CHANNEL_LABEL, pct } from "@/lib/stats";
import { BAR, Bars, Card, Columns, PointsInfo, Tile } from "@/components/ReportParts";

// The body of the event report for a Career Survey event. Respondents are candidates.
// share: the summary for people outside the team (no respondent names or numbers).
export function CandidateReport({ rows, eventDate, share = false }: { rows: CandidateRow[]; eventDate: Date; share?: boolean }) {
  const r = useMemo(() => candidateReport(rows, eventDate), [rows, eventDate]);
  const [allFollow, setAllFollow] = useState(false);
  const follow = allFollow ? r.follow : r.follow.slice(0, 15);

  if (!r.total) return <p className="mt-8 rounded-xl border border-line bg-surface px-4 py-8 text-center text-muted">No surveys for this event yet.</p>;

  return (
    <>
      <div data-panel className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line">
        <div data-tiles className="grid grid-cols-2 gap-px md:grid-cols-5">
          <Tile label="Surveys" value={r.total} />
          <Tile label="Candidates" value={r.leads} sub={`${pct(r.leads, r.total)}% left details`} />
          <Tile label="Said yes to the talk" value={r.yes} sub={`${pct(r.yes, r.total)}% of surveys`} accent />
          <Tile label="Want the details" value={r.maybe} sub={`${pct(r.maybe, r.total)}% of surveys`} />
          <Tile label="To call this week" value={r.hot} sub="Candidates who said yes or maybe" />
        </div>

        {r.takeaways.length > 0 && (
          <section data-takeaways className="bg-surface p-5">
            <h2 className="font-display text-base font-semibold">Takeaways</h2>
            <ul className="mt-3 grid list-disc gap-1.5 pl-5 text-[15px] leading-relaxed">
              {r.takeaways.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </section>
        )}

        <div data-cards className="grid gap-px md:grid-cols-2">
          <Card title="From survey to career talk" note="How many respondents reached each step.">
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
            <Card title="Candidates to call first" info={<PointsInfo points={CANDIDATE_POINTS} />} long newPage wide
              note="Candidates ranked by points for interest and fit; ties go to whoever answered first. Reasons show what to open the call with.">
              {!r.follow.length ? <p className="text-sm text-muted">No candidates with contact details yet.</p> : (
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
                              <td className="py-2.5 pr-6 text-muted">{[(a.contactBy ?? []).map(cshort).join(", "), a.contactWhen].filter(Boolean).join(" · ") || "-"}</td>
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
                      The top 15 of {r.follow.length} candidates. To print them all, tap &ldquo;Show all&rdquo; on the report before printing.
                    </p>
                  )}
                </>
              )}
            </Card>
          )}

          <Card title="By advisor" note="Surveys each advisor owns now, including candidates moved to them." wide>
            <div data-table className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="text-muted">
                  <tr className="border-b border-line">
                    <th className="py-2.5 pr-6 font-medium">Advisor</th><th className="py-2.5 pr-6 font-medium">Surveys</th>
                    <th className="py-2.5 pr-6 font-medium">Candidates</th><th className="py-2.5 pr-6 font-medium">Left details</th>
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

          <Card title="What matters most in their next career" note="How many put each in their top 3, and how many put it first." wide>
            <div data-table className="overflow-x-auto">
              <table className="w-full min-w-[30rem] text-left text-sm">
                <thead className="text-muted">
                  <tr className="border-b border-line">
                    <th className="py-2.5 pr-6 font-medium">What matters</th><th className="py-2.5 pr-6 font-medium">In top 3</th>
                    <th className="py-2.5 font-medium">Ranked first</th>
                  </tr>
                </thead>
                <tbody>
                  {r.values.map((v) => (
                    <tr key={v.value} className="border-b border-line last:border-0">
                      <td className="py-2.5 pr-6 font-medium">{v.value}</td>
                      <td className="py-2.5 pr-6">
                        <div className="flex items-center gap-2">
                          <div className="h-2.5 rounded-r" style={{ width: `${(v.top3 / Math.max(1, r.values[0].top3)) * 6}rem`, background: BAR }} />
                          <span className="tabular-nums">{v.top3}</span>
                        </div>
                      </td>
                      <td className="py-2.5 tabular-nums">{v.first}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Interest in the career talk">
            <Bars data={r.interest} of={r.total} hl="Yes" />
          </Card>
          <Card title="How candidates want to be contacted" note="Among candidates who left details. Several allowed.">
            <Bars data={r.contactBy} of={r.leads} />
          </Card>

          <Card title="Time they could give">
            <Bars data={r.time} of={r.total} />
          </Card>
          <Card title="Financial advising as a career">
            <Bars data={r.considered} of={r.total} hl="Interested" />
          </Card>
          <Card title="Right now they are">
            <Bars data={r.status} of={r.total} />
          </Card>
          <Card title="Education">
            <Bars data={r.education} of={r.total} />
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
        {r.channels.filter((c) => c.key !== "device").reduce((s, c) => s + c.surveys, 0)} of {r.total} surveys came from QR scans ({Object.values(CHANNEL_LABEL).slice(1).join(" or ")}).
        Report as of {new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date())}.
      </p>
    </>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChartColumn, CalendarX, Download, Plus, QrCode, Ticket, Trash2 } from "lucide-react";
import type { Answers, Contact } from "@/lib/survey";
import type { CareerAnswers } from "@/lib/career";
import { DEFAULT_SURVEY, SURVEYS, isCandidateSurvey, surveyLabel } from "@/lib/surveys";

type Ev = {
  id: string; name: string; date: string | null; venue: string; active: boolean; survey: string; responses: number;
  leader: string | null; leader_mobile: string; public_token: string;
};
type Row = {
  id: string; event_id: string; advisor: string; created_at: string; reassigned_from: string | null;
  data: { eventName?: string; survey?: string; source?: string; answers: Answers; contact: Contact; consent: boolean };
};

// Career Survey rows are candidates; their answers have other fields.
const candidate = (r: Row) => isCandidateSurvey(r.data.survey);
const careerOf = (r: Row) => r.data.answers as unknown as CareerAnswers;
const list = (v: unknown) => (Array.isArray(v) ? v : []) as string[];

type SortKey = "newest" | "oldest" | "interest" | "name" | "advisor";

type Req = {
  id: string; response_id: string; from_advisor: string; to_advisor: string; requested_by: string; note: string;
  created_at: string; lead_name: string | null; event_name: string | null; current_advisor: string;
};

const when = (iso: string) => new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
}).format(new Date(iso));

// Event names follow "Venue YYYY/MM/DD", e.g. "San Beda 2026/11/05".
// The day a survey was taken, in Manila (YYYY-MM-DD).
const manilaDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date(iso));
// Survey list filter for personal-QR surveys, which belong to no event.
const NO_EVENT = "__none";

const suggestName = (venue: string, date: string) => [venue.trim(), date.replace(/-/g, "/")].filter(Boolean).join(" ");

export default function Admin() {
  const [events, setEvents] = useState<Ev[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [advisors, setAdvisors] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [venue, setVenue] = useState("");
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [survey, setSurvey] = useState<string>(DEFAULT_SURVEY);
  const [open, setOpen] = useState<string | null>(null);
  const [requests, setRequests] = useState<Req[]>([]);
  const [moveFrom, setMoveFrom] = useState("");
  const [moveTo, setMoveTo] = useState("");
  const [moveEvent, setMoveEvent] = useState("");
  const [notice, setNotice] = useState("");
  // Gather personal-QR surveys (taken with advisors' own codes) into an event.
  const [gatherFor, setGatherFor] = useState<string | null>(null);
  const [gatherDate, setGatherDate] = useState("");
  const [gatherRows, setGatherRows] = useState<Row[] | null>(null);
  const [gatherPick, setGatherPick] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    const [e, r, q] = await Promise.all([
      fetch("/api/admin/events").then((x) => x.json()),
      fetch(`/api/admin/responses${filter && filter !== NO_EVENT ? `?event=${filter}` : ""}`).then((x) => x.json()),
      fetch("/api/admin/requests").then((x) => x.json()),
    ]).catch(() => [{ error: "Couldn't reach the server." }, {}, {}]);
    setError(e.error ?? r.error ?? q.error ?? "");
    setEvents(e.events ?? []);
    setRows(r.responses ?? []);
    setRequests(q.requests ?? []);
  }, [filter]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetches, then sets state
  useEffect(() => { load(); }, [load]);
  useEffect(() => { fetch("/api/admin/advisors").then((x) => x.json()).then((d) => setAdvisors(d.advisors ?? [])).catch(() => {}); }, []);

  const evName = useMemo(() => new Map(events.map((e) => [e.id, e.name])), [events]);

  const saveEvent = async (body: Partial<Ev> & { leaderMobile?: string }) => {
    const res = await fetch("/api/admin/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setError(d.error ?? "Couldn't save the event.");
    load();
  };
  const reassign = async (id: string, advisor: string) => {
    await fetch("/api/admin/responses", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, advisor }) });
    load();
  };
  const changeEvent = async (r: Row, toEvent: string) => {
    const res = await fetch("/api/admin/responses", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: r.id, toEvent }) });
    const d = await res.json().catch(() => ({}));
    setNotice(res.ok ? `Moved ${r.data.contact.name || "the survey"} to ${evName.get(toEvent)}.` : d.error ?? "Couldn't change the event.");
    load();
  };

  const loadGather = async (e: Ev, day: string) => {
    setGatherDate(day);
    setGatherRows(null);
    if (!day) return setGatherRows([]);
    const d = await fetch(`/api/admin/responses?personalOn=${day}`).then((x) => x.json()).catch(() => ({}));
    const found: Row[] = d.responses ?? [];
    setGatherRows(found);
    // Pre-tick the surveys of the event's own kind (sales surveys for a sales event).
    setGatherPick(new Set(found.filter((r) => (r.data.survey ?? DEFAULT_SURVEY) === e.survey).map((r) => r.id)));
  };
  const openGather = (e: Ev) => {
    if (gatherFor === e.id) return setGatherFor(null);
    setGatherFor(e.id);
    loadGather(e, e.date ? e.date.slice(0, 10) : "");
  };
  const gather = async (e: Ev) => {
    const ids = [...gatherPick];
    if (!window.confirm(`Add ${ids.length} ${ids.length === 1 ? "survey" : "surveys"} to ${e.name}? Each stays with its advisor; only the event changes.`)) return;
    const res = await fetch("/api/admin/responses", {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ gather: ids, toEvent: e.id }),
    });
    const d = await res.json().catch(() => ({}));
    setNotice(res.ok ? `Added ${d.moved} ${d.moved === 1 ? "survey" : "surveys"} to ${e.name}.` : d.error ?? "Couldn't add the surveys.");
    if (res.ok) { setGatherFor(null); setGatherRows(null); }
    load();
  };

  // Delete one survey, after a confirm (its lead leaves the advisor's Logger too).
  const deleteOne = async (r: Row) => {
    const who = r.data.contact.name || "this survey";
    if (!window.confirm(`Delete ${who}'s survey? Its lead will also disappear from ${r.advisor}'s Logger. This can't be undone.`)) return;
    const res = await fetch(`/api/admin/responses?id=${encodeURIComponent(r.id)}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    setNotice(res.ok ? `Deleted ${who === "this survey" ? "the survey" : `${who}'s survey`}.` : d.error ?? "Couldn't delete the survey.");
    if (res.ok) { setOpen(null); setPicked((p) => { const n = new Set(p); n.delete(r.id); return n; }); }
    load();
  };

  // Move every lead of one advisor (optionally only one event's) to another.
  const moveAll = async () => {
    const scope = moveEvent ? ` from ${evName.get(moveEvent)}` : "";
    if (!window.confirm(`Move all of ${moveFrom}'s leads${scope} to ${moveTo}?`)) return;
    const res = await fetch("/api/admin/responses", {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ from: moveFrom, advisor: moveTo, event: moveEvent || undefined }),
    });
    const d = await res.json().catch(() => ({}));
    setNotice(res.ok ? `Moved ${d.moved} ${d.moved === 1 ? "lead" : "leads"} to ${moveTo}.` : d.error ?? "Couldn't move the leads.");
    load();
  };

  // Delete all of an event's surveys. Asked twice: a confirm, then typing DELETE.
  const purge = async (e: Ev) => {
    if (!e.responses) return setNotice(`${e.name} has no surveys to delete.`);
    if (!window.confirm(`Delete all ${e.responses} surveys from ${e.name}? Their leads will also disappear from the advisors' Loggers.`)) return;
    const typed = window.prompt(`This can't be undone. Type DELETE to remove all ${e.responses} surveys from ${e.name}.`);
    if (typed?.trim() !== "DELETE") return setNotice("Nothing was deleted.");
    const res = await fetch("/api/admin/purge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event: e.id }) });
    const d = await res.json().catch(() => ({}));
    setNotice(res.ok ? `Deleted ${d.deleted} surveys from ${e.name}.` : d.error ?? "Couldn't delete the surveys.");
    load();
  };

  // Delete an event itself. Only once it has no surveys, so leads are never lost this way.
  const deleteEvent = async (e: Ev) => {
    if (e.responses) {
      return setNotice(`${e.name} still has ${e.responses} surveys. Move them to another event or use "Delete surveys and leads" first.`);
    }
    if (!window.confirm(`Delete the event ${e.name}? Its booth QR code will stop working.`)) return;
    const res = await fetch(`/api/admin/events?id=${encodeURIComponent(e.id)}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    setNotice(res.ok ? `Deleted the event ${e.name}.` : d.error ?? "Couldn't delete the event.");
    if (filter === e.id) setFilter("");
    load();
  };

  const decide = async (id: string, approve: boolean) => {
    const res = await fetch("/api/admin/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, approve }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) setNotice(d.error ?? "Couldn't update the request.");
    load();
  };

  const owners = useMemo(() => [...new Set(rows.map((r) => r.advisor))].sort(), [rows]);

  // The surveys list: filtered by advisor and sorted; the count and CSV follow it.
  const [ownerFilter, setOwnerFilter] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const shown = useMemo(() => {
    const interestRank = (r: Row) => {
      const i = r.data.answers.interest ?? "";
      const level = i === "Yes" ? 0 : i.startsWith("Maybe") ? 1 : i ? 2 : 3;
      // Within each level, leads with contact details come first.
      return level * 2 + (r.data.consent && (r.data.contact.name || r.data.contact.mobile) ? 0 : 1);
    };
    const name = (r: Row) => (r.data.contact.name || "").trim().toLowerCase();
    const list = rows.filter((r) => (!ownerFilter || r.advisor === ownerFilter)
      && (!dayFilter || manilaDay(r.created_at) === dayFilter)
      && (filter !== NO_EVENT || r.event_id === ""));
    const by: Record<SortKey, (a: Row, b: Row) => number> = {
      newest: (a, b) => b.created_at.localeCompare(a.created_at),
      oldest: (a, b) => a.created_at.localeCompare(b.created_at),
      interest: (a, b) => interestRank(a) - interestRank(b) || b.created_at.localeCompare(a.created_at),
      name: (a, b) => (name(a) ? 0 : 1) - (name(b) ? 0 : 1) || name(a).localeCompare(name(b)),
      advisor: (a, b) => a.advisor.localeCompare(b.advisor) || b.created_at.localeCompare(a.created_at),
    };
    return [...list].sort(by[sort]);
  }, [rows, ownerFilter, dayFilter, filter, sort]);

  // Move the selected surveys to one advisor.
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pickTo, setPickTo] = useState("");
  const togglePick = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allShownPicked = shown.length > 0 && shown.every((r) => picked.has(r.id));
  const pickAllShown = () => setPicked((s) => {
    const n = new Set(s);
    if (allShownPicked) shown.forEach((r) => n.delete(r.id)); else shown.forEach((r) => n.add(r.id));
    return n;
  });
  // pickTo is "a:<advisor>" (change the owner) or "e:<event id>" (change the event only).
  const moveSelected = async () => {
    const ids = [...picked];
    const toEvent = pickTo.startsWith("e:") ? pickTo.slice(2) : "";
    const target = toEvent ? evName.get(toEvent) ?? "the event" : pickTo.slice(2);
    const what = `${ids.length} selected ${ids.length === 1 ? "survey" : "surveys"}`;
    if (!window.confirm(toEvent
      ? `Tag ${what} to ${target}? Each stays with its advisor; only the event changes.`
      : `Move ${what} to ${target}?`)) return;
    const res = await fetch("/api/admin/responses", {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify(toEvent ? { ids, toEvent } : { ids, advisor: target }),
    });
    const d = await res.json().catch(() => ({}));
    setNotice(res.ok ? `${toEvent ? "Tagged" : "Moved"} ${d.moved} ${d.moved === 1 ? "survey" : "surveys"} to ${target}.` : d.error ?? "Couldn't move the surveys.");
    if (res.ok) { setPicked(new Set()); setPickTo(""); }
    load();
  };

  const exportCsv = () => {
    // Financial Wellness columns, then the Career Survey's; each row fills its own survey's.
    const head = ["Date", "Event", "Advisor", "Survey", "Name", "Mobile", "Gender", "Civil status", "Date of birth", "Consent",
      "Interested", "Contact by", "Preferred time",
      "FWS Q1 Saving for", "FWS Q2 Top 3", "FWS Q3 Household role", "FWS Q4 Dependents", "FWS Q5 Money kept in", "FWS Q6 Satisfaction",
      "FWS Q7 Retirement", "FWS Q8 Emergency cover",
      "Career Q1 Right now", "Career Q2 Matters most", "Career Q3 Time", "Career Q4 Education", "Career Q5 Financial advising"];
    // Respondents type some of these fields. A value starting with = + - @ (or a tab or
    // return) would run as a formula in Excel or Sheets, so it's prefixed with an apostrophe.
    const cell = (v: unknown) => {
      const s = String(v ?? "");
      const risky = ["=", "+", "-", "@"].includes(s[0]) || s.charCodeAt(0) === 9 || s.charCodeAt(0) === 13;
      const safe = risky ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = shown.map((r) => {
      const { answers: a, contact: c, consent } = r.data;
      const k = careerOf(r);
      const fws = candidate(r) ? Array(8).fill("") : [
        [...list(a.saving), a.savingOther].filter(Boolean).join("; "), list(a.ranked).join("; "), a.role, a.dependents,
        [...list(a.where), a.whereOther].filter(Boolean).join("; "), a.satisfied, a.retirement, a.emergency];
      const career = candidate(r) ? [
        k.status || k.statusOther, list(k.ranked).join("; "), k.time, k.education, k.considered] : Array(5).fill("");
      return [
        when(r.created_at), evName.get(r.event_id) ?? r.event_id, r.advisor, candidate(r) ? "Career (candidate)" : "Financial Wellness",
        c.name, c.mobile, c.gender, c.civilStatus, c.birthDate, consent ? "Yes" : "No",
        a.interest, list(a.contactBy).join("; "), a.contactWhen, ...fws, ...career,
      ].map(cell).join(",");
    });
    const blob = new Blob(["﻿" + [head.map(cell).join(","), ...lines].join("\n")], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    const part = (s: string) => s.replace(/[^\w-]+/g, "-");
    link.download = `survey-${filter === NO_EVENT ? "personal-qr" : filter ? part(evName.get(filter) ?? "event") : "all"}${ownerFilter ? `-${part(ownerFilter)}` : ""}${dayFilter ? `-${dayFilter}` : ""}.csv`;
    link.click();
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-16 pt-8 md:px-8">
      <header className="flex items-center justify-between">
        <img src="/supernova-logo.png" alt="Supernova" className="h-6 w-auto" />
        <Link href="/" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-medium">
          <ArrowLeft size={15} /> Back to the survey
        </Link>
      </header>
      <h1 className="mt-5 font-display text-2xl font-bold tracking-tight">Survey admin</h1>
      <div className="mt-2 h-1 w-12 rounded bg-accent" />
      {error && <p className="mt-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">{error}</p>}
      {notice && (
        <p className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2 text-sm">
          {notice}<button onClick={() => setNotice("")} className="text-muted underline">Dismiss</button>
        </p>
      )}

      {requests.length > 0 && (
        <section className="mt-6">
          <h2 className="font-display text-lg font-semibold">Reassignment requests ({requests.length})</h2>
          <div className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-accent-line bg-surface">
            {requests.map((q) => (
              <div key={q.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{q.lead_name || "No name given"} <span className="text-sm font-normal text-muted">· {q.event_name}</span></div>
                  <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
                    {q.current_advisor} <ArrowRight size={14} /> <b className="font-medium text-foreground">{q.to_advisor}</b>
                    · requested by {q.requested_by} · {when(q.created_at)}
                  </div>
                  {q.note && <div className="mt-0.5 text-sm">&ldquo;{q.note}&rdquo;</div>}
                </div>
                <button onClick={() => decide(q.id, false)} className="h-9 rounded-full border border-line px-4 text-sm">Decline</button>
                <button onClick={() => decide(q.id, true)} className="h-9 rounded-full bg-foreground px-4 text-sm font-medium text-white">Approve</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6">
        <h2 className="font-display text-lg font-semibold">Events</h2>
        <div className="mt-3 grid gap-3 rounded-xl border border-line bg-surface p-4 md:grid-cols-[1fr_160px_1fr_minmax(17rem,1.2fr)_auto] md:items-end">
          <label className="text-sm text-muted">Venue
            <input value={venue} onChange={(e) => { setVenue(e.target.value); setName(suggestName(e.target.value, date)); }}
              placeholder="San Beda" className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-3 text-foreground" />
          </label>
          <label className="text-sm text-muted">Date
            <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setName(suggestName(venue, e.target.value)); }}
              className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-2 text-foreground" />
          </label>
          <label className="text-sm text-muted">Event name, as advisors will see it
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-3 text-foreground" />
          </label>
          <label className="text-sm text-muted">Survey
            <select value={survey} onChange={(e) => setSurvey(e.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-2 text-foreground">
              {SURVEYS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <button onClick={() => { saveEvent({ name, date, venue, survey }); setVenue(""); setDate(""); setName(""); }} disabled={!name.trim()}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-foreground px-4 font-medium text-white disabled:opacity-40">
            <Plus size={16} /> Add event
          </button>
        </div>
        {events.length > 0 && (
          <div className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {events.map((e) => (
              <div key={e.id} className="px-4 py-3">
                {/* Phones: name on top, settings stacked full width, actions in a two-column grid, deletes apart at the bottom. */}
                <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
                  <div className="min-w-0 md:flex-1">
                    <div className="font-medium">{e.name}</div>
                    <div className="text-sm text-muted">{surveyLabel(e.survey)} · {e.responses} surveys · {e.active ? "Open to advisors" : "Closed"}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 md:flex md:items-center md:gap-3">
                    {/* The team leader owns surveys respondents answer themselves from the booth QR code. */}
                    <label className="col-span-2 flex items-center gap-2 text-sm text-muted">Team leader
                      <select value={e.leader ?? ""} onChange={(x) => saveEvent({ id: e.id, name: e.name, venue: e.venue, leader: x.target.value })}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-white px-2 text-foreground md:max-w-48 md:flex-none">
                        <option value="">None (booth QR off)</option>
                        {[...(e.leader && !advisors.includes(e.leader) ? [e.leader] : []), ...advisors].map((x) => <option key={x}>{x}</option>)}
                      </select>
                    </label>
                    <input key={`${e.id}-${e.leader_mobile}`} defaultValue={e.leader_mobile} inputMode="tel" placeholder="Leader's mobile"
                      onBlur={(x) => x.target.value.trim() !== e.leader_mobile && saveEvent({ id: e.id, name: e.name, venue: e.venue, leaderMobile: x.target.value })}
                      className={`h-9 w-full min-w-0 rounded-lg border border-line bg-white px-2 text-sm md:w-36 ${SURVEYS.length > 1 ? "" : "col-span-2"}`} />
                    {SURVEYS.length > 1 && (
                      <select value={e.survey} onChange={(x) => saveEvent({ id: e.id, name: e.name, venue: e.venue, survey: x.target.value })}
                        className="h-9 w-full min-w-0 rounded-lg border border-line bg-white px-2 text-sm md:w-auto">
                        {SURVEYS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                    )}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 md:mt-2.5 md:flex md:flex-wrap md:items-center">
                  <Link href={`/admin/stats/${e.id}`}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-foreground px-3 text-sm font-medium text-white"><ChartColumn size={15} /> Stats</Link>
                  <a href={`/event-qr/${e.id}`} target="_blank" rel="noopener"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line px-3 text-sm"><QrCode size={15} /> Booth QR code</a>
                  <a href={`/raffle/${e.id}`} target="_blank" rel="noopener"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line px-3 text-sm"><Ticket size={15} /> Raffle names</a>
                  <button onClick={() => saveEvent({ id: e.id, name: e.name, venue: e.venue, active: !e.active })}
                    className="h-9 rounded-full border border-line px-3 text-sm">{e.active ? "Close event" : "Reopen event"}</button>
                  <button onClick={() => openGather(e)}
                    className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line px-3 text-sm"><Plus size={15} /> Add personal-QR surveys</button>
                  <div className="col-span-2 mt-1 flex flex-wrap gap-2 border-t border-line pt-3 md:ml-auto md:mt-0 md:border-0 md:pt-0">
                    <button onClick={() => purge(e)} disabled={!e.responses}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line px-3 text-sm text-accent disabled:opacity-40 md:flex-none">
                      <Trash2 size={15} /> Delete surveys and leads
                    </button>
                    <button onClick={() => deleteEvent(e)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-accent-line px-3 text-sm text-accent md:flex-none">
                      <CalendarX size={15} /> Delete event
                    </button>
                  </div>
                </div>
                {gatherFor === e.id && (
                  <div className="mt-3 rounded-lg border border-line bg-white p-3">
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="text-sm text-muted">Surveys taken on
                        <input type="date" value={gatherDate} onChange={(x) => loadGather(e, x.target.value)}
                          className="mt-1 block h-9 rounded-lg border border-line bg-white px-2 text-foreground" />
                      </label>
                      <p className="flex-1 text-xs text-muted">These were taken with advisors&rsquo; personal QR codes, so they have no event yet. Adding them keeps each one with its advisor, answers and contact; only the event changes.</p>
                    </div>
                    {gatherRows === null ? <p className="mt-3 text-sm text-muted">Loading&hellip;</p>
                      : gatherRows.length === 0 ? <p className="mt-3 text-sm text-muted">No personal-QR surveys on that date.</p>
                      : (
                        <>
                          <div className="mt-3 max-h-80 divide-y divide-line overflow-y-auto rounded-lg border border-line">
                            {gatherRows.map((r) => (
                              <label key={r.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                                <input type="checkbox" checked={gatherPick.has(r.id)}
                                  onChange={() => setGatherPick((p) => { const n = new Set(p); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} />
                                <span className="w-32 shrink-0 font-medium">{r.advisor}</span>
                                <span className="min-w-0 flex-1 truncate">{r.data.contact.name || "No name given"}</span>
                                <span className="shrink-0 text-muted">{surveyLabel(r.data.survey ?? DEFAULT_SURVEY)} · {when(r.created_at)}</span>
                              </label>
                            ))}
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            <span className="flex-1 text-sm text-muted">
                              {gatherPick.size} of {gatherRows.length} ticked · {[...new Set(gatherRows.filter((r) => gatherPick.has(r.id)).map((r) => r.advisor))].join(", ") || "none"}
                            </span>
                            <button onClick={() => setGatherFor(null)} className="h-9 rounded-full border border-line px-4 text-sm">Cancel</button>
                            <button onClick={() => gather(e)} disabled={!gatherPick.size}
                              className="h-9 rounded-full bg-foreground px-4 text-sm font-medium text-white disabled:opacity-40">Add to {e.name}</button>
                          </div>
                        </>
                      )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold">Move leads</h2>
        <div className="mt-3 grid gap-3 rounded-xl border border-line bg-surface p-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <label className="text-sm text-muted">From
            <select value={moveFrom} onChange={(e) => setMoveFrom(e.target.value)} className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-2 text-foreground">
              <option value="">Choose an advisor</option>
              {owners.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <label className="text-sm text-muted">To
            <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-2 text-foreground">
              <option value="">Choose an advisor</option>
              {advisors.filter((x) => x !== moveFrom).map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <label className="text-sm text-muted">Which leads
            <select value={moveEvent} onChange={(e) => setMoveEvent(e.target.value)} className="mt-1 h-11 w-full rounded-lg border border-line bg-white px-2 text-foreground">
              <option value="">All events</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </label>
          <button onClick={moveAll} disabled={!moveFrom || !moveTo}
            className="h-11 rounded-lg bg-foreground px-4 font-medium text-white disabled:opacity-40">Move leads</button>
        </div>
        <p className="mt-2 text-xs text-muted">The From list shows advisors with leads in the surveys listed below. To move several, tick them in the list below. To move one, open it and change its owner or its event.</p>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 font-display text-lg font-semibold">Surveys ({shown.length}{shown.length !== rows.length ? ` of ${rows.length}` : ""})</h2>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Event" className="h-10 max-w-56 rounded-lg border border-line bg-white px-2">
            <option value="">All events</option>
            <option value={NO_EVENT}>No event (personal QR)</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <span className="flex items-center gap-1">
            <input type="date" value={dayFilter} onChange={(e) => setDayFilter(e.target.value)} aria-label="Date taken"
              title="Surveys taken on this day (Manila time)" className="h-10 rounded-lg border border-line bg-white px-2" />
            {dayFilter && <button onClick={() => setDayFilter("")} className="h-10 px-1 text-sm text-muted underline">All dates</button>}
          </span>
          <select value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)} aria-label="Advisor" className="h-10 max-w-48 rounded-lg border border-line bg-white px-2">
            <option value="">All advisors</option>
            {[...(ownerFilter && !owners.includes(ownerFilter) ? [ownerFilter] : []), ...owners].map((o) => <option key={o}>{o}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort" className="h-10 rounded-lg border border-line bg-white px-2">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="interest">Most interested first</option>
            <option value="name">Name (A to Z)</option>
            <option value="advisor">Advisor (A to Z)</option>
          </select>
          <button onClick={exportCsv} disabled={!shown.length}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-medium disabled:opacity-40">
            <Download size={15} /> Export CSV
          </button>
        </div>
        <div className={`sticky top-0 z-10 mt-3 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-2.5 text-sm ${picked.size ? "border-foreground bg-surface shadow-sm" : "border-line bg-surface"}`}>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={allShownPicked} onChange={pickAllShown} disabled={!shown.length} className="h-5 w-5 accent-[var(--foreground)]" />
            Select all shown
          </label>
          <span className="flex-1 text-muted">{picked.size ? `${picked.size} selected` : "Tick surveys to tag them to an event or move them to an advisor."}</span>
          {picked.size > 0 && (
            <>
              <select value={pickTo} onChange={(e) => setPickTo(e.target.value)} aria-label="Move selected to"
                className="h-9 max-w-52 rounded-lg border border-line bg-white px-2">
                <option value="">Move or tag to…</option>
                <optgroup label="Event (keeps the advisor)">
                  {events.map((e) => <option key={e.id} value={`e:${e.id}`}>{e.name}</option>)}
                </optgroup>
                <optgroup label="Advisor (changes the owner)">
                  {advisors.map((x) => <option key={x} value={`a:${x}`}>{x}</option>)}
                </optgroup>
              </select>
              <button onClick={moveSelected} disabled={!pickTo} className="h-9 rounded-lg bg-foreground px-4 font-medium text-white disabled:opacity-40">Move selected</button>
              <button onClick={() => setPicked(new Set())} className="text-muted underline">Clear</button>
            </>
          )}
        </div>
        <div className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {!shown.length && <p className="px-4 py-6 text-center text-sm text-muted">{rows.length ? "No surveys for this advisor." : "No surveys yet."}</p>}
          {shown.map((r) => {
            const { answers: a, contact: c, consent } = r.data;
            return (
              <div key={r.id} className={`px-4 py-3 ${picked.has(r.id) ? "bg-accent-soft/40" : ""}`}>
                <div className="flex items-start gap-3">
                <input type="checkbox" checked={picked.has(r.id)} onChange={() => togglePick(r.id)}
                  aria-label={`Select ${c.name || "this survey"}`} className="mt-1 h-5 w-5 shrink-0 accent-[var(--foreground)]" />
                <button onClick={() => setOpen(open === r.id ? null : r.id)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{c.name || "No name given"}{c.mobile && <span className="text-muted"> · {c.mobile}</span>}
                      {candidate(r) && <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">Candidate</span>}
                      {r.data.source === "qr" && <span className="ml-2 rounded-full bg-background px-2 py-0.5 text-xs text-muted">Scanned QR</span>}</div>
                    <div className="text-sm text-muted">
                      {when(r.created_at)} · {evName.get(r.event_id) ?? (r.event_id ? "" : "No event")} · {candidate(r) ? "Values" : "Top"}: {list(a.ranked)[0] ?? "-"} · {a.interest || "-"}
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <div>{r.advisor}</div>
                    {r.reassigned_from && <div className="text-xs text-muted">was {r.reassigned_from}</div>}
                  </div>
                </button>
                </div>
                {open === r.id && (
                  <div className="mt-3 grid gap-x-6 gap-y-1 rounded-lg bg-background p-3 text-sm md:grid-cols-2">
                    {candidate(r) ? (() => { const k = careerOf(r); return (<>
                      <div><b>Right now:</b> {k.status || k.statusOther || "-"}</div>
                      <div><b>Matters most:</b> {list(k.ranked).join(", ") || "-"}</div>
                      <div><b>Time:</b> {k.time || "-"}</div>
                      <div><b>Education:</b> {k.education || "-"}</div>
                      <div><b>Financial advising:</b> {k.considered || "-"}</div>
                      <div><b>Career talk:</b> {k.interest || "-"}</div>
                    </>); })() : (<>
                    <div><b>Saving for:</b> {[...list(a.saving), a.savingOther].filter(Boolean).join(", ") || "-"}</div>
                    <div><b>Top 3:</b> {list(a.ranked).join(", ") || "-"}</div>
                    <div><b>Household role:</b> {a.role || "-"}</div>
                    <div><b>Dependents:</b> {a.dependents || "-"}</div>
                    <div><b>Money kept in:</b> {[...list(a.where), a.whereOther].filter(Boolean).join(", ") || "-"}</div>
                    <div><b>Satisfaction:</b> {a.satisfied || "-"}</div>
                    <div><b>Retirement:</b> {a.retirement || "-"}</div>
                    <div><b>Emergency cover:</b> {a.emergency || "-"}</div>
                    </>)}
                    <div><b>Contact by:</b> {list(a.contactBy).join(", ") || "-"} {a.contactWhen && `(${a.contactWhen})`}</div>
                    <div><b>Details:</b> {[c.gender, c.civilStatus, c.birthDate].filter(Boolean).join(", ") || "-"} · Consent: {consent ? "Yes" : "No"}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 md:col-span-2">
                      <label className="flex items-center gap-2">
                        <span className="text-muted">Owner</span>
                        <select value={r.advisor} onChange={(e) => reassign(r.id, e.target.value)} className="h-9 rounded-lg border border-line bg-white px-2">
                          {[r.advisor, ...advisors.filter((x) => x !== r.advisor)].map((x) => <option key={x}>{x}</option>)}
                        </select>
                      </label>
                      <label className="flex items-center gap-2">
                        <span className="text-muted">Event</span>
                        <select value={r.event_id} onChange={(e) => changeEvent(r, e.target.value)} className="h-9 max-w-64 rounded-lg border border-line bg-white px-2">
                          {!evName.has(r.event_id) && <option value={r.event_id}>{r.event_id ? (r.data.eventName || "Unknown event") : "No event (personal QR)"}</option>}
                          {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                        </select>
                      </label>
                      <button onClick={() => deleteOne(r)}
                        className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-accent">
                        <Trash2 size={15} /> Delete survey
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}

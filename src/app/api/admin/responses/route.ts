import { db, notConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

// Every survey, newest first, optionally for one event.
export async function GET(req: Request) {
  const sql = await db();
  if (!sql) return notConfigured();
  const q = new URL(req.url).searchParams;
  const event = q.get("event");
  // Personal-QR surveys (no event yet) taken on one Manila date, for gathering into an event.
  const personalOn = q.get("personalOn");
  if (personalOn) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(personalOn)) return Response.json({ error: "Pick a date." }, { status: 400 });
    const rows = await sql`SELECT id, event_id, advisor, data, created_at, reassigned_from FROM responses
                           WHERE event_id = '' AND (created_at AT TIME ZONE 'Asia/Manila')::date = ${personalOn}::date
                           ORDER BY advisor, created_at`;
    return Response.json({ responses: rows });
  }
  const rows = event
    ? await sql`SELECT id, event_id, advisor, data, created_at, reassigned_from FROM responses WHERE event_id = ${event} ORDER BY created_at DESC`
    : await sql`SELECT id, event_id, advisor, data, created_at, reassigned_from FROM responses ORDER BY created_at DESC LIMIT 2000`;
  return Response.json({ responses: rows });
}

// Move a survey to another advisor ({ id, advisor }), or every survey of one
// advisor ({ from, advisor }, optionally only for { event }). Any request still
// waiting for a moved survey is closed, since the AD has decided.
export async function PATCH(req: Request) {
  const sql = await db();
  if (!sql) return notConfigured();
  const b = (await req.json().catch(() => ({}))) as { id?: string; ids?: string[]; from?: string; event?: string; advisor?: string; toEvent?: string; gather?: string[] };

  // Tag the selected surveys to an event ({ ids, toEvent }). Only the event changes;
  // the advisor, answers and contact stay as they are.
  if (Array.isArray(b.ids) && b.toEvent) {
    const ev = await sql`SELECT id, name FROM events WHERE id = ${b.toEvent}`;
    if (!ev[0]) return Response.json({ error: "Event not found." }, { status: 404 });
    const ids = b.ids.filter((x) => typeof x === "string").slice(0, 2000);
    if (!ids.length) return Response.json({ error: "Choose surveys to tag." }, { status: 400 });
    const moved = await sql`UPDATE responses SET event_id = ${ev[0].id},
                              data = jsonb_set(data, '{eventName}', to_jsonb(${ev[0].name}::text))
                            WHERE id = ANY(${ids}) AND event_id <> ${ev[0].id} RETURNING id`;
    return Response.json({ ok: true, moved: moved.length });
  }

  // Move the selected surveys ({ ids, advisor }).
  if (Array.isArray(b.ids)) {
    const to = String(b.advisor ?? "").trim();
    const ids = b.ids.filter((x) => typeof x === "string").slice(0, 2000);
    if (!to || !ids.length) return Response.json({ error: "Choose surveys and an advisor." }, { status: 400 });
    const moved = await sql`UPDATE responses SET reassigned_from = COALESCE(reassigned_from, advisor), advisor = ${to}
                            WHERE id = ANY(${ids}) AND advisor <> ${to} RETURNING id`;
    const done = moved.map((r) => r.id as string);
    if (done.length) {
      await sql`UPDATE reassign_requests SET status = 'superseded', decided_at = now() WHERE response_id = ANY(${done}) AND status = 'pending'`;
    }
    return Response.json({ ok: true, moved: done.length });
  }

  // Gather personal-QR surveys into an event ({ ids, toEvent }). Only surveys with no event
  // move; the advisor, answers and contact stay as they are, so the leads keep working.
  if (Array.isArray(b.gather) && b.toEvent) {
    const ev = await sql`SELECT id, name FROM events WHERE id = ${b.toEvent}`;
    if (!ev[0]) return Response.json({ error: "Event not found." }, { status: 404 });
    const ids = b.gather.filter((x) => typeof x === "string").slice(0, 2000);
    if (!ids.length) return Response.json({ error: "Choose surveys to gather." }, { status: 400 });
    const moved = await sql`UPDATE responses SET event_id = ${ev[0].id},
                              data = jsonb_set(data, '{eventName}', to_jsonb(${ev[0].name}::text))
                            WHERE id = ANY(${ids}) AND event_id = '' RETURNING id`;
    return Response.json({ ok: true, moved: moved.length });
  }

  // Correct the event one survey belongs to ({ id, toEvent }).
  if (b.id && b.toEvent) {
    const ev = await sql`SELECT id, name FROM events WHERE id = ${b.toEvent}`;
    if (!ev[0]) return Response.json({ error: "Event not found." }, { status: 404 });
    const moved = await sql`UPDATE responses SET event_id = ${ev[0].id},
                              data = jsonb_set(data, '{eventName}', to_jsonb(${ev[0].name}::text))
                            WHERE id = ${b.id} AND event_id <> ${ev[0].id} RETURNING id`;
    return Response.json({ ok: true, moved: moved.length });
  }

  const advisor = String(b.advisor ?? "").trim();
  if (!advisor || (!b.id && !b.from)) return Response.json({ error: "Missing survey or advisor." }, { status: 400 });
  const moved = b.id
    ? await sql`UPDATE responses SET reassigned_from = COALESCE(reassigned_from, advisor), advisor = ${advisor}
                WHERE id = ${b.id} AND advisor <> ${advisor} RETURNING id`
    : await sql`UPDATE responses SET reassigned_from = COALESCE(reassigned_from, advisor), advisor = ${advisor}
                WHERE lower(advisor) = lower(${String(b.from)}) AND advisor <> ${advisor}
                  AND (${b.event ?? null}::text IS NULL OR event_id = ${b.event ?? null}) RETURNING id`;
  const ids = moved.map((r) => r.id as string);
  if (ids.length) {
    await sql`UPDATE reassign_requests SET status = 'superseded', decided_at = now() WHERE response_id = ANY(${ids}) AND status = 'pending'`;
  }
  return Response.json({ ok: true, moved: ids.length });
}

// Delete one survey (?id=...) and any move requests for it. The Loggers read leads
// live from here, so the lead disappears there too. There's no undo.
export async function DELETE(req: Request) {
  const sql = await db();
  if (!sql) return notConfigured();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!id) return Response.json({ error: "Missing survey." }, { status: 400 });
  await sql`DELETE FROM reassign_requests WHERE response_id = ${id}`;
  const gone = await sql`DELETE FROM responses WHERE id = ${id} RETURNING id`;
  if (!gone.length) return Response.json({ error: "That survey was already deleted." }, { status: 404 });
  return Response.json({ ok: true });
}

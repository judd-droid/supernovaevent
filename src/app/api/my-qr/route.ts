import { db, notConfigured, rememberMobile } from "@/lib/db";
import { PERSONAL_CAREER_TOKEN, PERSONAL_TOKEN, personalSurvey, qrSig } from "@/lib/qrsign";
import { deviceHasAdvisor } from "@/lib/advisor-cookie";

export const dynamic = "force-dynamic";

// The signed-in advisor's own QR link for an event: scans of it are their leads.
// Without an event id it is their personal code, tied to no event; those leads
// carry no event name. Behind the team passcode. Shown on screen only.
export async function GET(req: Request) {
  const sql = await db();
  if (!sql) return notConfigured();
  const p = new URL(req.url).searchParams;
  const id = p.get("id") ?? "";
  const advisor = (p.get("advisor") ?? "").trim();
  const mobile = (p.get("mobile") ?? "").trim();
  if (!advisor) return Response.json({ error: "Sign in as an advisor first." }, { status: 400 });
  // Only for an advisor this device has proved with their agent code.
  if (!(await deviceHasAdvisor(req, advisor))) {
    return Response.json({ error: "Confirm your agent code on this device to open your QR code.", reconfirm: true }, { status: 403 });
  }
  // The advisor's own number, remembered so it can fill in when they lead an event.
  await rememberMobile(sql, advisor, mobile).catch(() => {});
  if (!id) {
    // kind=career: the recruitment code (Career Survey); otherwise the sales code.
    const token = p.get("kind") === "career" ? PERSONAL_CAREER_TOKEN : PERSONAL_TOKEN;
    const s = await qrSig(token, advisor, mobile);
    if (!s) return Response.json({ error: "Personal QR codes aren't set up yet." }, { status: 503 });
    const q = new URLSearchParams({ a: advisor, ...(mobile ? { m: mobile } : {}), s });
    return Response.json({ name: "", active: true, survey: personalSurvey(token), path: `/e/${token}?${q}`, isLeader: false });
  }
  const rows = await sql`SELECT name, public_token, active, leader, survey FROM events WHERE id = ${id}`;
  const e = rows[0];
  if (!e) return Response.json({ error: "Event not found." }, { status: 404 });
  const s = await qrSig(e.public_token, advisor, mobile);
  if (!s) return Response.json({ error: "Personal QR codes aren't set up yet." }, { status: 503 });
  const q = new URLSearchParams({ a: advisor, ...(mobile ? { m: mobile } : {}), s });
  return Response.json({
    name: e.name, active: e.active, survey: e.survey, path: `/e/${e.public_token}?${q}`,
    isLeader: !!e.leader && String(e.leader).toLowerCase() === advisor.toLowerCase(),
  });
}

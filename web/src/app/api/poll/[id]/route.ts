import { NextResponse } from "next/server";

// Reader poll results and votes: /api/poll/<story documentId>. Passed on to the
// CMS with the reader's address (for its 20-votes-a-day limit).
const STRAPI_URL = (process.env.STRAPI_URL || "http://127.0.0.1:1337").replace(/\/$/, "");
const DOC = /^[a-z0-9]{10,40}$/;

async function pass(req: Request, id: string, vote: boolean) {
  if (!DOC.test(id)) return NextResponse.json({ error: { message: "Not found" } }, { status: 404 });
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  try {
    const res = await fetch(`${STRAPI_URL}/api/polls/${id}${vote ? "/vote" : ""}`, {
      method: vote ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "x-hl-site": process.env.PREVIEW_SECRET || "", "x-hl-ip": ip },
      body: vote ? JSON.stringify({ choice: String(((await req.json().catch(() => ({}))) as { choice?: string }).choice || "") }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: { message: "Voting is unavailable right now." } }, { status: 503 });
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return pass(req, (await params).id, false);
}
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return pass(req, (await params).id, true);
}

import { forward } from "@/lib/listings";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string; lead: string }> }) {
  const { id, lead } = await params;
  return forward(`/${encodeURIComponent(id)}/leads/${encodeURIComponent(lead)}`, { method: "PUT", json: true, body: await req.text() });
}

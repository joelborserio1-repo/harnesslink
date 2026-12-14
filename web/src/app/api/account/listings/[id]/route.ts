import { forward } from "@/lib/listings";

export const PUT = async (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  forward(`/${encodeURIComponent((await params).id)}`, { method: "PUT", json: true, body: await req.text() });

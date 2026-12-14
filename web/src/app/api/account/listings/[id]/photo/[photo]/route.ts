import { forward } from "@/lib/listings";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string; photo: string }> }) {
  const { id, photo } = await params;
  return forward(`/${encodeURIComponent(id)}/photo/${encodeURIComponent(photo)}`, { method: "DELETE" });
}

import { forward } from "@/lib/listings";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const photo = (await req.formData()).get("photo");
  const body = new FormData();
  if (photo instanceof File) body.set("photo", photo, "photo");
  return forward(`/${encodeURIComponent((await params).id)}/photo`, { method: "POST", body });
}

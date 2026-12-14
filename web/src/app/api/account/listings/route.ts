import { forward } from "@/lib/listings";

export const POST = async (req: Request) => forward("", { method: "POST", json: true, body: await req.text() });

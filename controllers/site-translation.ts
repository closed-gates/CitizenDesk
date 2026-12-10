import { translateToBangla } from "@/models/site-translation";

export async function translateRequest(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const texts = (body as { texts?: unknown })?.texts;
  const result = await translateToBangla(texts);
  return result.ok
    ? Response.json({ translations: result.translations })
    : Response.json({ error: result.error }, { status: result.status });
}

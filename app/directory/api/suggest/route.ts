// API route: autocomplete suggestions while the citizen types in the search bar.
// Returns JSON only; session check is in the controller.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { loadSuggestions } from "@/controllers/directory";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const data = await loadSuggestions(q);
  return NextResponse.json(data);
}

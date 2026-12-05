// API route: server-side Geoapify location autocomplete for the Office Locator search box.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { loadLocationSuggestions } from "@/controllers/offices";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const data = await loadLocationSuggestions(q);
  if (!data.authorized) {
    return NextResponse.json({ suggestions: [] }, { status: 401 });
  }
  return NextResponse.json({ suggestions: data.suggestions, error: data.error });
}

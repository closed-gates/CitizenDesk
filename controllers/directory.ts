// CONTROLLER: page loaders and API helpers for the government service directory.
// Only citizens may use the directory. Any other role gets a 404.
import { notFound } from "next/navigation";
import {
  CATEGORIES,
  CATEGORY_DESCRIPTIONS,
  countByCategory,
  getRelatedServices,
  getServiceDetail,
  searchServices,
  suggestServices,
} from "@/models/directory";
import { normaliseQuery } from "@/models/directory-search";
import { getPublishedFormGuideForService } from "@/models/form-guide";
import { walkthroughExists } from "@/models/walkthrough-record";
import { requireProfile } from "./session";

// Directory index: category cards with counts.
export async function loadDirectoryIndex() {
  const profile = await requireProfile();
  if (profile.role !== "CITIZEN") notFound();

  const counts = await countByCategory();
  return {
    viewer: { name: profile.name, role: profile.role },
    categories: CATEGORIES.map((cat) => ({
      slug: cat,
      label: cat.charAt(0).toUpperCase() + cat.slice(1),
      description: CATEGORY_DESCRIPTIONS[cat],
      count: counts[cat] ?? 0,
    })),
  };
}

// Search results page (also used for browsing a category).
export async function loadDirectorySearch(params: {
  query?: string;
  category?: string;
}) {
  const profile = await requireProfile();
  if (profile.role !== "CITIZEN") notFound();

  const { query = "", category } = params;
  const terms = normaliseQuery(query);

  const results = terms.length > 0 || category
    ? await searchServices(terms, category)
    : [];

  return {
    viewer: { name: profile.name, role: profile.role },
    query,
    category: category ?? null,
    results,
    total: results.length,
    categories: CATEGORIES.map((cat) => ({
      slug: cat,
      label: cat.charAt(0).toUpperCase() + cat.slice(1),
    })),
  };
}

// Service detail page.
export async function loadServiceDetail(slug: string) {
  const profile = await requireProfile();
  if (profile.role !== "CITIZEN") notFound();

  const service = await getServiceDetail(slug);
  if (!service) notFound();

  const [related, hasWalkthrough, formGuide] = await Promise.all([
    getRelatedServices(slug, service.category),
    walkthroughExists(slug),
    getPublishedFormGuideForService(slug),
  ]);

  return {
    viewer: { name: profile.name, role: profile.role },
    service,
    related,
    hasWalkthrough,
    formGuide,
  };
}

// API route: autocomplete suggestions while typing.
export async function loadSuggestions(query: string) {
  const profile = await requireProfile();
  if (profile.role !== "CITIZEN") return { suggestions: [] };

  const terms = normaliseQuery(query);
  const suggestions = await suggestServices(terms);
  return { suggestions };
}

export type DirectoryIndexData = Awaited<ReturnType<typeof loadDirectoryIndex>>;
export type DirectorySearchData = Awaited<ReturnType<typeof loadDirectorySearch>>;
export type ServiceDetailData = Awaited<ReturnType<typeof loadServiceDetail>>;

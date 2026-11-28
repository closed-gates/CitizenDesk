// Pure search helpers for the service directory. Import-free so `npm test` runs them directly.

const FILLER = new Set([
  "how", "to", "get", "a", "an", "the", "i", "my", "can", "do", "need",
  "want", "apply", "for", "of", "in", "on", "is", "what", "where", "online",
  "bangladesh", "bd", "govt", "government", "service", "services",
  "করতে", "কিভাবে", "কীভাবে", "করব", "আমি", "আমার", "পেতে", "পাব", "হয়", "হয়",
  "জন্য", "একটি", "একটা", "লাগবে", "চাই", "নিতে", "দরকার",
]);

// Map alternative spellings, abbreviations, and Bangla terms to canonical English search terms.
const SYNONYMS: Record<string, string[]> = {
  license: ["licence"],
  licence: ["license"],
  nid: ["national", "id", "voter"],
  voter: ["national", "id", "nid"],
  mrp: ["passport"],
  epassport: ["passport"],
  brc: ["birth", "certificate"],
  brta: ["driving", "licence", "vehicle"],
  driver: ["driving"],
  car: ["vehicle"],
  motorcycle: ["vehicle", "driving"],
  bike: ["vehicle", "driving"],
  nbr: ["tax", "tin", "vat"],
  etax: ["tax", "return"],
  bin: ["vat"],
  namjari: ["mutation", "land"],
  khatian: ["mutation", "land"],
  deed: ["registration", "land"],
  rjsc: ["company", "registration"],
  irc: ["import", "registration"],
  pcc: ["police", "clearance"],
  ssc: ["education", "certificate"],
  hsc: ["education", "certificate"],
  desco: ["electricity"],
  dpdc: ["electricity"],
  breb: ["electricity"],
  titas: ["gas"],
  // Bangla terms
  "পাসপোর্ট": ["passport"],
  "ই-পাসপোর্ট": ["passport"],
  "জাতীয়": ["national", "id"],
  "জাতীয়": ["national", "id"],
  "পরিচয়পত্র": ["national", "id"],
  "পরিচয়পত্র": ["national", "id"],
  "ভোটার": ["national", "id"],
  "এনআইডি": ["national", "id"],
  "জন্ম": ["birth"],
  "নিবন্ধন": ["registration", "birth"],
  "ড্রাইভিং": ["driving"],
  "লাইসেন্স": ["licence"],
  "গাড়ি": ["vehicle"],
  "গাড়ি": ["vehicle"],
  "টিন": ["tin", "tax"],
  "কর": ["tax"],
  "আয়কর": ["income", "tax"],
  "আয়কর": ["income", "tax"],
  "ভ্যাট": ["vat"],
  "জমি": ["land"],
  "নামজারি": ["mutation", "namjari", "land"],
  "খতিয়ান": ["land", "mutation"],
  "খতিয়ান": ["land", "mutation"],
  "দলিল": ["land", "deed"],
  "ট্রেড": ["trade", "licence"],
  "ব্যবসা": ["business", "trade", "company"],
  "কোম্পানি": ["company"],
  "আমদানি": ["import"],
  "স্বাস্থ্য": ["health", "medical"],
  "মেডিকেল": ["medical"],
  "ওষুধ": ["drug"],
  "ফার্মেসি": ["drug"],
  "শিক্ষা": ["education", "scholarship"],
  "বৃত্তি": ["scholarship"],
  "সার্টিফিকেট": ["certificate"],
  "বিদ্যুৎ": ["electricity"],
  "গ্যাস": ["gas"],
  "পুলিশ": ["police", "clearance"],
  "ক্লিয়ারেন্স": ["clearance"],
  "ক্লিয়ারেন্স": ["clearance"],
  "সত্যায়ন": ["attestation"],
  "সত্যায়ন": ["attestation"],
};

export function normaliseQuery(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[^\w\s\u0980-\u09FF-]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !FILLER.has(t));
}

export function expandTerms(tokens: string[]): string[] {
  const expanded = new Set<string>();
  for (const token of tokens) {
    expanded.add(token);
    const mapped = SYNONYMS[token];
    if (mapped) {
      for (const m of mapped) expanded.add(m);
    }
  }
  return [...expanded];
}

// Levenshtein distance for typo forgiveness (e.g. "pasport" -> "passport").
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 99;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function fuzzyMatchesWords(term: string, words: string[]): boolean {
  if (term.length < 4) return false;
  const maxDist = term.length >= 7 ? 2 : 1;
  return words.some((w) => w.length >= 4 && editDistance(term, w) <= maxDist);
}

export function scoreServiceMatch(
  service: { name: string; summary: string; agency: string; category?: string },
  rawTokens: string[],
): number {
  if (rawTokens.length === 0) return 1;
  const terms = expandTerms(rawTokens);
  const nameLower = service.name.toLowerCase();
  const categoryLower = (service.category ?? "").toLowerCase();
  const haystack = `${service.name} ${service.summary} ${service.agency} ${categoryLower}`.toLowerCase();
  const nameWords = nameLower.split(/[^a-z0-9]+/).filter(Boolean);
  const allWords = haystack.split(/[^a-z0-9]+/).filter(Boolean);

  let score = 0;
  for (const term of terms) {
    if (nameLower.includes(term)) score += 10;
    else if (categoryLower && categoryLower === term) score += 6;
    else if (haystack.includes(term)) score += 4;
    else if (fuzzyMatchesWords(term, nameWords)) score += 5;
    else if (fuzzyMatchesWords(term, allWords)) score += 2;
  }
  return score;
}

const MAX_ITEMS = 60;
const MAX_CHARACTERS = 12000;
const MAX_REQUEST_CHARACTERS = 1000;
const CACHE_LIMIT = 5000;
const LECTO_ENDPOINT = "https://api.lecto.ai/v1/translate/text";
const translationCache = new Map<string, string>();

type LectoResult = { translations?: { to?: string; translated?: unknown }[] };

function isUsableTranslation(source: string, translated: string) {
  return translated.trim().length > 0 &&
    !/(here.{0,24}translation|translation into (?:bengali|bangla)|only (?:output|return) (?:the )?translation|translate (?:the following|this text))/i.test(translated) &&
    (!/[A-Za-z]/.test(source) || /[\p{L}\p{N}]/u.test(translated));
}
function rememberTranslation(source: string, translated: string) {
  if (translationCache.size >= CACHE_LIMIT) translationCache.delete(translationCache.keys().next().value!);
  translationCache.set(source, translated);
}

async function translateBatch(texts: string[], key: string) {
  const response = await fetch(LECTO_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key },
    body: JSON.stringify({ texts, to: ["bn"], from: "en" }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw {
      status: response.status === 429 ? 429 : response.status >= 500 ? 503 : 502,
      error: response.status === 401
        ? "Lecto rejected LECTO_API_KEY."
        : response.status === 429
          ? "Lecto's request limit has been reached. Try again shortly."
          : response.status >= 500
            ? "Lecto translation is temporarily unavailable."
            : "Lecto rejected the translation request.",
    };
  }

  const result = await response.json() as LectoResult;
  const translated = result.translations?.find((item) => item.to === "bn")?.translated;
  if (!Array.isArray(translated) || translated.length !== texts.length ||
    translated.some((text) => typeof text !== "string")) {
    throw { status: 502, error: "Lecto returned an incomplete translation." };
  }
  return translated as string[];
}

export async function translateToBangla(texts: unknown) {
  if (!Array.isArray(texts) || texts.length > MAX_ITEMS || texts.some((text) => typeof text !== "string")) {
    return { ok: false as const, status: 400, error: "Send up to 60 text strings." };
  }
  const values = texts as string[];
  if (values.join("").length > MAX_CHARACTERS) return { ok: false as const, status: 413, error: "Text batch is too large." };
  if (!values.length) return { ok: true as const, translations: [] };
  const key = process.env.LECTO_API_KEY;
  if (!key) return { ok: false as const, status: 503, error: "Add LECTO_API_KEY to .env.local to enable Bangla translation." };

  const translations = values.slice();
  const pending = new Map<string, number[]>();
  values.forEach((text, index) => {
    const cached = translationCache.get(text);
    if (cached !== undefined && isUsableTranslation(text, cached)) translations[index] = cached;
    else {
      if (cached !== undefined) translationCache.delete(text);
      if (text.trim()) pending.set(text, [...(pending.get(text) ?? []), index]);
    }
  });

  const items = [...pending].map(([text, indexes]) => ({ text, indexes }));
  const batches: typeof items[] = [];
  let batch: typeof items = [];
  let characters = 0;
  for (const item of items) {
    if (item.text.length > MAX_REQUEST_CHARACTERS) {
      return { ok: false as const, status: 413, error: "A text item exceeds Lecto's 1,000-character request limit." };
    }
    if (characters + item.text.length > MAX_REQUEST_CHARACTERS) {
      batches.push(batch);
      batch = [];
      characters = 0;
    }
    batch.push(item);
    characters += item.text.length;
  }
  if (batch.length) batches.push(batch);

  try {
    for (const [batchIndex, group] of batches.entries()) {
      if (batchIndex) await new Promise((resolve) => setTimeout(resolve, 1000));
      const result = await translateBatch(group.map((item) => item.text), key);
      group.forEach((item, index) => {
        const translated = result[index];
        if (isUsableTranslation(item.text, translated)) rememberTranslation(item.text, translated);
        else translationCache.delete(item.text);
        item.indexes.forEach((target) => { translations[target] = translated; });
      });
    }
    return { ok: true as const, translations };
  } catch (error) {
    const failure = error as { status?: number; error?: string };
    return {
      ok: false as const,
      status: failure.status ?? 502,
      error: failure.error ?? "Could not reach Lecto. Check the connection and try again.",
    };
  }
}
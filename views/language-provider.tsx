"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

type LanguageContextValue = { bangla: boolean; toggle: () => void };
const LanguageContext = createContext<LanguageContextValue>({ bangla: false, toggle: () => {} });
const textOrigins = new WeakMap<Text, { original: string; translated?: string }>();
const attributeOrigins = new WeakMap<Element, Map<string, { original: string; translated?: string }>>();
let translationVersion = 0;
function isUsableTranslation(source: string, translated: string) {
  return translated.trim().length > 0 &&
    !/(here.{0,24}translation|translation into (?:bengali|bangla)|only (?:output|return) (?:the )?translation|translate (?:the following|this text))/i.test(translated) &&
    (!/[A-Za-z]/.test(source) || /[\p{L}\p{N}]/u.test(translated));
}


export function useSiteLanguage() {
  return useContext(LanguageContext);
}

function translatableNodes() {
  const targets: { original: string; apply: (value: string) => void }[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node as Text;
    const parent = text.parentElement;
    let origin = textOrigins.get(text);
    if (origin?.translated === text.data) continue;
    if (origin && text.data !== origin.original) origin = { original: text.data };
    if (!origin) origin = { original: text.data };
    if (!parent || parent.closest("script,style,noscript,textarea,[contenteditable=true],[data-no-translate]") || !origin.original.trim()) continue;
    textOrigins.set(text, origin);
    targets.push({
      original: origin.original,
      apply: (translated) => { origin!.translated = translated; if (text.isConnected) text.data = translated; },
    });
  }
  for (const element of document.body.querySelectorAll<HTMLElement>("input[placeholder], textarea[placeholder], img[alt], [title], [aria-label], input[type=button][value], input[type=submit][value]")) {
    if (element.closest("[data-no-translate]")) continue;
    const attributes = attributeOrigins.get(element) ?? new Map<string, { original: string; translated?: string }>();
    for (const key of ["placeholder", "alt", "title", "aria-label", "value"]) {
      const current = element.getAttribute(key);
      let origin = attributes.get(key);
      if (origin?.translated === current) continue;
      if (origin && current !== origin.original) origin = { original: current ?? "" };
      if (!origin) origin = { original: current ?? "" };
      const value = origin.original;
      if (!value?.trim()) continue;
      attributes.set(key, origin);
      targets.push({
        original: value,
        apply: (translated) => { origin!.translated = translated; element.setAttribute(key, translated); },
      });
    }
    attributeOrigins.set(element, attributes);
  }
  return targets;
}

async function translatePage(version: number) {
  const targets = translatableNodes();
  let hadInvalid = false;
  for (let start = 0; start < targets.length; start += 60) {
    const batch = targets.slice(start, start + 60);
    const response = await fetch("/api/translate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ texts: batch.map((item) => item.original) }),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => null) as { error?: string } | null;
      throw new Error(result?.error ?? "Bangla translation is temporarily unavailable.");
    }
    const result = await response.json() as { translations?: unknown };
    const translatedItems = result.translations;
    if (!Array.isArray(translatedItems) || translatedItems.length !== batch.length ||
      translatedItems.some((text) => typeof text !== "string")) {
      throw new Error("Lecto returned an incomplete translation.");
    }
    if (version !== translationVersion) return hadInvalid;
    batch.forEach((item, index) => {
      const translated = translatedItems[index] as string;
      if (isUsableTranslation(item.original, translated)) item.apply(translated);
      else {
        item.apply(item.original);
        hadInvalid = true;
      }
    });
  }
  return hadInvalid;
}
function restoreEnglish() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node as Text;
    const original = textOrigins.get(text)?.original;
    if (original !== undefined) text.data = original;
  }
  for (const element of document.body.querySelectorAll<HTMLElement>("input[placeholder], textarea[placeholder], img[alt], [title], [aria-label], input[type=button][value], input[type=submit][value]")) {
    for (const [key, value] of attributeOrigins.get(element) ?? []) element.setAttribute(key, value.original);
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [bangla, setBangla] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    localStorage.removeItem("citizendesk-bn-translations-v2");
    const saved = localStorage.getItem("citizendesk-language") === "bn";
    queueMicrotask(() => {
      setBangla(saved);
      document.documentElement.lang = saved ? "bn" : "en";
    });
  }, []);
  const toggle = useCallback(() => {
    setError("");
    setBangla((current) => !current);
  }, []);

  useEffect(() => {
    const version = ++translationVersion;
    localStorage.setItem("citizendesk-language", bangla ? "bn" : "en");
    document.documentElement.lang = bangla ? "bn" : "en";
    if (!bangla) {
      restoreEnglish();
      return;
    }
    let queued = false;
    let translating = false;
    let changedDuringTranslation = false;
    const scan = () => {
      if (translating) {
        changedDuringTranslation = true;
        return;
      }
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        translating = true;
        void translatePage(version).then((hadInvalid) => {
          if (version === translationVersion) setError(hadInvalid ? "Some text could not be translated and remains in English." : "");
        }).catch((error: unknown) => {
          if (version !== translationVersion) return;
          setError(error instanceof Error ? error.message : "Bangla translation is temporarily unavailable.");
        }).finally(() => {
          translating = false;
          if (changedDuringTranslation) {
            changedDuringTranslation = false;
            scan();
          }
        });
      });
    };
    scan();
    const observer = new MutationObserver(scan);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
      translationVersion++;
    };
  }, [bangla]);

  return (
    <LanguageContext.Provider value={{ bangla, toggle }}>
      {children}
      {error && <p className="fixed right-4 bottom-4 z-[70] rounded-lg border border-line bg-frame px-4 py-3 text-sm text-ink shadow-card" role="status">{error}</p>}
    </LanguageContext.Provider>
  );
}

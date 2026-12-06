"use client";
// VIEW: the questionnaire. The server builds the checklist (controllers/checklist-actions.ts);
// this collects answers, lets citizens check off documents, and warns before leaving with unsaved progress.

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { checklistAction } from "@/controllers/checklist-actions";
import type { ChecklistState } from "@/controllers/types";
import type { Answers, Question } from "@/models/checklist";

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((item) => setB.has(item));
}

export function ChecklistForm({
  serviceSlug,
  canSave,
  questions,
  savedAnswers,
  savedCheckedKeys,
  initial,
}: {
  serviceSlug: string;
  canSave: boolean; // citizens only; staff build the checklist to preview it
  questions: Question[];
  savedAnswers: Answers | null;
  savedCheckedKeys: string[];
  initial: ChecklistState;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const pendingNavRef = useRef<string | null>(null);
  const [answers, setAnswers] = useState<Answers>(savedAnswers ?? {});
  const [checkedKeys, setCheckedKeys] = useState<string[]>(savedCheckedKeys);
  const [lastSavedCheckedKeys, setLastSavedCheckedKeys] = useState<string[]>(savedCheckedKeys);
  const [hasSavedChecklist, setHasSavedChecklist] = useState<boolean>(Boolean(savedAnswers));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [resetCount, setResetCount] = useState(0);
  const [pendingNavUrl, setPendingNavUrl] = useState<string | null>(null);

  const [state, formAction, pending] = useActionState(
    async (prev: ChecklistState, formData: FormData) => {
      const next = await checklistAction(prev, formData);
      if (next?.items) setCheckedKeys(next.checkedKeys ?? []);
      if (next?.saved) {
        const savedKeys = next.checkedKeys ?? [];
        setHasSavedChecklist(true);
        setConfirmDelete(false);
        setLastSavedCheckedKeys(savedKeys);
        setCheckedKeys(savedKeys);
        if (pendingNavRef.current) {
          const target = pendingNavRef.current;
          pendingNavRef.current = null;
          setPendingNavUrl(null);
          router.push(target);
        }
      } else if (next?.deleted) {
        pendingNavRef.current = null;
        setHasSavedChecklist(false);
        setConfirmDelete(false);
        setAnswers({});
        setCheckedKeys([]);
        setLastSavedCheckedKeys([]);
        setPendingNavUrl(null);
        setResetCount((c) => c + 1);
      } else if (next?.error) {
        pendingNavRef.current = null;
      }
      return next;
    },
    initial,
  );

  const visibleItems = state?.items ?? [];
  const validIds = new Set(visibleItems.map((item) => item.id));
  const activeCheckedKeys = checkedKeys.filter((key) => validIds.has(key));
  const hasUnsavedChanges =
    canSave && Boolean(state?.items) && !sameSet(activeCheckedKeys, lastSavedCheckedKeys);
  const showSaveButton = !hasSavedChecklist || hasUnsavedChanges || !state?.saved;

  // Warn on browser tab close / reload when there are unsaved checklist changes.
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedChanges]);

  // Intercept in-app link clicks when there are unsaved checklist changes.
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const nextPath = `${url.pathname}${url.search}${url.hash}`;
      const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextPath === currentPath) return;

      event.preventDefault();
      event.stopPropagation();
      setPendingNavUrl(nextPath);
    };
    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [hasUnsavedChanges]);

  // Display only: a follow-up question (re-issue reason) shows once its earlier answer matches.
  // The server ignores answers to questions that are not asked (parseAnswers).
  const asked = (q: Question) =>
    !q.showWhen || Object.entries(q.showWhen).every(([k, allowed]) => allowed.includes(answers[k]));

  function track(event: React.FormEvent<HTMLFormElement>) {
    const next: Answers = {};
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (key !== "checked" && key !== "service" && typeof value === "string") next[key] = value;
    }
    setAnswers(next);
  }

  // Submitted by hand so the chosen answers stay selected, and so we know which button was used.
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => formAction(formData));
  }

  function toggleDocument(id: string) {
    setCheckedKeys((prev) => (prev.includes(id) ? prev.filter((k) => k !== id) : [...prev, id]));
  }

  function triggerSaveAndContinue() {
    if (!formRef.current) return;
    pendingNavRef.current = pendingNavUrl;
    const formData = new FormData(formRef.current);
    formData.set("intent", "save");
    startTransition(() => formAction(formData));
  }

  const checkedCount = activeCheckedKeys.length;

  return (
    <div className="mt-8 grid items-start gap-4 lg:grid-cols-12">
      <form
        id="checklist-form"
        key={resetCount}
        ref={formRef}
        onChange={track}
        onSubmit={submit}
        className="panel space-y-6 p-5 sm:p-6 lg:col-span-5"
      >
        <input type="hidden" name="service" value={serviceSlug} />
        {activeCheckedKeys.map((key) => (
          <input key={key} type="hidden" name="checked" value={key} />
        ))}
        <h2 className="text-lg font-semibold">About your application</h2>
        {questions.map((question) => (
          <fieldset key={question.key} hidden={!asked(question)} disabled={!asked(question)}>
            <legend className="field-label">{question.label}</legend>
            <div className="mt-2 grid gap-2">
              {question.options.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-line-choice bg-frame px-3.5 py-2.5 transition-colors duration-150 has-checked:border-selected has-checked:bg-selected-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
                >
                  <input
                    type="radio"
                    name={question.key}
                    value={option.value}
                    required
                    defaultChecked={resetCount === 0 && savedAnswers?.[question.key] === option.value}
                    className="size-4 accent-selected outline-none"
                  />
                  <span className="text-item">{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <p
          role="alert"
          className={
            state?.error ? "rounded-xl bg-danger-surface px-3.5 py-2.5 text-sm font-medium text-danger" : "sr-only"
          }
        >
          {state?.error}
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button type="submit" name="intent" value="build" disabled={pending} className="btn btn-primary">
            {pending ? "Working…" : "Show my checklist"}
          </button>
          {canSave && (
            <button type="submit" name="intent" value="save" disabled={pending} className="btn btn-secondary">
              Save to my dashboard
            </button>
          )}
        </div>
      </form>

      <section aria-live="polite" className="lg:col-span-7">
        {state?.items ? (
          <div className="panel p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">
                  {state.items.length === 1 ? "You need 1 document" : `You need ${state.items.length} documents`}
                </h2>
                <p className="mt-0.5 text-sm text-secondary">
                  {checkedCount} of {state.items.length} checked
                </p>
              </div>
              {hasUnsavedChanges ? (
                <p className="text-sm font-medium text-notice-ink">Unsaved progress</p>
              ) : (
                state.saved && <p className="text-sm font-medium text-verified">Saved to your dashboard</p>
              )}
            </div>

            <ol className="mt-3">
              {state.items.map((item) => {
                const isChecked = activeCheckedKeys.includes(item.id);
                return (
                  <li key={item.id} className="border-b border-line-item last:border-0">
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-3 transition-colors duration-150 hover:bg-hover">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleDocument(item.id)}
                        className="sr-only"
                      />
                      <span
                        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${isChecked
                          ? "border-selected bg-selected text-white"
                          : "border-line-choice bg-frame text-transparent"
                          }`}
                        aria-hidden="true"
                      >
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="m2.5 6.5 2.2 2L9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <div>
                        <p className={`font-medium ${isChecked ? "text-secondary line-through" : "text-ink"}`}>
                          {item.name}
                          {!item.required && <span className="font-normal text-secondary"> (optional)</span>}
                        </p>
                        {item.detail && <p className="text-sm text-secondary">{item.detail}</p>}
                      </div>
                    </label>
                  </li>
                );
              })}
            </ol>

            {canSave && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-item pt-4">
                <p className="text-xs text-secondary">
                  {hasUnsavedChanges
                    ? "You have unsaved changes. Save your progress before leaving."
                    : "Click any document above to check it off as you gather it."}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {hasSavedChecklist &&
                    (confirmDelete ? (
                      <>
                        <button
                          type="submit"
                          form="checklist-form"
                          name="intent"
                          value="delete"
                          formNoValidate
                          disabled={pending}
                          className="btn btn-sm bg-danger text-white hover:opacity-90"
                        >
                          {pending ? "Deleting…" : "Confirm delete"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          disabled={pending}
                          className="btn btn-secondary btn-sm"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        disabled={pending}
                        className="btn btn-secondary btn-sm text-danger"
                      >
                        Delete checklist
                      </button>
                    ))}
                  {showSaveButton && (
                    <button
                      type="submit"
                      form="checklist-form"
                      name="intent"
                      value="save"
                      disabled={pending}
                      className="btn btn-primary btn-sm"
                    >
                      {pending ? "Saving…" : "Save progress"}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line-step p-6 text-secondary">
            {state?.deleted ? (
              <p className="font-medium text-ink">
                Saved checklist deleted. Answer the questions and choose{" "}
                <span className="font-semibold text-label">Show my checklist</span> to build a new one.
              </p>
            ) : (
              <>
                Answer the questions and choose <span className="font-semibold text-label">Show my checklist</span>.
                Your list of documents appears here. You upload the same documents when you fill in the application
                form.
              </>
            )}
          </div>
        )}
      </section>

      {pendingNavUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-checklist-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="panel w-full max-w-md space-y-4 p-6">
            <h3 id="unsaved-checklist-title" className="text-lg font-semibold text-heading">
              Unsaved checklist progress
            </h3>
            <p className="text-sm text-secondary">
              You have checked or unchecked documents without saving. Save your progress to continue, or leave without
              saving.
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingNavUrl(null)}
                disabled={pending}
                className="btn btn-secondary btn-sm"
              >
                Stay on page
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingNavUrl;
                  setPendingNavUrl(null);
                  router.push(target);
                }}
                disabled={pending}
                className="btn btn-secondary btn-sm"
              >
                Leave without saving
              </button>
              <button
                type="button"
                onClick={triggerSaveAndContinue}
                disabled={pending}
                className="btn btn-primary btn-sm"
              >
                {pending ? "Saving…" : "Save & continue"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

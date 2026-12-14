"use client";
// VIEW: interactive walkthrough — numbered steps, online/in-person filter, progress checkboxes.
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { resetWalkthroughProgress, toggleWalkthroughStep } from "@/controllers/walkthrough-actions";
import type { WalkthroughData } from "@/controllers/walkthrough";
import type { WalkthroughMode } from "@/models/walkthrough-definitions";
import { VerificationBadge } from "./verification-badge";
import { WalkthroughIcon } from "./walkthrough-icons";

type Filter = "all" | WalkthroughMode;
type Language = "EN" | "BN";

export function WalkthroughGuide({
  canSave,
  service,
  guide,
  completedStepKeys: initialCompleted,
  progress: initialProgress,
}: Omit<WalkthroughData, "viewer">) {
  const [completed, setCompleted] = useState(initialCompleted);
  const [percent, setPercent] = useState(initialProgress.percent);
  const [remaining, setRemaining] = useState(initialProgress.remaining);
  const [expanded, setExpanded] = useState<string[]>(() => {
    const current = initialProgress.currentKey ?? guide.steps[0]?.key;
    return current ? [current] : [];
  });
  const [filter, setFilter] = useState<Filter>("all");
  const [language, setLanguage] = useState<Language>("EN");
  const [showReset, setShowReset] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const bengali = language === "BN";
  const steps = guide.steps;
  const visibleSteps = useMemo(
    () => steps.filter((step) => filter === "all" || step.mode === filter),
    [filter, steps],
  );
  const currentKey = steps.find((step) => !completed.includes(step.key))?.key ?? null;
  const allVisibleExpanded =
    visibleSteps.length > 0 && visibleSteps.every((step) => expanded.includes(step.key));

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2300);
  };

  const toggleExpand = (key: string) =>
    setExpanded((items) => (items.includes(key) ? items.filter((item) => item !== key) : [...items, key]));

  function canToggleStep(key: string) {
    const index = steps.findIndex((step) => step.key === key);
    if (index < 0) return false;
    if (completed.includes(key)) {
      return steps.slice(index + 1).every((step) => !completed.includes(step.key));
    }
    return steps.slice(0, index).every((step) => completed.includes(step.key));
  }

  const onToggleStep = (key: string) => {
    if (!canSave) {
      setError("Only citizen accounts can save walkthrough progress.");
      return;
    }
    if (!canToggleStep(key)) {
      setError(
        completed.includes(key)
          ? "Undo later steps first, or only uncheck the latest completed step."
          : "Complete the earlier steps before marking this one as done.",
      );
      return;
    }
    setError("");
    const previous = completed;
    const previousPercent = percent;
    const optimistic = completed.includes(key) ? completed.filter((item) => item !== key) : [...completed, key];
    setCompleted(optimistic);
    setPercent(Math.round((optimistic.length / steps.length) * 100));
    startTransition(async () => {
      const formData = new FormData();
      formData.set("service", service.slug);
      formData.set("step", key);
      const result = await toggleWalkthroughStep(null, formData);
      if (result?.error) {
        setCompleted(previous);
        setPercent(previousPercent);
        setError(result.error);
        return;
      }
      if (result?.completedStepKeys) setCompleted(result.completedStepKeys);
      if (typeof result?.percent === "number") setPercent(result.percent);
      if (result?.remaining) setRemaining(result.remaining);
      notify(result?.message ?? "Progress saved");
    });
  };

  const onReset = () => {
    if (!canSave) return;
    setShowReset(false);
    setError("");
    startTransition(async () => {
      const formData = new FormData();
      formData.set("service", service.slug);
      const result = await resetWalkthroughProgress(null, formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setCompleted([]);
      setPercent(0);
      setRemaining(result?.remaining ?? remaining);
      setExpanded(steps[0] ? [steps[0].key] : []);
      notify(result?.message ?? "Progress reset");
    });
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/walkthrough" className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
          <WalkthroughIcon className="rotate-180" name="arrow" size={16} /> All walkthroughs
        </Link>
        <div className="flex rounded-full border border-line-choice bg-frame p-1 text-xs font-semibold" aria-label="Language">
          <button
            type="button"
            className={`rounded-full px-3 py-1.5 transition-colors duration-150 ${!bengali ? "bg-selected text-white" : "text-secondary"}`}
            onClick={() => setLanguage("EN")}
          >
            EN
          </button>
          <button
            type="button"
            className={`rounded-full px-3 py-1.5 transition-colors duration-150 ${bengali ? "bg-selected text-white" : "text-secondary"}`}
            onClick={() => setLanguage("BN")}
          >
            বাংলা
          </button>
        </div>
      </div>

      <section className="mb-8">
        <span className="mb-3 block text-xs font-bold tracking-[0.16em] text-brand">
          {bengali ? "ধাপে ধাপে নির্দেশিকা" : "STEP-BY-STEP GUIDE"}
        </span>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-[2.75rem]">
          {bengali ? guide.bnTitle : guide.title}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-muted">{bengali ? guide.bnIntro : guide.intro}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <VerificationBadge verifiedAt={service.verifiedAt} />
          <a
            className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
            href={guide.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            {guide.sourceLabel} <WalkthroughIcon name="external" size={14} />
          </a>
        </div>
      </section>

      <section className="timeline-card relative overflow-hidden rounded-[20px] px-6 py-7 md:px-9 md:py-8">
        <div className="pointer-events-none absolute -right-16 -top-28 size-80 rounded-full border-[52px] border-white/[0.035]" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold tracking-[0.17em] text-timeline-eyebrow">YOUR PROGRESS</span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight md:text-[1.875rem]">
              {completed.length} of {steps.length} steps completed
            </h2>
            <p className="mt-2 text-sm text-timeline-detail">
              Estimated time remaining: {remaining}
            </p>
          </div>
          <span className="rounded-full bg-white/[0.13] px-4 py-2 text-sm font-bold backdrop-blur">{percent}%</span>
        </div>
        <div className="relative mt-7 h-2 overflow-hidden rounded-full bg-white/[0.13]">
          <div className="h-full rounded-full bg-white transition-all duration-500 ease-out" style={{ width: `${percent}%` }} />
        </div>
        <div className="relative mt-7 grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((step, index) => {
            const done = completed.includes(step.key);
            const active = currentKey === step.key;
            return (
              <div className="relative flex justify-center" key={step.key}>
                {index > 0 && (
                  <span
                    className={`absolute right-1/2 top-1/2 h-px w-full -translate-y-1/2 ${done ? "bg-step-done" : "bg-white/30"}`}
                  />
                )}
                <span
                  className={`relative z-10 grid size-8 place-items-center rounded-full border text-xs font-bold transition-all ${
                    done
                      ? "border-step-done bg-step-done text-white"
                      : active
                        ? "border-white bg-white text-timeline-dark shadow-md"
                        : "border-white/60 bg-timeline-light text-white"
                  }`}
                >
                  {done ? <WalkthroughIcon name="check" size={16} strokeWidth={2.6} /> : index + 1}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {!canSave && (
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-line-protect bg-protect px-4 py-3 text-sm text-notice-ink">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-shield text-brand">
            <WalkthroughIcon name="user" size={17} />
          </span>
          <span>You are previewing this guide. Only citizen accounts can tick steps and save progress.</span>
        </div>
      )}

      {error && (
        <p className="mt-4 rounded-xl bg-danger-surface px-4 py-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      <section className="mt-8 flex flex-col justify-between gap-4 border-b border-line-divider pb-6 md:flex-row md:items-center">
        <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Filter steps">
          {(
            [
              ["all", "All steps"],
              ["online", "Online"],
              ["person", "In-person"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors duration-150 ${
                filter === value
                  ? "border-selected bg-selected-surface text-selected"
                  : "border-line-choice bg-frame text-item hover:bg-input"
              }`}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-5 md:justify-end">
          {canSave && (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:text-primary"
              onClick={() => setShowReset(true)}
              disabled={pending || completed.length === 0}
            >
              <WalkthroughIcon name="rotate" size={15} /> Reset progress
            </button>
          )}
          <button
            type="button"
            aria-pressed={allVisibleExpanded}
            className="flex items-center gap-2 text-sm font-medium text-label"
            onClick={() =>
              setExpanded((items) =>
                allVisibleExpanded
                  ? items.filter((key) => !visibleSteps.some((step) => step.key === key))
                  : [...new Set([...items, ...visibleSteps.map((step) => step.key)])],
              )
            }
          >
            <span className={`relative h-6 w-11 rounded-full transition-colors ${allVisibleExpanded ? "bg-selected" : "bg-line-step"}`}>
              <span
                className={`absolute top-1 size-4 rounded-full bg-frame shadow-sm transition-all ${allVisibleExpanded ? "left-6" : "left-1"}`}
              />
            </span>
            Expand all
          </button>
        </div>
      </section>

      <div className="mt-7 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className="relative space-y-4 before:absolute before:top-8 before:bottom-8 before:left-6 before:w-px before:bg-line-protect md:before:left-[27px]">
          {visibleSteps.map((step) => {
            const number = steps.findIndex((item) => item.key === step.key) + 1;
            const done = completed.includes(step.key);
            const active = currentKey === step.key;
            const open = expanded.includes(step.key);
            return (
              <article
                key={step.key}
                className={`step-card relative overflow-hidden rounded-2xl border shadow-card transition-all ${
                  done
                    ? "border-line-protect ring-4 ring-shield"
                    : active
                      ? "border-selected bg-selected-surface"
                      : "border-line bg-frame"
                } ${active ? "before:absolute before:top-0 before:bottom-0 before:left-0 before:w-1 before:bg-selected" : ""}`}
              >
                <div
                  className="cursor-pointer px-4 py-5 pl-[66px] md:px-6 md:py-6 md:pl-[78px]"
                  onClick={() => toggleExpand(step.key)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      toggleExpand(step.key);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-expanded={open}
                >
                  <span
                    className={`absolute top-5 left-3 z-10 grid size-10 place-items-center rounded-full border-2 text-sm font-bold md:top-6 md:left-2 md:size-11 ${
                      done
                        ? "border-selected bg-selected text-white"
                        : active
                          ? "border-selected bg-frame text-selected"
                          : "border-line-step bg-frame text-secondary"
                    }`}
                  >
                    {done ? <WalkthroughIcon name="check" size={20} strokeWidth={2.5} /> : number}
                  </span>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.08em] ${
                            step.mode === "online"
                              ? "bg-accent-surface text-primary"
                              : "border border-primary bg-frame text-primary"
                          }`}
                        >
                          <WalkthroughIcon name={step.mode === "online" ? "globe" : "pin"} size={13} />
                          {step.mode === "online" ? "ONLINE" : "IN-PERSON"}
                        </span>
                        {active && (
                          <span className="text-[10px] font-bold tracking-[0.1em] text-selected uppercase">
                            Current step
                          </span>
                        )}
                      </div>
                      <h3 className={`text-base font-semibold leading-6 md:text-[17px] ${done ? "text-secondary" : "text-ink"}`}>
                        {bengali ? step.bnTitle : step.title}
                      </h3>
                      <p className={`mt-1 text-sm leading-6 ${done ? "text-inactive" : "text-muted"}`}>{step.summary}</p>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                      <label
                        className={`flex items-center gap-2 rounded-lg px-1 py-1 text-xs font-semibold text-secondary ${
                          canSave && canToggleStep(step.key) && !pending
                            ? "cursor-pointer"
                            : "cursor-not-allowed opacity-60"
                        }`}
                        onClick={(event) => event.stopPropagation()}
                        title={
                          !canSave
                            ? undefined
                            : canToggleStep(step.key)
                              ? undefined
                              : done
                                ? "Only the latest completed step can be unchecked"
                                : "Complete earlier steps first"
                        }
                      >
                        <input
                          checked={done}
                          className="peer sr-only"
                          disabled={!canSave || pending || !canToggleStep(step.key)}
                          onChange={() => onToggleStep(step.key)}
                          type="checkbox"
                        />
                        <span className="grid size-5 place-items-center rounded-md border border-line-input bg-frame text-transparent transition peer-checked:border-primary peer-checked:bg-primary peer-checked:text-white peer-disabled:opacity-60 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-focus">
                          <WalkthroughIcon name="check" size={14} strokeWidth={2.6} />
                        </span>
                        {done ? "Done" : "Mark as done"}
                      </label>
                      <WalkthroughIcon
                        className={`text-secondary transition-transform duration-300 ${open ? "rotate-180" : ""}`}
                        name="chevron"
                        size={18}
                      />
                    </div>
                  </div>
                </div>

                <div className={`detail-grid ${open ? "is-open" : ""}`}>
                  <div className="overflow-hidden">
                    <div className="border-t border-line-divider px-5 pt-5 pb-6 md:ml-[78px] md:px-6">
                      <p className="text-sm leading-6 text-notice-ink">{step.instructions}</p>
                      <div className={`mt-5 grid gap-5 ${step.showFee ? "md:grid-cols-2" : ""}`}>
                        <div>
                          <h4 className="flex items-center gap-2 text-xs font-bold tracking-[0.08em] text-label uppercase">
                            <WalkthroughIcon name="document" size={16} /> Required documents
                          </h4>
                          <ul className="mt-3 space-y-2">
                            {step.documents.map((doc) => (
                              <li className="flex gap-2 text-sm text-secondary" key={doc}>
                                <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-accent-surface text-selected">
                                  <WalkthroughIcon name="check" size={11} strokeWidth={2.6} />
                                </span>
                                {doc}
                              </li>
                            ))}
                          </ul>
                        </div>
                        {step.showFee && (
                          <div className="flex items-center justify-between self-start rounded-xl border border-line-divider bg-frame p-3">
                            <span className="text-xs font-semibold text-secondary">Official fee</span>
                            <span className="rounded-full bg-selected px-3 py-1 text-xs font-bold text-white">
                              {step.fee}
                            </span>
                          </div>
                        )}
                      </div>
                      {step.tip.trim() !== "" && (
                        <div className="mt-5 flex items-start gap-3 rounded-xl bg-notice p-4 text-sm leading-6 text-notice-ink">
                          <WalkthroughIcon className="mt-0.5 shrink-0 text-selected" name="spark" size={17} />
                          <p>
                            <strong className="text-label">Tip:</strong> {step.tip}
                          </p>
                        </div>
                      )}
                      {step.mode === "person" && (
                        <Link
                          className="btn btn-primary btn-sm mt-5"
                          href="/directory"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <WalkthroughIcon name="pin" size={17} /> Browse related services
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {visibleSteps.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line-choice bg-frame p-10 text-center text-sm text-secondary">
              No steps match this filter.
            </div>
          )}

          {completed.length === steps.length && (
            <section className="rounded-[20px] border border-line-protect bg-frame p-7 text-center ring-8 ring-shield md:p-10">
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-selected text-white shadow-button">
                <WalkthroughIcon name="check" size={32} strokeWidth={2.4} />
              </span>
              <h2 className="mt-5 text-2xl font-bold text-heading">You are all set</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
                You completed every step in this guide. Keep your delivery slip until you collect the document.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href={`/checklist/${service.slug}`} className="btn btn-primary">
                  Build the document checklist
                </Link>
                <Link href="/walkthrough" className="btn btn-secondary">
                  Back to walkthroughs
                </Link>
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <section className="panel p-6">
            <h2 className="text-lg font-bold text-heading">Summary</h2>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                [String(initialProgress.total), "Total steps"],
                [String(initialProgress.online), "Online"],
                [String(initialProgress.person), "In-person"],
              ].map(([value, label]) => (
                <div className="rounded-xl bg-selected-surface px-2 py-3 text-center" key={label}>
                  <strong className="block text-lg text-heading">{value}</strong>
                  <span className="text-[10px] font-medium text-secondary">{label}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl bg-total p-4">
              <div className="flex items-end justify-between gap-3">
                <span className="text-xs font-semibold text-secondary">Total government fee</span>
                <strong className="text-lg text-heading">{guide.totalFeeLabel}</strong>
              </div>
              {guide.feeChoices.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-secondary">
                  {guide.feeChoices.map((choice) => (
                    <li key={choice}>{choice}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="mt-6 border-t border-line-divider pt-5">
              <h3 className="text-sm font-bold text-label">Documents needed</h3>
              <ul className="mt-3 space-y-3">
                {guide.summaryDocuments.map((doc) => (
                  <li className="flex items-center gap-2.5 text-sm text-secondary" key={doc}>
                    <span className="grid size-5 place-items-center rounded-full bg-accent-surface text-selected">
                      <WalkthroughIcon name="check" size={13} strokeWidth={2.5} />
                    </span>
                    {doc}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="panel p-6">
            <h2 className="text-lg font-bold text-heading">Need help?</h2>
            <p className="mt-1 text-sm text-muted">Related tools on CitizenDesk.</p>
            <div className="mt-4 divide-y divide-line-divider">
              <Link className="flex items-center justify-between py-3 text-sm font-semibold text-primary hover:underline" href={`/checklist/${service.slug}`}>
                Document checklist <WalkthroughIcon name="external" size={14} />
              </Link>
              <Link className="flex items-center justify-between py-3 text-sm font-semibold text-primary hover:underline" href={`/forms/${service.slug}`}>
                Application form <WalkthroughIcon name="external" size={14} />
              </Link>
              <Link className="flex items-center justify-between py-3 text-sm font-semibold text-primary hover:underline" href="/directory">
                Service directory <WalkthroughIcon name="external" size={14} />
              </Link>
            </div>
          </section>

          <section className="rounded-2xl border border-line-protect bg-protect p-5">
            <div className="flex gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-shield text-brand">
                <WalkthroughIcon name="shield" size={20} strokeWidth={2} />
              </span>
              <div>
                <h2 className="text-sm font-bold text-heading">Stay protected</h2>
                <p className="mt-1.5 text-xs leading-5 text-secondary">
                  Beware of middlemen. Official fees are shown above. Never pay unofficial agents.
                </p>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {toast && (
        <div className="toast fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-heading px-5 py-3 text-sm font-semibold text-white shadow-xl">
          <span className="grid size-5 place-items-center rounded-full bg-step-done">
            <WalkthroughIcon name="check" size={13} strokeWidth={2.7} />
          </span>
          {toast}
        </div>
      )}

      {showReset && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-heading/35 p-5 backdrop-blur-sm"
          onMouseDown={() => setShowReset(false)}
          role="presentation"
        >
          <div
            aria-labelledby="reset-title"
            aria-modal="true"
            className="w-full max-w-md rounded-[20px] border border-line bg-frame p-6 shadow-frame"
            onMouseDown={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="flex items-start justify-between">
              <span className="grid size-11 place-items-center rounded-xl bg-danger-surface text-danger">
                <WalkthroughIcon name="alert" size={22} />
              </span>
              <button
                type="button"
                aria-label="Close dialog"
                className="grid size-9 place-items-center rounded-lg text-secondary hover:bg-hover"
                onClick={() => setShowReset(false)}
              >
                <WalkthroughIcon name="x" size={19} />
              </button>
            </div>
            <h2 className="mt-5 text-xl font-bold text-heading" id="reset-title">
              Reset your progress?
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              This will mark all {steps.length} steps as incomplete. You cannot undo this action.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowReset(false)}>
                Keep progress
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={onReset}>
                Yes, reset
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

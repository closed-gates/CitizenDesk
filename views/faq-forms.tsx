"use client";

import { useActionState } from "react";
import { askCitizenQuestion, answerCitizenQuestionAction, saveFaqAction, type FaqFormState } from "@/controllers/faq-actions";

function FormMessage({ state }: { state: FaqFormState }) {
  if (state?.error) return <p className="mt-2 text-sm text-danger" role="alert">{state.error}</p>;
  if (state?.savedAt) return <p className="mt-2 text-sm text-verified" role="status">Saved.</p>;
  return null;
}

export function CitizenQuestionForm() {
  const [state, action, pending] = useActionState(askCitizenQuestion, null);
  return (
    <form action={action} className="mt-5 max-w-2xl">
      <label className="field-label" htmlFor="citizen-question">Your question</label>
      <textarea id="citizen-question" name="question" className="field-input mt-2 min-h-32" maxLength={3000} required />
      <p className="field-hint mt-2">Do not include identity numbers or other sensitive details.</p>
      <FormMessage state={state} />
      <button className="btn btn-primary mt-4" disabled={pending}>{pending ? "Sending…" : "Send question"}</button>
    </form>
  );
}

export function FaqEditor({ id, question = "", answer = "", status = "PUBLISHED" }: { id?: string; question?: string; answer?: string; status?: "DRAFT" | "PUBLISHED" }) {
  const [state, action, pending] = useActionState(saveFaqAction, null);
  return (
    <form action={action} className="space-y-3">
      {id && <input type="hidden" name="id" value={id} />}
      <div>
        <label className="field-label" htmlFor={`faq-question-${id ?? "new"}`}>Question</label>
        <input id={`faq-question-${id ?? "new"}`} name="question" className="field-input mt-1" defaultValue={question} maxLength={240} required />
      </div>
      <div>
        <label className="field-label" htmlFor={`faq-answer-${id ?? "new"}`}>Answer</label>
        <textarea id={`faq-answer-${id ?? "new"}`} name="answer" className="field-input mt-1 min-h-28" defaultValue={answer} maxLength={5000} required />
      </div>
      <div>
        <label className="field-label" htmlFor={`faq-status-${id ?? "new"}`}>Publication status</label>
        <select id={`faq-status-${id ?? "new"}`} name="status" className="field-input mt-1" defaultValue={status}>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
        </select>
      </div>
      <FormMessage state={state} />
      <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Saving…" : id ? "Save changes" : "Add FAQ"}</button>
    </form>
  );
}

export function CitizenAnswerForm({ id, answer = "" }: { id: string; answer?: string }) {
  const [state, action, pending] = useActionState(answerCitizenQuestionAction, null);
  return (
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="id" value={id} />
      <label className="field-label" htmlFor={`reply-${id}`}>Reply</label>
      <textarea id={`reply-${id}`} name="answer" className="field-input min-h-24" maxLength={5000} defaultValue={answer} required />
      <FormMessage state={state} />
      <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Saving…" : answer ? "Update reply" : "Send reply"}</button>
    </form>
  );
}

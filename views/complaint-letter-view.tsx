"use client";
// VIEW: printable complaint letter for PDF download via the browser print dialog.
import Link from "next/link";
import type { ComplaintDetailData } from "@/controllers/complaints";

export function ComplaintLetterView({ complaint }: ComplaintDetailData) {
  return (
    <div className="mx-auto max-w-[800px] bg-white px-6 py-8 text-ink print:max-w-none print:px-0 print:py-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/complaints/${complaint.id}`} className="text-sm font-semibold text-primary underline underline-offset-4">
          ← Back to complaint
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          Print or save PDF
        </button>
      </div>
      <h1 className="text-2xl font-bold">Complaint {complaint.reference}</h1>
      <h2 className="mt-8 text-lg font-semibold">English</h2>
      <pre className="mt-3 whitespace-pre-wrap font-sans text-base leading-7" data-no-translate>{complaint.letterEn}</pre>
      <h2 className="mt-10 text-lg font-semibold">Bangla</h2>
      <pre className="mt-3 whitespace-pre-wrap font-sans text-base leading-7" data-no-translate>{complaint.letterBn}</pre>
    </div>
  );
}

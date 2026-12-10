"use client";

export function PrintButton({ label = "Print this guide" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-secondary btn-sm print:hidden">
      {label}
    </button>
  );
}

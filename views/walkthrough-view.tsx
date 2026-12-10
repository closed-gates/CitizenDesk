// VIEW: one service's step-by-step walkthrough page shell.
import Link from "next/link";
import type { WalkthroughData } from "@/controllers/walkthrough";
import { AppHeader } from "./app-header";
import { WalkthroughGuide } from "./walkthrough-guide";

export function WalkthroughView({ viewer, canEdit, service, ...guideProps }: WalkthroughData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/walkthrough" />
      <main className="mx-auto max-w-[1240px] px-4 pt-8 pb-16 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
          <Link href={`/help?service=${service.slug}`} className="btn btn-secondary btn-sm">
            Service FAQs
          </Link>
          {canEdit && (
            <Link href={`/walkthrough/manage?edit=${service.slug}`} className="btn btn-secondary btn-sm">
              Edit guide
            </Link>
          )}
        </div>
        <WalkthroughGuide canEdit={canEdit} service={service} {...guideProps} />
      </main>
    </div>
  );
}

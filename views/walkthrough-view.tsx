// VIEW: one service's step-by-step walkthrough page shell.
import type { WalkthroughData } from "@/controllers/walkthrough";
import { AppHeader } from "./app-header";
import { WalkthroughGuide } from "./walkthrough-guide";

export function WalkthroughView({ viewer, ...guideProps }: WalkthroughData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/walkthrough" />
      <main className="mx-auto max-w-[1240px] px-4 pt-8 pb-16 sm:px-6 lg:px-8">
        <WalkthroughGuide {...guideProps} />
      </main>
    </div>
  );
}

// Step-by-step walkthrough content per service (Module 1, member 2).
// The published guides live in the Walkthrough table. These types describe one guide.

export type WalkthroughMode = "online" | "person";

export type WalkthroughStep = {
  key: string;
  title: string;
  bnTitle: string;
  summary: string;
  mode: WalkthroughMode;
  instructions: string;
  documents: string[];
  fee: string;
  duration: string;
  tip: string;
};

export type WalkthroughDefinition = {
  slug: string;
  title: string;
  bnTitle: string;
  intro: string;
  bnIntro: string;
  sourceUrl: string;
  sourceLabel: string;
  // Rough remaining calendar time while any step is open; shown on the progress card.
  estimatedRemaining: string;
  totalFeeLabel: string;
  summaryDocuments: string[];
  // Labels the citizen chooses between on the application form.
  feeChoices: string[];
  steps: WalkthroughStep[];
};

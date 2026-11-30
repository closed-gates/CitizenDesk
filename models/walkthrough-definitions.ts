// Step-by-step walkthrough content per service (Module 1, member 2).
// Online vs in-person modes come from the official procedure; sources are named on each guide.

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
  steps: WalkthroughStep[];
};

const E_PASSPORT: WalkthroughDefinition = {
  slug: "e-passport",
  title: "Renew your passport",
  bnTitle: "আপনার পাসপোর্ট নবায়ন করুন",
  intro:
    "Follow these steps in order. Tick each one as you complete it. Your progress is saved to your account.",
  bnIntro:
    "ধাপগুলো ক্রমানুসারে অনুসরণ করুন। প্রতিটি ধাপ শেষ হলে টিক দিন। আপনার অগ্রগতি আপনার অ্যাকাউন্টে সংরক্ষিত থাকবে।",
  sourceUrl: "https://www.epassport.gov.bd",
  sourceLabel: "e-Passport portal",
  estimatedRemaining: "5 working days",
  totalFeeLabel: "৳4,025+",
  summaryDocuments: ["National ID card", "Current passport", "Proof of address", "Payment receipt"],
  // Steps follow the DIP e-passport renewal path: apply and pay online, biometrics in person,
  // then collect when notified. Fee figures follow published DIP guides (standard 48-page adult).
  steps: [
    {
      key: "eligibility",
      title: "Check eligibility and gather documents",
      bnTitle: "যোগ্যতা যাচাই ও কাগজপত্র সংগ্রহ করুন",
      summary: "Confirm your passport type and prepare the required documents.",
      mode: "online",
      instructions:
        "Check that your NID details match your current personal information. Scan each document clearly before starting the application.",
      documents: ["National ID card or birth certificate", "Current passport", "Proof of address"],
      fee: "Free",
      duration: "15–20 minutes",
      tip: "Use scans under 2 MB with all four corners visible.",
    },
    {
      key: "application-form",
      title: "Fill out the online application form",
      bnTitle: "অনলাইন আবেদন ফর্ম পূরণ করুন",
      summary: "Enter your personal details on the official e-passport portal.",
      mode: "online",
      instructions:
        "Create an account on the official e-passport portal, select renewal, and enter your information exactly as it appears on your NID.",
      documents: ["NID or birth registration number", "Current passport details"],
      fee: "Free",
      duration: "20–30 minutes",
      tip: "Save the application draft before moving to the payment page.",
    },
    {
      key: "pay-fee",
      title: "Pay the passport fee",
      bnTitle: "পাসপোর্ট ফি পরিশোধ করুন",
      summary: "Choose standard or express delivery and keep your receipt.",
      mode: "online",
      instructions:
        "Pay through an approved bank or online payment channel. Download and print the payment confirmation for your appointment.",
      documents: ["Application summary", "Payment reference number"],
      fee: "From ৳4,025",
      duration: "5–10 minutes",
      tip: "The fee depends on validity, page count, and delivery speed.",
    },
    {
      key: "book-appointment",
      title: "Book your biometric appointment",
      bnTitle: "বায়োমেট্রিক অ্যাপয়েন্টমেন্ট বুক করুন",
      summary: "Select an available date and your preferred passport office.",
      mode: "online",
      instructions:
        "Choose your passport office and an available appointment slot. Download the appointment confirmation after booking.",
      documents: ["Application ID", "Payment confirmation"],
      fee: "Free",
      duration: "5–10 minutes",
      tip: "Morning appointments usually have shorter waiting times.",
    },
    {
      key: "office-biometrics",
      title: "Visit the passport office for biometrics and photo",
      bnTitle: "বায়োমেট্রিক ও ছবির জন্য পাসপোর্ট অফিসে যান",
      summary: "Bring originals for verification, fingerprinting, and your photo.",
      mode: "person",
      instructions:
        "Arrive 20 minutes before your slot. Staff will verify your originals, take fingerprints, capture your photo, and issue a delivery slip.",
      documents: ["Printed application summary", "Payment receipt", "Original NID", "Current passport"],
      fee: "No extra fee",
      duration: "45–90 minutes",
      tip: "Avoid white clothing because the photo background is light.",
    },
    {
      key: "track-status",
      title: "Track application status",
      bnTitle: "আবেদনের অবস্থা ট্র্যাক করুন",
      summary: "Use your application ID to follow verification and printing.",
      mode: "online",
      instructions:
        "Open the official status portal and enter the application ID from your delivery slip. Check again after any SMS update.",
      documents: ["Application ID or delivery slip"],
      fee: "Free",
      duration: "2 minutes",
      tip: "Status updates may take 24 hours to appear after your appointment.",
    },
    {
      key: "collect-passport",
      title: "Collect your passport",
      bnTitle: "আপনার পাসপোর্ট সংগ্রহ করুন",
      summary: "Collect it when you receive the ready-for-delivery notice.",
      mode: "person",
      instructions:
        "Visit the delivery counter only after receiving an SMS. Check the printed details before leaving the office.",
      documents: ["Original delivery slip", "Current passport", "NID"],
      fee: "No extra fee",
      duration: "15–30 minutes",
      tip: "You must collect your passport in person unless special authorisation applies.",
    },
  ],
};

const WALKTHROUGHS: WalkthroughDefinition[] = [E_PASSPORT];

export const findWalkthrough = (slug: string) => WALKTHROUGHS.find((guide) => guide.slug === slug) ?? null;

export const listWalkthroughSlugs = () => WALKTHROUGHS.map((guide) => guide.slug);

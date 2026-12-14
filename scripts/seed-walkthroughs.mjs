// Seed missing walkthrough guides on Neon dev (skips e-passport and driving-licence).
//   node scripts/seed-walkthroughs.mjs
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import pg from "pg";
import { parseWalkthroughDraft } from "../models/walkthrough.ts";

const env = parse(readFileSync(new URL("../.env.local", import.meta.url)));
if (env.NEON_BRANCH !== "dev") throw new Error("Walkthrough seeding requires Neon dev.");

const db = new pg.Client({
  connectionString: env.DATABASE_URL.replace("sslmode=require", "sslmode=verify-full"),
});

const INTRO =
  "Follow these steps in order. Tick each one as you complete it. Your progress is saved to your account.";
const BN_INTRO =
  "ধাপগুলো ক্রমানুসারে অনুসরণ করুন। প্রতিটি ধাপ শেষ হলে টিক দিন। আপনার অগ্রগতি আপনার অ্যাকাউন্টে সংরক্ষিত থাকবে।";

function step(partial) {
  return {
    tip: "",
    documents: [],
    bnTitle: partial.title,
    ...partial,
  };
}

/** @type {Record<string, object>} */
const GUIDES = {
  "birth-certificate": {
    title: "Register a birth and get the certificate",
    bnTitle: "জন্ম নিবন্ধন ও সনদ সংগ্রহ",
    sourceUrl: "https://bdris.gov.bd",
    sourceLabel: "Birth and Death Registration (BDRIS)",
    estimatedRemaining: "3–7 working days",
    totalFeeLabel: "Free–৳50",
    summaryDocuments: ["Parents' NID or birth certificates", "Hospital discharge or vaccination proof", "Applicant photo"],
    feeChoices: [
      "Free within 45 days of birth",
      "৳25 (46 days to 5 years)",
      "৳50 (after 5 years)",
    ],
    steps: [
      step({
        key: "check-rules",
        title: "Confirm who can apply and the fee band",
        summary: "Within 45 days registration is free; later applications pay ৳25 or ৳50.",
        mode: "online",
        fee: "Free–৳50",
        duration: "10 minutes",
        tip: "Gazette rates: free to 45 days, ৳25 to 5 years, ৳50 after 5 years.",
        documents: ["Child's date of birth proof"],
        instructions:
          "Decide whether you need a new registration, a correction, or a duplicate certificate. Correction of date of birth costs ৳100; other corrections ৳50; a duplicate copy ৳50.",
      }),
      step({
        key: "gather-proof",
        title: "Gather identity and birth proofs",
        summary: "Prepare parents' identity and medical or vaccination evidence.",
        mode: "person",
        fee: "Free",
        duration: "1–2 days",
        documents: ["Parents' NID", "Hospital discharge slip or EPI card", "Passport photos"],
        instructions:
          "Collect clear copies of parents' NID (or birth certificates), a hospital discharge slip, midwife certificate, or vaccination card, and recent photographs of the child.",
      }),
      step({
        key: "apply-online",
        title: "Submit the online application on BDRIS",
        summary: "Create or open a BDRIS account and fill the birth registration form.",
        mode: "online",
        fee: "Free",
        duration: "20–40 minutes",
        tip: "Spell names exactly as you want them printed on the certificate.",
        documents: ["Parents' NID numbers", "Birth date and place"],
        instructions:
          "Open bdris.gov.bd (or eservices.bdris.gov.bd), start a birth registration application, enter the child's and parents' details carefully, and upload the required scans.",
      }),
      step({
        key: "pay-fee",
        title: "Pay the registration fee if it applies",
        summary: "Pay online or at the local registrar when the portal asks for payment.",
        mode: "online",
        fee: "৳0–৳50",
        duration: "5–15 minutes",
        tip: "Keep the e-payment challan; the office may ask for it.",
        documents: ["Application ID", "Payment receipt"],
        instructions:
          "If the birth is after 45 days, pay the gazette fee through the BDRIS e-payment options (bKash, Nagad, Rocket, or banking) and download the challan.",
      }),
      step({
        key: "local-office",
        title: "Visit the union parishad, pourashava or city corporation",
        summary: "The local registrar verifies originals and approves the record.",
        mode: "person",
        fee: "No extra official fee",
        duration: "30–90 minutes",
        documents: ["Printed application", "Payment challan", "Original proofs"],
        instructions:
          "Take originals to the registrar named on your application. Staff verify the documents and approve the registration in the system.",
      }),
      step({
        key: "download-certificate",
        title: "Download or collect the birth certificate",
        summary: "Print Bangla and English certificates from BDRIS when approved.",
        mode: "online",
        fee: "Free for original issue",
        duration: "5 minutes",
        documents: ["Application ID"],
        instructions:
          "After approval, download the certificate from BDRIS. A later duplicate copy costs ৳50 under the gazette schedule.",
      }),
    ],
  },

  "national-id": {
    title: "Register or reissue your National ID",
    bnTitle: "জাতীয় পরিচয়পত্র নিবন্ধন বা পুনঃইস্যু",
    sourceUrl: "https://services.nidw.gov.bd",
    sourceLabel: "NID services portal",
    estimatedRemaining: "2–6 weeks",
    totalFeeLabel: "Free–reprint fee",
    summaryDocuments: ["Birth certificate", "Proof of address", "Passport photo", "Mobile number"],
    feeChoices: ["New voter registration (no government fee)", "Smart card reprint or correction (portal fee)"],
    steps: [
      step({
        key: "eligibility",
        title: "Confirm you are eligible to register",
        summary: "Bangladeshi citizens aged 18+ register as voters through NIDW.",
        mode: "online",
        fee: "Free",
        duration: "10 minutes",
        documents: ["Birth certificate or SSC certificate"],
        instructions:
          "Check whether you need new registration, a correction, a smart-card reprint, or a lost-card request on services.nidw.gov.bd.",
      }),
      step({
        key: "prepare-documents",
        title: "Prepare identity and address documents",
        summary: "Birth proof and residence proof are required for most applications.",
        mode: "person",
        fee: "Free",
        duration: "1 day",
        documents: ["Birth registration certificate", "Utility bill or holding tax receipt", "Passport photos"],
        instructions:
          "Gather your birth certificate, proof of permanent and present address, and a recent photograph that matches NID photo rules.",
      }),
      step({
        key: "online-form",
        title: "Complete the NID portal application",
        summary: "Fill the form online and book or wait for the enrolment instruction.",
        mode: "online",
        fee: "Free or portal fee",
        duration: "20–40 minutes",
        tip: "Use the exact Bangla spelling you want on the card.",
        documents: ["Birth certificate number", "Mobile number for OTP"],
        instructions:
          "Sign in at services.nidw.gov.bd, choose the correct service type, enter personal details, and submit. Pay any reprint fee shown on the portal before continuing.",
      }),
      step({
        key: "biometrics",
        title: "Complete biometrics at the enrolment centre",
        summary: "Fingerprints, photo and signature are captured in person.",
        mode: "person",
        fee: "No extra official fee",
        duration: "30–60 minutes",
        documents: ["Application slip", "Original birth certificate", "Address proof"],
        instructions:
          "Attend the NID enrolment centre named in your SMS. Bring originals for verification while staff capture biometrics.",
      }),
      step({
        key: "collect-card",
        title: "Collect or track your smart NID card",
        summary: "Track printing status online and collect when ready.",
        mode: "online",
        fee: "Free",
        duration: "5 minutes tracking",
        documents: ["Receipt or tracking number", "NID acknowledgement"],
        instructions:
          "Use the NID portal or SMS updates to track printing. Collect the smart card only from the authorised centre with your acknowledgement slip.",
      }),
    ],
  },

  "vehicle-registration": {
    title: "Register a motor vehicle with BRTA",
    bnTitle: "মোটরযান নিবন্ধন (বিআরটিএ)",
    sourceUrl: "https://bsp.brta.gov.bd",
    sourceLabel: "BRTA service portal",
    estimatedRemaining: "7–21 working days",
    totalFeeLabel: "From ৳2,260",
    summaryDocuments: ["Sale invoice or import documents", "Insurance", "NID", "Tax token / fitness if due"],
    feeChoices: [
      "Number plate + RFID (motorcycle/three-wheeler) ৳2,260",
      "Number plate + RFID (four-wheeler and others) ৳4,628",
    ],
    steps: [
      step({
        key: "documents",
        title: "Collect ownership and vehicle papers",
        summary: "Invoice, insurance and identity papers must match the vehicle.",
        mode: "person",
        fee: "Free",
        duration: "1–3 days",
        documents: ["Sales invoice / bill of entry", "Insurance cover note", "Owner NID", "TIN if required"],
        instructions:
          "For a new or imported vehicle, keep the dealer invoice or customs documents, valid insurance, and the owner's NID ready before opening the BRTA portal.",
      }),
      step({
        key: "portal-application",
        title: "Apply on the BRTA service portal",
        summary: "Create the registration case and upload scans.",
        mode: "online",
        fee: "Free to start",
        duration: "30–45 minutes",
        tip: "Use the BRTA fee calculator for registration, road tax and fitness by CC and vehicle class.",
        documents: ["Vehicle particulars", "Owner NID"],
        instructions:
          "Log in at bsp.brta.gov.bd, start new vehicle registration, enter chassis and engine numbers exactly as on the invoice, and upload the required files.",
      }),
      step({
        key: "pay-brta-fees",
        title: "Pay registration, plate and RFID fees",
        summary: "Pay portal charges including the reflective plate and RFID tag.",
        mode: "online",
        fee: "From ৳2,260",
        duration: "10–20 minutes",
        tip: "Motorcycle/three-wheeler plate+RFID ৳2,260; four-wheeler ৳4,628 (incl. VAT per BRTA charter).",
        documents: ["Payment confirmation"],
        instructions:
          "Pay registration, road tax, plate and RFID fees through the BRTA portal or designated bank. Download every challan.",
      }),
      step({
        key: "inspection",
        title: "Complete vehicle inspection if required",
        summary: "BRTA may inspect the vehicle before issuing the registration.",
        mode: "person",
        fee: "Included in paid fees",
        duration: "1–2 hours",
        documents: ["Portal slip", "Vehicle", "Original invoice"],
        instructions:
          "Take the vehicle to the assigned BRTA circle for physical verification when the portal asks for inspection.",
      }),
      step({
        key: "collect-rc",
        title: "Collect registration certificate and plates",
        summary: "Receive the RC book, number plates and RFID tag.",
        mode: "person",
        fee: "No extra official fee",
        duration: "30–60 minutes",
        documents: ["Payment receipts", "NID"],
        instructions:
          "Collect the registration certificate, plates and RFID when BRTA marks the case ready. Keep the tax token and fitness calendar for annual renewal.",
      }),
    ],
  },

  "income-tax-return": {
    title: "File your income tax return",
    bnTitle: "আয়কর রিটার্ন দাখিল",
    sourceUrl: "https://etaxnbr.gov.bd",
    sourceLabel: "NBR e-Tax / income tax portal",
    estimatedRemaining: "1–2 days to file",
    totalFeeLabel: "Free to file",
    summaryDocuments: ["TIN certificate", "Salary or business accounts", "Bank statements", "Investment proofs"],
    feeChoices: [],
    steps: [
      step({
        key: "confirm-tin",
        title: "Confirm your TIN and filing year",
        summary: "You need an active TIN before e-filing.",
        mode: "online",
        fee: "Free",
        duration: "10 minutes",
        tip: "There is no government fee to file a return; you only pay the tax due.",
        documents: ["TIN certificate"],
        instructions:
          "Log in to the NBR income-tax portal with your TIN. Select the correct assessment year and return form (for example IT-11GA for individuals).",
      }),
      step({
        key: "gather-income",
        title: "Gather income, deduction and asset papers",
        summary: "Salary, business, rent and investment proofs feed the return.",
        mode: "person",
        fee: "Free",
        duration: "1–3 days",
        documents: ["Salary certificate / audited accounts", "Bank statements", "Investment proofs"],
        instructions:
          "Collect salary certificates, business accounts, rent agreements, interest statements and eligible investment documents for rebates.",
      }),
      step({
        key: "fill-return",
        title: "Complete the online return",
        summary: "Enter income schedules and compute tax on the portal.",
        mode: "online",
        fee: "Free",
        duration: "30–90 minutes",
        tip: "New individual filers may face a lower minimum tax than regular filers; check the current Finance Act schedule.",
        documents: ["TIN", "Income figures"],
        instructions:
          "Fill each schedule carefully. Review withholding tax credit (advance tax, salary tax) before submitting.",
      }),
      step({
        key: "pay-tax",
        title: "Pay any tax still due",
        summary: "Pay remaining tax through A-Challan or approved banks.",
        mode: "online",
        fee: "Tax due only",
        duration: "10–20 minutes",
        documents: ["Payment challan"],
        instructions:
          "If tax remains payable after credits, generate an A-Challan and pay online or at a designated bank, then attach the challan to the return.",
      }),
      step({
        key: "submit-ack",
        title: "Submit and download the acknowledgement",
        summary: "Keep the acknowledgement slip as proof of filing.",
        mode: "online",
        fee: "Free",
        duration: "5 minutes",
        documents: ["Acknowledgement slip"],
        instructions:
          "Submit the return on the portal and download the acknowledgement. Store it with your challans for future reference.",
      }),
    ],
  },

  "tin-certificate": {
    title: "Get a Tax Identification Number (TIN)",
    bnTitle: "টিআইএন সনদ সংগ্রহ",
    sourceUrl: "https://secure.incometax.gov.bd/TINRegistration",
    sourceLabel: "NBR TIN registration",
    estimatedRemaining: "Same day online",
    totalFeeLabel: "Free",
    summaryDocuments: ["NID", "Mobile number", "Email", "Photograph"],
    feeChoices: [],
    steps: [
      step({
        key: "prepare-id",
        title: "Keep NID and contact details ready",
        summary: "Individual TIN registration is free on the NBR portal.",
        mode: "online",
        fee: "Free",
        duration: "5 minutes",
        documents: ["NID", "Mobile number", "Email"],
        instructions:
          "Confirm your NID number, a working mobile number for OTP, and an email address before opening the TIN registration site.",
      }),
      step({
        key: "register-tin",
        title: "Complete online TIN registration",
        summary: "Enter personal details exactly as on your NID.",
        mode: "online",
        fee: "Free",
        duration: "15–25 minutes",
        tip: "Government registration of a personal TIN has no fee.",
        documents: ["NID information", "Photograph if requested"],
        instructions:
          "Open the official TIN registration page, verify OTP, enter address and occupation details, and submit. Do not use unofficial agent sites.",
      }),
      step({
        key: "download-tin",
        title: "Download the TIN certificate",
        summary: "Save the PDF certificate for banks and other services.",
        mode: "online",
        fee: "Free",
        duration: "5 minutes",
        documents: ["TIN certificate PDF"],
        instructions:
          "Download and print the TIN certificate immediately. You will need it for bank accounts, trade licence, company filings and tax returns.",
      }),
    ],
  },

  "vat-registration": {
    title: "Register for VAT and get a BIN",
    bnTitle: "ভ্যাট নিবন্ধন ও বিআইএন",
    sourceUrl: "https://www.vat.gov.bd",
    sourceLabel: "NBR e-VAT portal",
    estimatedRemaining: "3–10 working days",
    totalFeeLabel: "Free",
    summaryDocuments: ["Trade licence", "TIN", "NID of proprietor/directors", "Bank account", "Business address proof"],
    feeChoices: [],
    steps: [
      step({
        key: "check-threshold",
        title: "Check whether VAT registration is required",
        summary: "BIN registration itself has no government fee.",
        mode: "online",
        fee: "Free",
        duration: "15 minutes",
        tip: "Standard VAT rate is 15%; registration (BIN) fee is free on vat.gov.bd.",
        documents: ["Turnover estimate", "Business type"],
        instructions:
          "Confirm if your turnover or business type requires mandatory VAT registration under current NBR thresholds before applying.",
      }),
      step({
        key: "prepare-business-docs",
        title: "Prepare business and identity documents",
        summary: "Trade licence, TIN and ownership papers are usually required.",
        mode: "person",
        fee: "Free",
        duration: "1–2 days",
        documents: ["Trade licence", "TIN", "NID", "Bank details", "Rent deed or ownership proof"],
        instructions:
          "Scan the trade licence, TIN certificate, NID of the proprietor or directors, bank account proof and business address documents.",
      }),
      step({
        key: "apply-bin",
        title: "Submit the BIN application on e-VAT",
        summary: "Create an e-VAT account and file the registration form.",
        mode: "online",
        fee: "Free",
        duration: "30–60 minutes",
        documents: ["Uploaded business scans"],
        instructions:
          "Register on vat.gov.bd, complete the VAT registration (BIN) form, upload attachments and submit for NBR review.",
      }),
      step({
        key: "receive-bin",
        title: "Receive the BIN and keep filing returns",
        summary: "Download the BIN certificate when NBR approves.",
        mode: "online",
        fee: "Free",
        duration: "5 minutes after approval",
        documents: ["BIN certificate"],
        instructions:
          "After approval, download the BIN certificate. File VAT returns and pay any VAT due through the portal on the schedule that applies to your business.",
      }),
    ],
  },

  "land-mutation": {
    title: "Apply for land mutation (namjari)",
    bnTitle: "নামজারি (ই-মিউটেশন)",
    sourceUrl: "https://mutation.land.gov.bd",
    sourceLabel: "e-Mutation portal",
    estimatedRemaining: "15–45 working days",
    totalFeeLabel: "৳1,170",
    summaryDocuments: ["Registered deed", "Previous khatian", "NID", "Payment receipt"],
    feeChoices: [],
    steps: [
      step({
        key: "collect-deed",
        title: "Collect the registered deed and old khatian",
        summary: "Mutation updates ownership after purchase or inheritance.",
        mode: "person",
        fee: "Free",
        duration: "1–3 days",
        documents: ["Registered deed", "CS/RS/BS khatian copy", "NID", "Passport photos"],
        instructions:
          "Keep the original registered deed, the latest khatian, inheritance papers if applicable, and NID copies ready before applying online.",
      }),
      step({
        key: "apply-emutation",
        title: "File the application on mutation.land.gov.bd",
        summary: "Create an e-Mutation case for the correct mouza and plot.",
        mode: "online",
        fee: "Free to draft",
        duration: "30–60 minutes",
        tip: "Official e-Mutation total is ৳1,170 paid online only — offices should not take cash for this fee.",
        documents: ["Deed details", "Plot and khatian numbers"],
        instructions:
          "Log in to mutation.land.gov.bd, select the district, upazila and mouza, enter schedule details from the deed, and upload scans.",
      }),
      step({
        key: "pay-mutation-fee",
        title: "Pay the ৳1,170 e-Mutation fee online",
        summary: "Court fee, notice fee and record correction fee are bundled.",
        mode: "online",
        fee: "৳1,170",
        duration: "10 minutes",
        tip: "Break-up: court fee ৳20, notice ৳50, record correction/khatian ৳1,100.",
        documents: ["Online payment receipt"],
        instructions:
          "Pay the full ৳1,170 through the portal’s online channels. Save the receipt with your case number.",
      }),
      step({
        key: "hearing",
        title: "Respond to AC Land notices or hearings",
        summary: "Attend if the office issues a hearing or seeks more papers.",
        mode: "person",
        fee: "No extra official fee",
        duration: "Varies",
        documents: ["Original deed", "NID", "Portal notices"],
        instructions:
          "Track the case online. If AC Land calls a hearing, appear with originals. Do not pay unofficial “speed money”.",
      }),
      step({
        key: "collect-khatian",
        title: "Download the mutated khatian",
        summary: "After approval, download the updated record of rights.",
        mode: "online",
        fee: "Included in ৳1,170",
        duration: "10 minutes",
        documents: ["Mutated khatian PDF"],
        instructions:
          "When status shows approved, download the mutated khatian from the portal and keep a printed copy with your deed.",
      }),
    ],
  },

  "land-registration": {
    title: "Register a property deed",
    bnTitle: "দলিল রেজিস্ট্রেশন",
    sourceUrl: "https://www.minlaw.gov.bd",
    sourceLabel: "Ministry of Law / Sub-Registry",
    estimatedRemaining: "1–14 days after presentation",
    totalFeeLabel: "% of deed value",
    summaryDocuments: ["Draft deed", "NID of parties", "Passport photos", "Stamp / duty payment", "Previous documents"],
    feeChoices: [],
    steps: [
      step({
        key: "draft-deed",
        title: "Prepare the deed with correct schedules",
        summary: "A deed writer or lawyer drafts the transfer document.",
        mode: "person",
        fee: "Private drafting fee",
        duration: "1–3 days",
        tip: "Government charges are percentages of the deed value (stamp duty, registration fee, local tax, source tax) — ask the sub-registry for the exact total.",
        documents: ["Previous deed / khatian", "NID of buyer and seller"],
        instructions:
          "Prepare a deed that matches the khatian schedule. Both parties should verify names, shares and plot details before presentation.",
      }),
      step({
        key: "value-and-duty",
        title: "Calculate stamp duty and registration fees",
        summary: "Fees depend on property value and location.",
        mode: "person",
        fee: "% of value",
        duration: "30–60 minutes",
        documents: ["Deed value", "Mouza rate if applicable"],
        instructions:
          "Ask the Sub-Registrar’s office for the payable stamp duty, registration fee, local government tax and advance income tax for your deed value. Rates change with the Finance Act.",
      }),
      step({
        key: "pay-duties",
        title: "Pay stamp duty and government fees",
        summary: "Pay by the channels the sub-registry accepts (challan or pay order).",
        mode: "person",
        fee: "As assessed",
        duration: "1–2 hours",
        documents: ["Treasury challans / pay orders"],
        instructions:
          "Purchase non-judicial stamps or pay e-stamp/duty as directed, and keep every challan stapled to the deed presentation set.",
      }),
      step({
        key: "present-deed",
        title: "Present the deed at the Sub-Registry",
        summary: "Buyer and seller appear, biometrics may be taken, and the deed is registered.",
        mode: "person",
        fee: "Included in assessed fees",
        duration: "2–4 hours",
        documents: ["Deed", "NID", "Photos", "Payment proofs", "Witnesses"],
        instructions:
          "Arrive with parties and witnesses. After identification and payment checks, the Sub-Registrar registers the deed and issues a receipt.",
      }),
      step({
        key: "collect-registered-deed",
        title: "Collect the registered deed",
        summary: "Collect the returned registered deed when ready.",
        mode: "person",
        fee: "No extra official fee",
        duration: "30 minutes",
        documents: ["Registration receipt", "NID"],
        instructions:
          "Collect the registered deed on the date given on the receipt. Start e-Mutation next so the khatian matches the new owner.",
      }),
    ],
  },

  "company-registration": {
    title: "Register a company with RJSC",
    bnTitle: "কোম্পানি নিবন্ধন (আরজেএসসি)",
    sourceUrl: "https://app.roc.gov.bd",
    sourceLabel: "RJSC online services",
    estimatedRemaining: "3–10 working days after filing",
    totalFeeLabel: "By capital",
    summaryDocuments: ["Name clearance", "MoA and AoA", "Directors' NID and TIN", "Registered address proof"],
    feeChoices: [],
    steps: [
      step({
        key: "name-clearance",
        title: "Obtain name clearance",
        summary: "Reserve the company name on the RJSC portal.",
        mode: "online",
        fee: "RJSC name fee",
        duration: "1–2 working days",
        tip: "Incorporation fees depend on entity type and authorised capital — use the RJSC fee calculator.",
        documents: ["Proposed names", "Promoter NID"],
        instructions:
          "Log in at app.roc.gov.bd (or the current RJSC portal), apply for name clearance, and wait for approval before drafting constitutional documents.",
      }),
      step({
        key: "prepare-documents",
        title: "Prepare MoA, AoA and subscriber details",
        summary: "Draft incorporation documents and gather directors’ papers.",
        mode: "person",
        fee: "Private drafting may apply",
        duration: "2–5 days",
        documents: ["Memorandum & Articles", "Directors' NID & TIN", "Registered office proof"],
        instructions:
          "Prepare the Memorandum and Articles of Association, list of directors/subscribers, and proof of the registered office address.",
      }),
      step({
        key: "file-incorporation",
        title: "File incorporation forms and pay RJSC fees",
        summary: "Upload documents and pay schedule fees online.",
        mode: "online",
        fee: "By capital schedule",
        duration: "1–2 hours",
        documents: ["Name clearance", "Signed MoA/AoA scans"],
        instructions:
          "Submit the digital incorporation package on the RJSC portal and pay the government fees shown for your capital structure.",
      }),
      step({
        key: "certificate",
        title: "Download the Certificate of Incorporation",
        summary: "Collect incorporation certificate and company documents when approved.",
        mode: "online",
        fee: "Included",
        duration: "10 minutes after approval",
        documents: ["Certificate of Incorporation", "Certified MoA/AoA"],
        instructions:
          "Download the Certificate of Incorporation and certified copies. Next obtain a trade licence, TIN/BIN and open a company bank account as needed.",
      }),
    ],
  },

  "import-registration": {
    title: "Obtain an Import Registration Certificate (IRC)",
    bnTitle: "আমদানি নিবন্ধন সনদ (আইআরসি)",
    sourceUrl: "https://www.ccie.gov.bd",
    sourceLabel: "CCI&E",
    estimatedRemaining: "7–21 working days",
    totalFeeLabel: "CCI&E schedule",
    summaryDocuments: ["Trade licence", "TIN", "Bank solvency", "NID", "Membership of chamber if required"],
    feeChoices: [],
    steps: [
      step({
        key: "eligibility-irc",
        title: "Confirm business eligibility for IRC",
        summary: "Importers need a trade licence and tax registrations first.",
        mode: "online",
        fee: "Free",
        duration: "15 minutes",
        tip: "IRC is renewed annually; budget the CCI&E renewal fee each year.",
        documents: ["Trade licence", "TIN / BIN"],
        instructions:
          "Ensure your firm already has a valid trade licence and TIN (and BIN if required) before starting the IRC application through a scheduled bank or the CCI&E portal.",
      }),
      step({
        key: "bank-channel",
        title: "Open the file through your nominated bank",
        summary: "Most IRC files are submitted via a licensed bank to CCI&E.",
        mode: "person",
        fee: "Bank service charge may apply",
        duration: "1–3 days",
        documents: ["Application forms", "Bank solvency certificate", "Chamber membership if asked"],
        instructions:
          "Visit your bank’s IRC desk with completed CCI&E forms, photographs, NID copies and a solvency certificate. The bank forwards the file to CCI&E.",
      }),
      step({
        key: "pay-irc-fee",
        title: "Pay the IRC government fee",
        summary: "Pay the fee band set by CCI&E for new issue or renewal.",
        mode: "person",
        fee: "As per CCI&E schedule",
        duration: "30–60 minutes",
        documents: ["Treasury / bank payment proof"],
        instructions:
          "Pay the IRC fee according to the current CCI&E fee schedule (amount depends on import category and capital). Keep the original receipt in the file.",
      }),
      step({
        key: "collect-irc",
        title: "Collect the IRC and diary renewals",
        summary: "Collect the certificate when CCI&E issues it.",
        mode: "person",
        fee: "Included",
        duration: "30 minutes",
        documents: ["Bank acknowledgement", "NID"],
        instructions:
          "Collect the IRC from the bank or CCI&E as instructed. Diary the annual renewal date so imports are not interrupted.",
      }),
    ],
  },

  "trade-licence": {
    title: "Get or renew a trade licence",
    bnTitle: "ট্রেড লাইসেন্স",
    sourceUrl: "https://www.dncc.gov.bd",
    sourceLabel: "Local government trade licence office",
    estimatedRemaining: "3–15 working days",
    totalFeeLabel: "Varies by area",
    summaryDocuments: ["NID", "Holding tax / rent deed", "Passport photos", "Previous licence for renewal"],
    feeChoices: [],
    steps: [
      step({
        key: "identify-authority",
        title: "Identify your city corporation, pourashava or union",
        summary: "Fees follow each local body’s model tax schedule.",
        mode: "online",
        fee: "Free",
        duration: "10 minutes",
        tip: "Trade licence fees differ by business type and location; signboard tax and VAT may be added at renewal.",
        documents: ["Business address"],
        instructions:
          "Confirm which local government covers your shop or office. Use that body’s trade licence counter or e-licence portal if available.",
      }),
      step({
        key: "prepare-trade-docs",
        title: "Prepare ownership and identity papers",
        summary: "NID, rent deed or holding-tax receipt are commonly required.",
        mode: "person",
        fee: "Free",
        duration: "1 day",
        documents: ["NID", "Rent deed or ownership proof", "Holding tax receipt", "Photos"],
        instructions:
          "Collect NID copies, proof of business premises, photographs, and the previous licence if you are renewing.",
      }),
      step({
        key: "apply-and-pay",
        title: "Apply and pay the scheduled licence fee",
        summary: "Submit the form and pay the fee listed for your business class.",
        mode: "person",
        fee: "As per local schedule",
        duration: "1–2 hours",
        documents: ["Filled form", "Payment receipt"],
        instructions:
          "Submit the trade licence form at the revenue section or online portal and pay the fee for your business category. Ask for a printed money receipt.",
      }),
      step({
        key: "collect-licence",
        title: "Collect the trade licence and renew yearly",
        summary: "Collect the signed licence; renew before expiry each year.",
        mode: "person",
        fee: "Annual renewal fee",
        duration: "30 minutes",
        documents: ["Acknowledgement slip"],
        instructions:
          "Collect the licence when ready and display it at the premises. Renew annually — late renewal can attract a surcharge under local rules.",
      }),
    ],
  },

  "drug-licence": {
    title: "Apply for a DGDA drug licence",
    bnTitle: "ঔষধ লাইসেন্স (ডিজিডিএ)",
    sourceUrl: "https://dgda.gov.bd",
    sourceLabel: "Directorate General of Drug Administration",
    estimatedRemaining: "30–90 days",
    totalFeeLabel: "DGDA schedule",
    summaryDocuments: ["Trade licence", "Pharmacist credentials", "Layout plan", "NID", "TIN"],
    feeChoices: [],
    steps: [
      step({
        key: "choose-licence-type",
        title: "Choose retail, wholesale or manufacturing licence",
        summary: "DGDA issues different forms for pharmacy, wholesale and manufacture.",
        mode: "online",
        fee: "Free",
        duration: "20 minutes",
        tip: "Licence fees and renewals follow the Drugs (Licensing) Rules schedule — confirm the current form fee on dgda.gov.bd.",
        documents: ["Business plan"],
        instructions:
          "Decide whether you need a retail pharmacy (often Form 7/8 class), wholesale, or manufacturing licence and download the matching DGDA checklist.",
      }),
      step({
        key: "pharmacist-premises",
        title: "Arrange qualified staff and premises",
        summary: "A registered pharmacist and compliant premises are mandatory for retail.",
        mode: "person",
        fee: "Private costs",
        duration: "1–4 weeks",
        documents: ["Pharmacist registration", "Layout drawing", "Trade licence"],
        instructions:
          "Engage a Bangladesh Pharmacy Council–registered pharmacist, prepare a floor layout, and ensure storage conditions meet DGDA inspection standards.",
      }),
      step({
        key: "submit-dgda",
        title: "Submit the application and government fee",
        summary: "File forms with DGDA and pay the schedule fee.",
        mode: "person",
        fee: "As per DGDA fee schedule",
        duration: "1–2 days",
        documents: ["Application forms", "Affidavits", "Fee challan"],
        instructions:
          "Submit the completed forms, pharmacist papers, trade licence, TIN and layout to DGDA (or the online channel in use) and pay the government licence fee.",
      }),
      step({
        key: "inspection-issue",
        title: "Pass inspection and collect the licence",
        summary: "DGDA inspects before issuing or renewing the licence.",
        mode: "person",
        fee: "Included",
        duration: "Half day inspection",
        documents: ["Inspection notice", "Originals"],
        instructions:
          "Be present during inspection. After approval, collect the drug licence and diary the annual renewal date.",
      }),
    ],
  },

  "prime-ministers-scholarship": {
    title: "Apply for the Prime Minister’s education scholarship",
    bnTitle: "প্রধানমন্ত্রীর শিক্ষাবৃত্তি",
    sourceUrl: "https://www.pmeat.gov.bd",
    sourceLabel: "Prime Minister's Education Assistance Trust",
    estimatedRemaining: "As per circular",
    totalFeeLabel: "Free to apply",
    summaryDocuments: ["Student ID", "Mark sheets", "Income certificate", "Bank account", "NID/birth certificate"],
    feeChoices: [],
    steps: [
      step({
        key: "read-circular",
        title: "Read the current scholarship circular",
        summary: "Eligibility, quotas and dates change with each notice.",
        mode: "online",
        fee: "Free",
        duration: "20 minutes",
        tip: "Application to the Trust is free — never pay a broker for a government scholarship form.",
        documents: ["Latest circular PDF"],
        instructions:
          "Download the active PMEAT / Ministry circular for your level (primary, secondary or higher secondary) and note income ceilings and required GPA.",
      }),
      step({
        key: "school-nomination",
        title: "Apply through your school or college",
        summary: "Most applications are forwarded by the institution.",
        mode: "person",
        fee: "Free",
        duration: "1–2 weeks window",
        documents: ["Mark sheets", "Income certificate", "Photos", "Bank details"],
        instructions:
          "Submit the filled form and supporting papers to your institution’s scholarship desk within the circular deadline.",
      }),
      step({
        key: "verification",
        title: "Complete verification if asked",
        summary: "Boards or upazila education offices may verify income and results.",
        mode: "person",
        fee: "Free",
        duration: "Varies",
        documents: ["Original mark sheets", "Income proof"],
        instructions:
          "Respond quickly if the education office requests clarification. Keep copies of everything you submitted.",
      }),
      step({
        key: "disbursement",
        title: "Receive the stipend in the student bank account",
        summary: "Approved stipends are paid to the nominated account.",
        mode: "online",
        fee: "Free",
        duration: "After publication of list",
        documents: ["Bank passbook"],
        instructions:
          "Check the published selection list and confirm credit in the student’s bank account. Report non-payment through the institution.",
      }),
    ],
  },

  "ssc-certificate": {
    title: "Get an SSC / HSC certificate or online copy",
    bnTitle: "এসএসসি / এইচএসসি সনদ বা অনলাইন কপি",
    sourceUrl: "https://www.educationboardresults.gov.bd",
    sourceLabel: "Education board results",
    estimatedRemaining: "Online copy: same day; board copy: weeks",
    totalFeeLabel: "Board schedule",
    summaryDocuments: ["Registration number", "Roll number", "NID or birth certificate", "Photos for board copy"],
    feeChoices: ["Online result / provisional copy (usually free)", "Original / duplicate board certificate (board fee)"],
    steps: [
      step({
        key: "find-board",
        title: "Identify your education board",
        summary: "Dhaka, Rajshahi, Comilla and other boards each issue certificates.",
        mode: "online",
        fee: "Free",
        duration: "5 minutes",
        documents: ["Admit card or registration card"],
        instructions:
          "Note your board, passing year, roll and registration numbers from the admit card before using any portal.",
      }),
      step({
        key: "online-copy",
        title: "Download the online result or mark sheet copy",
        summary: "Use the central results site for an immediate soft copy.",
        mode: "online",
        fee: "Usually free",
        duration: "5–10 minutes",
        tip: "Online copies help for quick checks; universities and jobs often still need the board-issued original.",
        documents: ["Roll", "Registration", "Passing year"],
        instructions:
          "Open educationboardresults.gov.bd (or your board’s site), enter examination details, and save the result sheet PDF.",
      }),
      step({
        key: "board-application",
        title: "Apply for original or duplicate certificate if needed",
        summary: "File at the board counter or e-service with the board’s fee.",
        mode: "person",
        fee: "As per board notice",
        duration: "1–2 hours to file",
        documents: ["Application form", "Photos", "Copy of mark sheet", "NID/birth certificate"],
        instructions:
          "For a printed original or duplicate, follow your board’s current notice: submit the form, photos and pay the certificate fee at the designated bank or counter.",
      }),
      step({
        key: "collect-certificate",
        title: "Collect the board certificate",
        summary: "Collect when the board SMS or notice says it is ready.",
        mode: "person",
        fee: "Included",
        duration: "30–60 minutes",
        documents: ["Payment receipt", "NID"],
        instructions:
          "Collect the certificate from the board office or authorised delivery point. Check spelling before leaving.",
      }),
    ],
  },

  "gas-connection": {
    title: "Apply for a natural gas connection",
    bnTitle: "প্রাকৃতিক গ্যাস সংযোগ",
    sourceUrl: "https://www.titasgas.org.bd",
    sourceLabel: "Area gas distribution company",
    estimatedRemaining: "Subject to policy and capacity",
    totalFeeLabel: "Company schedule",
    summaryDocuments: ["NID", "Holding tax / ownership proof", "Passport photos", "Sketch map", "Previous utility bill if any"],
    feeChoices: [],
    steps: [
      step({
        key: "check-availability",
        title: "Confirm new connections are open in your area",
        summary: "Domestic connections depend on government policy and network capacity.",
        mode: "online",
        fee: "Free",
        duration: "15 minutes",
        tip: "Titas, Bakhrabad, Karnaphuli and other franchisees each publish their own forms and security deposits.",
        documents: ["Service address"],
        instructions:
          "Check your distribution company’s website or office notice for whether new domestic or commercial connections are currently accepted.",
      }),
      step({
        key: "submit-gas-form",
        title: "Submit the prescribed application form",
        summary: "File at the regional office with identity and premises papers.",
        mode: "person",
        fee: "Form fee if any",
        duration: "1–2 hours",
        documents: ["NID", "Ownership or rent deed", "Holding tax", "Photos", "Site sketch"],
        instructions:
          "Buy or download the company form, attach NID, ownership or rent proof, holding-tax receipt and a simple site sketch, then submit to the customer service centre.",
      }),
      step({
        key: "survey-deposit",
        title: "Complete survey and pay security / connection charges",
        summary: "After field survey, pay the demand note from the company.",
        mode: "person",
        fee: "As per demand note",
        duration: "Varies",
        documents: ["Demand note", "Bank deposit slip"],
        instructions:
          "Allow the survey team access. Pay only the official security deposit and connection charges printed on the company’s demand note through the nominated bank.",
      }),
      step({
        key: "meter-install",
        title: "Meter installation and commissioning",
        summary: "The company installs the meter when payment clears and materials are available.",
        mode: "person",
        fee: "Included in paid charges",
        duration: "Half day",
        documents: ["Payment clearance", "NID"],
        instructions:
          "Be present for meter installation. Keep the consumer number and bill book for future payments.",
      }),
    ],
  },

  "electricity-connection": {
    title: "Apply for a new electricity connection",
    bnTitle: "নতুন বিদ্যুৎ সংযোগ",
    sourceUrl: "https://www.desco.org.bd",
    sourceLabel: "DESCO / BREB / area utility",
    estimatedRemaining: "7–30 working days",
    totalFeeLabel: "By load",
    summaryDocuments: ["NID", "Holding tax or rent deed", "Wiring certificate", "Load declaration", "Passport photos"],
    feeChoices: [],
    steps: [
      step({
        key: "identify-utility",
        title: "Identify DESCO, DPDC, BREB or your rural PBS",
        summary: "Connection charges depend on sanctioned load and utility.",
        mode: "online",
        fee: "Free",
        duration: "10 minutes",
        tip: "Never pay contractors claiming they can “fix” a meter without an official demand note.",
        documents: ["Service address"],
        instructions:
          "Confirm which distribution company covers your address. Use that utility’s new-connection desk or e-service portal.",
      }),
      step({
        key: "wiring-certificate",
        title: "Complete house wiring and obtain a certificate",
        summary: "Licensed wiring and an inspection certificate are required.",
        mode: "person",
        fee: "Electrician charges",
        duration: "Several days",
        documents: ["Wiring certificate", "Load list"],
        instructions:
          "Hire a licensed electrician, finish internal wiring, and collect the wiring/test certificate stating the requested load in kW.",
      }),
      step({
        key: "apply-pay",
        title: "Apply and pay connection charges",
        summary: "Submit the form and pay the utility’s demand note.",
        mode: "person",
        fee: "As per load schedule",
        duration: "1–2 hours to file",
        documents: ["NID", "Holding tax / rent deed", "Wiring certificate", "Photos"],
        instructions:
          "Submit the new-connection application with identity and premises papers. Pay security and connection fees only against the official money receipt or online challan.",
      }),
      step({
        key: "meter-energise",
        title: "Meter installation and energising",
        summary: "The utility installs the meter after technical clearance.",
        mode: "person",
        fee: "Included",
        duration: "Half day",
        documents: ["Payment receipt", "Application stub"],
        instructions:
          "Be available for meter installation. Register for e-billing and keep the consumer number safe.",
      }),
    ],
  },

  "document-attestation": {
    title: "Attest documents at the Ministry of Foreign Affairs",
    bnTitle: "পররাষ্ট্র মন্ত্রণালয়ে সত্যায়ন / অ্যাপোস্টিল",
    sourceUrl: "https://www.mygov.bd",
    sourceLabel: "myGov / MoFA attestation",
    estimatedRemaining: "5 working days",
    totalFeeLabel: "Free–৳200/page",
    summaryDocuments: ["Notarised scan of the document", "NID", "myGov account"],
    feeChoices: [
      "Free (NID, passport, birth, marriage and many civil papers)",
      "৳200 per page (board/university academic certificates for study abroad)",
    ],
    steps: [
      step({
        key: "notarise",
        title: "Notarise the document to be attested",
        summary: "MoFA usually needs a notarised scan, not always the wet-ink original upload.",
        mode: "person",
        fee: "Notary fee",
        duration: "1–2 hours",
        tip: "Academic certificates for students going abroad: ৳200 per page online; many civil documents are free per MoFA citizen charter.",
        documents: ["Original certificate", "Notarised copy"],
        instructions:
          "Get a notary public to notarise the document (and prior attestations from board/university or ministry if MoFA’s checklist requires them).",
      }),
      step({
        key: "mygov-apply",
        title: "Apply on myGov for MoFA attestation / apostille",
        summary: "Create a myGov account and choose the matching attestation service.",
        mode: "online",
        fee: "Free or ৳200/page",
        duration: "20–40 minutes",
        documents: ["JPEG/PNG scan", "NID"],
        instructions:
          "Register at mygov.bd, select the correct MoFA attestation service, fill the form, upload the scan in the allowed format, and pay online if the document type is chargeable.",
      }),
      step({
        key: "track-download",
        title: "Track SMS and download the apostille",
        summary: "When MoFA finishes, download the apostille from myGov.",
        mode: "online",
        fee: "Included",
        duration: "5 working days typical",
        documents: ["myGov tracking number"],
        instructions:
          "Wait for the SMS. Download the apostille PDF from your myGov dashboard. For some destinations you may still need an extra consular counter step — check MoFA’s A/B country lists.",
      }),
    ],
  },

  "police-clearance": {
    title: "Obtain a police clearance certificate",
    bnTitle: "পুলিশ ক্লিয়ারেন্স সনদ",
    sourceUrl: "https://pcc.police.gov.bd",
    sourceLabel: "Bangladesh Police PCC portal",
    estimatedRemaining: "10–21 working days",
    totalFeeLabel: "৳1,500",
    summaryDocuments: ["Valid passport", "NID or birth certificate", "Passport photo", "Address proof if needed"],
    feeChoices: [],
    steps: [
      step({
        key: "check-pcc-rules",
        title: "Read PCC eligibility and address rules",
        summary: "Passport must remain valid for at least three months.",
        mode: "online",
        fee: "Free",
        duration: "15 minutes",
        tip: "Government fee is ৳1,500 to challan code 1-7301-0001-2681 (or online card with gateway charge).",
        documents: ["Passport", "Present address proof"],
        instructions:
          "Confirm on pcc.police.gov.bd that your present address falls under the same district/metropolitan jurisdiction rules stated on the portal.",
      }),
      step({
        key: "register-apply",
        title: "Register and fill the online PCC application",
        summary: "Create an account and complete personal and address pages.",
        mode: "online",
        fee: "Free to draft",
        duration: "30–45 minutes",
        documents: ["Passport bio page", "Address page", "Photo"],
        instructions:
          "Register, log in, open Apply, and enter personal details plus present and permanent addresses. Upload only the documents the portal lists.",
      }),
      step({
        key: "pay-1500",
        title: "Pay the ৳1,500 PCC fee",
        summary: "Pay by treasury challan or online card payment.",
        mode: "online",
        fee: "৳1,500",
        duration: "15–30 minutes",
        tip: "Sonali Bank / Bangladesh Bank challan code: 1-7301-0001-2681.",
        documents: ["Challan or online receipt"],
        instructions:
          "Pay ৳1,500 via treasury challan at Sonali Bank or Bangladesh Bank using code 1-7301-0001-2681, or pay by card on the portal and keep the receipt.",
      }),
      step({
        key: "submit-track",
        title: "Submit and track the certificate",
        summary: "Submit after payment and track until Special Branch issues the PCC.",
        mode: "online",
        fee: "Included",
        duration: "10–21 working days typical",
        documents: ["Application number"],
        instructions:
          "Finalise submission on the portal and track status online. Download or collect the certificate only through the official channel shown in your account.",
      }),
    ],
  },
};

await db.connect();
try {
  let created = 0;
  let updated = 0;
  let skipped = 0;
  for (const [slug, raw] of Object.entries(GUIDES)) {
    const parsed = parseWalkthroughDraft({
      slug,
      intro: INTRO,
      bnIntro: BN_INTRO,
      ...raw,
    });
    if (!parsed.ok) throw new Error(`${slug}: ${parsed.error}`);
    const guide = parsed.data;

    const {
      rows: [service],
    } = await db.query(
      `SELECT f.department FROM "Service" s
       JOIN "ServiceForm" f ON f.slug = s.slug
       WHERE s.slug = $1 AND s.archived = false`,
      [slug],
    );
    if (!service) {
      console.log("skip (no service)", slug);
      skipped += 1;
      continue;
    }

    const existing = await db.query(`SELECT slug FROM "Walkthrough" WHERE slug = $1`, [slug]);
    const params = [
      slug,
      service.department,
      guide.title,
      guide.bnTitle,
      guide.intro,
      guide.bnIntro,
      guide.sourceUrl,
      guide.sourceLabel,
      guide.estimatedRemaining,
      guide.totalFeeLabel,
      JSON.stringify(guide.summaryDocuments),
      JSON.stringify(guide.feeChoices),
      JSON.stringify(guide.steps),
    ];

    if (existing.rowCount) {
      await db.query(
        `UPDATE "Walkthrough" SET
          department = $2, title = $3, "bnTitle" = $4, intro = $5, "bnIntro" = $6,
          "sourceUrl" = $7, "sourceLabel" = $8, "estimatedRemaining" = $9, "totalFeeLabel" = $10,
          "summaryDocuments" = $11::jsonb, "feeChoices" = $12::jsonb, steps = $13::jsonb,
          "updatedAt" = now()
         WHERE slug = $1`,
        params,
      );
      updated += 1;
      console.log("updated", slug);
    } else {
      await db.query(
        `INSERT INTO "Walkthrough"
          (slug, department, title, "bnTitle", intro, "bnIntro", "sourceUrl", "sourceLabel",
           "estimatedRemaining", "totalFeeLabel", "summaryDocuments", "feeChoices", steps, "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb, now())`,
        params,
      );
      created += 1;
      console.log("created", slug);
    }
  }
  console.log({ created, updated, skipped, existingGuidesLeftAlone: ["e-passport", "driving-licence"] });
} finally {
  await db.end();
}

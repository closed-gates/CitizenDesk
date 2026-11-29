// MODEL: the application forms CitizenDesk helps citizens fill in. Each mirrors the official form
// field for field, so a citizen can copy their answers into the government portal.
// Before changing a form, re-check its `source` and update `checkedOn`.
import type { Field, FormDefinition } from "./application-form";

const DIVISIONS = ["Barishal", "Chattogram", "Dhaka", "Khulna", "Mymensingh", "Rajshahi", "Rangpur", "Sylhet"];
const GENDERS = ["Female", "Male", "Other"];
const RELIGIONS = ["Islam", "Hinduism", "Buddhism", "Christianity", "Other"];
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const YES_NO = ["No", "Yes"];

// The address block the e-Passport form uses (district, police station, post office, ...).
const passportAddress = (prefix: string, withCountry = false): Field[] => [
  ...(withCountry ? [{ key: `${prefix}Country`, label: "Country", type: "text" as const, required: true }] : []),
  { key: `${prefix}District`, label: "District", type: "text", required: true },
  { key: `${prefix}PoliceStation`, label: "Police station", type: "text", required: true },
  { key: `${prefix}PostOffice`, label: "Post office", type: "text", required: true },
  { key: `${prefix}PostalCode`, label: "Postal code", type: "text", required: true },
  { key: `${prefix}Village`, label: "City, village or house", type: "text", required: true },
  { key: `${prefix}Road`, label: "Road, block or sector", type: "text", required: true },
];

// The address block used by the NID and driving licence forms (division down to village).
const localAddress = (prefix: string): Field[] => [
  { key: `${prefix}Division`, label: "Division", type: "select", options: DIVISIONS, required: true },
  { key: `${prefix}District`, label: "District", type: "text", required: true },
  { key: `${prefix}Upazila`, label: "Upazila or thana", type: "text", required: true },
  { key: `${prefix}Union`, label: "Union, pourashava or ward", type: "text", required: true },
  { key: `${prefix}PostOffice`, label: "Post office", type: "text", required: true },
  { key: `${prefix}PostalCode`, label: "Postal code", type: "text", required: true },
  { key: `${prefix}Village`, label: "Village, road or house", type: "text", required: true },
];

export const FORMS: FormDefinition[] = [
  {
    slug: "e-passport",
    title: "e-Passport application",
    department: "Department of Immigration and Passports",
    summary: "New or re-issue. Fill it in and submit it; the passport office reviews it and tells you what comes next.",
    source: {
      url: "https://www.epassport.gov.bd/api/v1/registrations/download-offline-form",
      label: "Official e-Passport application form (Department of Immigration and Passports)",
      official: true,
      checkedOn: "2026-11-22",
    },
    documentsSource: {
      url: "https://www.epassport.gov.bd/api/v1/registrations/download-offline-form",
      label:
        "the List of Attachments on the official e-Passport application form, with case rules from the Bangladesh High Commission London and Consulate General New York pages",
      official: true,
    },
    documents: [
      {
        key: "nid",
        name: "National ID card",
        detail: "Clear scan or photo of both sides",
        required: true,
        when: { applicationFor: ["Myself"] },
      },
      {
        key: "birthCertificate",
        name: "Online birth registration certificate",
        detail: "The 17-digit, English version. Needed for applicants under 18",
        required: true,
        when: { applicationFor: ["My child (minor)"] },
      },
      {
        key: "parentsNid",
        name: "Parents' National ID cards",
        detail: "Both parents, in one file. The parents' details on the form must match them",
        required: true,
        when: { applicationFor: ["My child (minor)"] },
      },
      {
        key: "previousPassport",
        name: "Previous passport",
        detail: "The data page",
        required: true,
        when: { applicationType: ["Re-issue"] },
      },
      {
        key: "gdCopy",
        name: "Police general diary (G.D.) copy",
        detail: "The report of the lost or stolen passport. Bring the original to the office",
        required: true,
        when: { reissueReason: ["Lost or stolen"] },
      },
      {
        key: "marriageCertificate",
        name: "Marriage certificate",
        detail: "Registered marriage certificate, to record your spouse's name",
        required: true,
        when: { maritalStatus: ["Married"] },
      },
      {
        key: "divorceOrDeathCertificate",
        name: "Divorce certificate or spouse's death certificate",
        detail: "Only if your marital status changed since your last passport",
        required: false,
        when: { maritalStatus: ["Divorced", "Widowed"] },
      },
      {
        key: "goNoc",
        name: "Government order (GO) or no-objection certificate (NOC)",
        detail: "From your employer, as named in the Official and diplomatic passports section",
        required: true,
        when: { passportType: ["Official", "Diplomatic"] },
      },
      {
        key: "policeClearance",
        name: "Pre-police clearance certificate",
        detail: "Only if you already have one",
        required: false,
      },
    ],
    sections: [
      {
        title: "Application",
        note: "For a re-issue with no changes to your details, only this section and Personal information are needed.",
        fields: [
          {
            key: "applicationType",
            label: "Application type",
            type: "select",
            options: ["New", "Re-issue"],
            required: true,
          },
          { key: "passportOffice", label: "Passport office or Bangladesh mission", type: "text", required: true },
          {
            key: "passportType",
            label: "Passport type",
            type: "select",
            options: ["Ordinary", "Official", "Diplomatic"],
            required: true,
          },
          { key: "pages", label: "Number of pages", type: "select", options: ["48", "64"], required: true },
          {
            key: "validity",
            label: "Duration of passport",
            type: "select",
            options: ["5 years", "10 years"],
            required: true,
          },
          {
            key: "delivery",
            label: "Type of delivery",
            type: "select",
            options: ["Regular", "Express", "Super express"],
            required: true,
          },
          {
            key: "applicationFor",
            label: "Passport application for",
            type: "select",
            options: ["Myself", "My child (minor)"],
            required: true,
          },
          {
            key: "previousPassportNo",
            label: "Previous passport number",
            type: "text",
            showWhen: { applicationType: ["Re-issue"] },
            required: true,
          },
          {
            key: "previousIssueDate",
            label: "Previous passport date of issue",
            type: "date",
            showWhen: { applicationType: ["Re-issue"] },
          },
          {
            key: "previousExpiryDate",
            label: "Previous passport date of expiry",
            type: "date",
            showWhen: { applicationType: ["Re-issue"] },
          },
          {
            key: "reissueReason",
            label: "Reason for re-issue",
            type: "select",
            options: ["Expired or about to expire", "Change of information", "Lost or stolen"],
            showWhen: { applicationType: ["Re-issue"] },
            required: true,
          },
        ],
      },
      {
        title: "Personal information",
        note: "Write everything exactly as it appears on your National ID or birth registration certificate.",
        fields: [
          { key: "fullName", label: "Full name", type: "text", required: true },
          { key: "givenName", label: "Given name", type: "text", hint: "First part of your name" },
          { key: "surname", label: "Surname", type: "text", required: true, hint: "Last part of your name" },
          { key: "dateOfBirth", label: "Date of birth", type: "date", required: true },
          { key: "countryOfBirth", label: "Country of birth", type: "text", required: true },
          { key: "districtOfBirth", label: "District of birth", type: "text", required: true },
          { key: "placeOfBirth", label: "Place of birth", type: "text", required: true },
          { key: "gender", label: "Gender", type: "select", options: GENDERS, required: true },
          { key: "religion", label: "Religion", type: "select", options: RELIGIONS, required: true },
          { key: "nidNumber", label: "National ID number", type: "text", hint: "Applicants 18 or older" },
          {
            key: "birthRegistrationNo",
            label: "Birth registration number",
            type: "text",
            hint: "17 digits, required for minors",
          },
          {
            key: "citizenshipType",
            label: "Type of citizenship",
            type: "select",
            options: ["By birth", "By descent"],
            required: true,
          },
          { key: "dualCitizenship", label: "Dual citizenship", type: "select", options: YES_NO, required: true },
          {
            key: "otherCitizenshipCountry",
            label: "Country of other citizenship",
            type: "text",
            showWhen: { dualCitizenship: ["Yes"] },
            required: true,
          },
          {
            key: "foreignPassportNo",
            label: "Foreign passport number",
            type: "text",
            showWhen: { dualCitizenship: ["Yes"] },
          },
          {
            key: "maritalStatus",
            label: "Marital status",
            type: "select",
            options: ["Single", "Married", "Divorced", "Widowed"],
            required: true,
          },
          { key: "profession", label: "Profession", type: "text", required: true },
          { key: "contactNo", label: "Contact number", type: "tel", required: true },
          { key: "email", label: "Email", type: "email" },
        ],
      },
      {
        title: "Official and diplomatic passports",
        showWhen: { passportType: ["Official", "Diplomatic"] },
        fields: [
          {
            key: "goNocType",
            label: "GO, NOC or other document",
            type: "select",
            options: ["GO", "NOC", "Other"],
            required: true,
          },
          { key: "goIssuingAuthority", label: "Issuing authority", type: "text", required: true },
          { key: "goReferenceNo", label: "Reference number", type: "text", required: true },
          { key: "goDate", label: "Date of the document", type: "date", required: true },
          { key: "retirementDate", label: "Date of retirement", type: "date" },
        ],
      },
      { title: "Permanent address", note: "Must be in Bangladesh.", fields: passportAddress("permanent") },
      { title: "Present address (Bangladesh or abroad)", fields: passportAddress("present", true) },
      {
        title: "Parents",
        note: "Give each parent's National ID number, or their birth registration number if they have no NID.",
        fields: [
          { key: "fatherName", label: "Father's name", type: "text", required: true },
          { key: "fatherNid", label: "Father's National ID number", type: "text" },
          { key: "fatherBrn", label: "Father's birth registration number", type: "text" },
          { key: "fatherNationality", label: "Father's nationality", type: "text", required: true },
          { key: "fatherProfession", label: "Father's profession", type: "text", required: true },
          { key: "motherName", label: "Mother's name", type: "text", required: true },
          { key: "motherNid", label: "Mother's National ID number", type: "text" },
          { key: "motherBrn", label: "Mother's birth registration number", type: "text" },
          { key: "motherNationality", label: "Mother's nationality", type: "text", required: true },
          { key: "motherProfession", label: "Mother's profession", type: "text", required: true },
        ],
      },
      {
        title: "Legal guardian",
        note: "Only if you hold a legal guardianship certificate from the Ministry of Home Affairs.",
        fields: [
          { key: "guardianName", label: "Legal guardian's name", type: "text" },
          { key: "guardianNationality", label: "Legal guardian's nationality", type: "text" },
          { key: "guardianProfession", label: "Legal guardian's profession", type: "text" },
          { key: "guardianOrderNo", label: "Home Ministry order number", type: "text" },
        ],
      },
      {
        title: "Spouse",
        showWhen: { maritalStatus: ["Married"] },
        fields: [
          { key: "spouseName", label: "Spouse's name", type: "text", required: true },
          { key: "spouseNid", label: "Spouse's National ID number", type: "text" },
          { key: "spouseNationality", label: "Spouse's nationality", type: "text", required: true },
          { key: "spouseProfession", label: "Spouse's profession", type: "text" },
        ],
      },
      {
        title: "Emergency contact",
        fields: [
          { key: "emergencyName", label: "Name", type: "text", required: true },
          { key: "emergencyRelationship", label: "Relationship to you", type: "text", required: true },
          ...passportAddress("emergency", true),
          { key: "emergencyContactNo", label: "Contact number", type: "tel", required: true },
          { key: "emergencyEmail", label: "Email", type: "email" },
        ],
      },
      {
        title: "Lost or stolen passport",
        showWhen: { reissueReason: ["Lost or stolen"] },
        fields: [
          {
            key: "gdNumber",
            label: "G.D. number",
            type: "text",
            required: true,
            hint: "From the police station where you reported it",
          },
          { key: "gdDate", label: "G.D. date", type: "date", required: true },
          { key: "gdPoliceStation", label: "Police station", type: "text", required: true },
          { key: "gdDistrict", label: "District of the police station", type: "text", required: true },
        ],
      },
      {
        title: "Pre-police clearance",
        note: "Only if you already have a pre-police clearance certificate.",
        fields: [
          { key: "policeClearanceRef", label: "Reference number", type: "text" },
          { key: "policeClearanceDate", label: "Date", type: "date" },
          { key: "policeClearanceStation", label: "Police station", type: "text" },
          { key: "policeClearanceDistrict", label: "District of the police station", type: "text" },
        ],
      },
      {
        title: "Fee payment",
        note: "Only if you paid the fee at a bank. Online payments are recorded by the portal.",
        fields: [
          { key: "bankName", label: "Bank name", type: "text" },
          { key: "paidAmount", label: "Paid amount (Tk)", type: "text" },
          { key: "paymentDate", label: "Payment date", type: "date" },
          { key: "paymentReference", label: "Payment reference number", type: "text" },
        ],
      },
    ],
  },
  {
    slug: "national-id",
    title: "National ID (NID) registration",
    department: "National Identity Registration Wing",
    summary:
      "New voter and NID registration. Fill it in and submit it; the NID wing reviews it and tells you what comes next.",
    source: {
      url: "https://unb.com.bd/category/Bangladesh/smart-nid-card-in-bangladesh-online-application-process-documents-needed-fees/101916",
      label:
        "UNB guide to the online NID application. Name, birth, parent and spouse fields also match the official NID Form-6 (services.nidw.gov.bd); the official Form-2 could not be reached",
      official: false,
      checkedOn: "2026-11-22",
    },
    documentsSource: {
      url: "https://services.nidw.gov.bd/nid-pub/faq?tab=faq-register",
      label: "the new voter registration FAQ on the official NID portal (Bangladesh Election Commission)",
      official: true,
    },
    documents: [
      {
        key: "birthCertificate",
        name: "Birth registration certificate",
        detail: "Proof of your age and name",
        required: true,
      },
      {
        key: "proofOfResidence",
        name: "Utility bill, house rent receipt or holding tax receipt",
        detail: "Proof that you live in the voter area you chose",
        required: true,
      },
      { key: "ssc", name: "SSC or equivalent certificate", detail: "If you have one", required: false },
      {
        key: "passportDlTin",
        name: "Passport, driving licence or TIN certificate",
        detail: "If you have one",
        required: false,
      },
      { key: "parentsNid", name: "Parents' National ID cards", detail: "Where they have one", required: false },
      {
        key: "spouseNid",
        name: "Spouse's National ID card",
        detail: "Where your spouse has one",
        required: false,
        when: { maritalStatus: ["Married"] },
      },
      {
        key: "citizenshipCertificate",
        name: "Citizenship certificate",
        detail: "Where applicable, from your union parishad or ward",
        required: false,
      },
    ],
    sections: [
      {
        title: "Personal information",
        note: "Use the spelling on your birth registration certificate.",
        fields: [
          { key: "nameBangla", label: "Full name in Bangla", type: "text", required: true },
          { key: "nameEnglish", label: "Full name in English", type: "text", required: true },
          { key: "dateOfBirth", label: "Date of birth", type: "date", required: true },
          {
            key: "birthRegistrationNo",
            label: "Birth registration number",
            type: "text",
            required: true,
            hint: "17 digits",
          },
          { key: "gender", label: "Gender", type: "select", options: GENDERS, required: true },
          { key: "bloodGroup", label: "Blood group", type: "select", options: BLOOD_GROUPS },
          { key: "fatherName", label: "Father's name", type: "text", required: true },
          { key: "fatherNid", label: "Father's NID number", type: "text", hint: "Or his voter number" },
          { key: "fatherDeathYear", label: "Year of father's death", type: "text", hint: "Only if he has died" },
          { key: "motherName", label: "Mother's name", type: "text", required: true },
          { key: "motherNid", label: "Mother's NID number", type: "text", hint: "Or her voter number" },
          { key: "motherDeathYear", label: "Year of mother's death", type: "text", hint: "Only if she has died" },
          {
            key: "maritalStatus",
            label: "Marital status",
            type: "select",
            options: ["Single", "Married", "Divorced", "Widowed"],
            required: true,
          },
          {
            key: "spouseName",
            label: "Spouse's name",
            type: "text",
            showWhen: { maritalStatus: ["Married"] },
            required: true,
          },
          { key: "spouseNid", label: "Spouse's NID number", type: "text", showWhen: { maritalStatus: ["Married"] } },
        ],
      },
      {
        title: "Other information",
        fields: [
          { key: "education", label: "Educational qualification", type: "text", required: true },
          { key: "occupation", label: "Occupation", type: "text", required: true },
          { key: "religion", label: "Religion", type: "select", options: RELIGIONS, required: true },
          { key: "disability", label: "Disability", type: "text", hint: "Leave empty if none" },
          {
            key: "identificationMark",
            label: "Identification mark",
            type: "text",
            hint: "A visible mark, such as a scar on the left hand",
          },
          {
            key: "mobile",
            label: "Mobile number",
            type: "tel",
            required: true,
            hint: "The Upazila election office may call this number",
          },
          { key: "telephone", label: "Telephone number", type: "tel" },
          { key: "tin", label: "TIN number", type: "text" },
          { key: "drivingLicenceNo", label: "Driving licence number", type: "text" },
          { key: "passportNo", label: "Passport number", type: "text" },
        ],
      },
      { title: "Present address", fields: localAddress("present") },
      {
        title: "Permanent address",
        fields: [
          {
            key: "permanentSame",
            label: "Same as present address?",
            type: "select",
            options: ["Yes", "No"],
            required: true,
          },
          ...localAddress("permanent").map((field) => ({ ...field, showWhen: { permanentSame: ["No"] } })),
        ],
      },
      {
        title: "Voter area",
        fields: [
          {
            key: "voterArea",
            label: "Voter area",
            type: "text",
            required: true,
            hint: "The village or mohalla where you want to be on the voter list",
          },
        ],
      },
    ],
  },
  {
    slug: "driving-licence",
    title: "Driving licence (learner and smart card)",
    department: "Bangladesh Road Transport Authority (BRTA)",
    summary:
      "One application for the learner licence and the smart card licence. BRTA reviews it and tells you what comes next.",
    source: {
      url: "https://unb.com.bd/category/lifestyle/how-to-get-brta-smart-card-driving-license/121955",
      label: "UNB guide to the BRTA Service Portal application, with registration fields from bsp.brta.gov.bd",
      official: false,
      checkedOn: "2026-11-22",
    },
    documentsSource: {
      url: "https://unb.com.bd/category/lifestyle/how-to-get-brta-smart-card-driving-license/121955",
      label: "UNB's guide to the BRTA Service Portal (BRTA's own document list is behind the portal login)",
      official: false,
    },
    documents: [
      {
        key: "photo",
        name: "Passport-size photo",
        detail: "300 × 300 pixels, under 150 KB on the BRTA portal",
        required: true,
      },
      {
        key: "medicalCertificate",
        name: "Medical certificate",
        detail: "On the BRTA form, signed by a registered doctor",
        required: true,
      },
      { key: "nid", name: "National ID card", detail: "Both sides", required: true },
      { key: "education", name: "Educational certificate", detail: "At least class 8 pass", required: true },
      {
        key: "utilityBill",
        name: "Utility bill for your present address",
        detail: "Gas, electricity or water, because your address differs from your NID",
        required: true,
        when: { presentSameAsNid: ["No"] },
      },
      {
        key: "policeReport",
        name: "Police verification report",
        detail: "Only if BRTA asks for one",
        required: false,
        when: { licenceType: ["Professional"] },
      },
    ],
    sections: [
      {
        title: "Portal registration",
        note: "The BRTA Service Portal asks for these before you can apply. Your mobile number must be registered against your NID.",
        fields: [
          {
            key: "nidNumber",
            label: "National ID number",
            type: "text",
            required: true,
            hint: "If your NID has 13 digits, put your birth year in front",
          },
          { key: "dateOfBirth", label: "Date of birth", type: "date", required: true },
          { key: "mobile", label: "Mobile number", type: "tel", required: true },
        ],
      },
      {
        title: "Driving licence information",
        fields: [
          {
            key: "licenceLanguage",
            label: "Driving licence language",
            type: "select",
            options: ["Bangla", "English"],
            required: true,
          },
          {
            key: "licenceType",
            label: "Licence type",
            type: "select",
            options: ["Non-professional", "Professional"],
            required: true,
            hint: "Professional needs age 21 or older",
          },
          {
            key: "vehicleClass",
            label: "Class of motor vehicle",
            type: "select",
            options: [
              "Motorcycle",
              "Light vehicle",
              "Motorcycle and light vehicle",
              "Medium vehicle",
              "Heavy vehicle",
              "Three-wheeler",
            ],
            required: true,
          },
        ],
      },
      {
        title: "Basic information",
        note: "Your name, parents and date of birth are filled from your NID on the portal.",
        fields: [
          {
            key: "education",
            label: "Educational qualification",
            type: "text",
            required: true,
            hint: "At least class 8 pass",
          },
          { key: "bloodGroup", label: "Blood group", type: "select", options: BLOOD_GROUPS, required: true },
          { key: "occupation", label: "Occupation", type: "text", required: true },
          {
            key: "maritalStatus",
            label: "Marital status",
            type: "select",
            options: ["Single", "Married", "Divorced", "Widowed"],
            required: true,
          },
          { key: "nationality", label: "Nationality", type: "text", required: true },
          { key: "dualCitizenship", label: "Dual citizenship", type: "select", options: YES_NO, required: true },
        ],
      },
      {
        title: "Address and contact",
        fields: [
          { key: "emergencyName", label: "Emergency contact name", type: "text", required: true },
          { key: "emergencyMobile", label: "Emergency contact mobile", type: "tel", required: true },
          {
            key: "presentSameAsNid",
            label: "Is your present address the same as on your NID?",
            type: "select",
            options: ["Yes", "No"],
            required: true,
          },
          ...localAddress("present").map((field) => ({
            ...field,
            showWhen: { presentSameAsNid: ["No"] },
            hint: "You will also need a utility bill for this address",
          })),
        ],
      },
      {
        title: "Smart card delivery",
        fields: [
          {
            key: "deliveryTo",
            label: "Send the smart card to",
            type: "select",
            options: ["My present address", "Another address"],
            required: true,
          },
          {
            key: "deliveryAddress",
            label: "Delivery address",
            type: "textarea",
            showWhen: { deliveryTo: ["Another address"] },
            required: true,
          },
        ],
      },
    ],
  },
];

export const findForm = (slug: string) => FORMS.find((form) => form.slug === slug) ?? null;

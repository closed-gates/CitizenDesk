import { DEPARTMENTS } from "@/controllers/options";

// Fields shared by the sign-up form and the account-setup step shown after a first Google sign-in.

// Admin is deliberately absent: admins are promoted in the database (see AGENTS.md).
const ACCOUNT_TYPES = [
  ["CITIZEN", "Citizen", "Track applications, keep documents, pay fees and file complaints."],
  ["GOV_EMPLOYEE", "Government employee", "Manage your department's services and offices."],
];

// Wrap these in an element with class `signup-fields`: CSS shows the department block only
// while "Government employee" is picked. Required-ness is checked on the server.
export function AccountTypeFields() {
  return (
    <>
      <fieldset>
        <legend className="field-label">Account type</legend>
        <div className="mt-1.5 grid gap-2.5">
          {ACCOUNT_TYPES.map(([value, title, description]) => (
            <label
              key={value}
              className="flex cursor-pointer gap-3 rounded-[14px] border border-line-choice bg-frame px-3.5 py-3 transition-colors duration-150 has-checked:border-selected has-checked:bg-selected-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
            >
              <input
                type="radio"
                name="role"
                value={value}
                required
                defaultChecked={value === "CITIZEN"}
                className="mt-1 size-4 accent-selected outline-none"
              />
              <span>
                <span className="block font-semibold text-item">{title}</span>
                <span className="block text-sm text-secondary">{description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="employee-only space-y-4">
        <p className="rounded-xl bg-notice px-3.5 py-2.5 text-sm text-notice-ink">
          An admin reviews every government employee registration. You can log in straight away, and your department
          tools become available once you are approved.
        </p>
        <div>
          <label htmlFor="department" className="field-label">
            Department or office
          </label>
          <select id="department" name="department" defaultValue="" className="field-input">
            <option value="">Choose your department…</option>
            {DEPARTMENTS.map((department) => (
              <option key={department}>{department}</option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
}

export function PhoneField() {
  return (
    <div>
      <label htmlFor="phone" className="field-label">
        Phone number
      </label>
      <input
        id="phone"
        name="phone"
        type="tel"
        autoComplete="tel"
        required
        aria-describedby="phone-hint"
        className="field-input"
      />
      <p id="phone-hint" className="field-hint">
        For example 01712 345678
      </p>
    </div>
  );
}

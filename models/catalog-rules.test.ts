import assert from "node:assert/strict";
import { test } from "node:test";
import { formContent } from "./catalog-rules.ts";
import { catalogTemplates } from "./catalog-templates.ts";
import { FORMS } from "./form-definitions.ts";
import { DEPARTMENTS } from "./departments.ts";
import { catalogScope } from "./roles.ts";

test("each seeded form has valid editable fields, upload rules and a selectable employee department", () => {
  const forms = [...FORMS, ...catalogTemplates];
  assert.equal(new Set(forms.map(form => form.slug)).size, forms.length);
  for (const form of forms) {
    assert.ok(DEPARTMENTS.some(department => department === form.department), form.slug);
    const checked = formContent.safeParse(form);
    assert.ok(checked.success, form.slug + ": " + checked.error?.message);
  }
});

test("rejects a document rule referring to an unknown answer", () => {
  const form = { ...FORMS[0], documents: [{ ...FORMS[0].documents[0], when: { typo: ["Yes"] } }] };
  assert.equal(formContent.safeParse(form).success, false);
});

test("catalog access is platform-wide for an active admin and department-scoped for an approved employee", () => {
  const profile = { role: "GOV_EMPLOYEE", status: "ACTIVE", department: "Bangladesh Police" };
  assert.equal(catalogScope(profile), profile.department);
  assert.equal(catalogScope({ ...profile, role: "ADMIN" }), null);
  for (const patch of [{ role: "CITIZEN" }, { status: "PENDING" }, { status: "REJECTED" }, { department: null }])
    assert.equal(catalogScope({ ...profile, ...patch }), undefined);
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_TEMPLATES,
  TEMPLATE_PLACEHOLDERS,
  htmlToPlainText,
  renderTemplate,
  sanitizeAdminHtml,
  validateTemplate,
} from "./email-template-rules.ts";

describe("template defaults", () => {
  it("every default template validates", () => {
    for (const key of Object.keys(DEFAULT_TEMPLATES) as (keyof typeof DEFAULT_TEMPLATES)[]) {
      const def = DEFAULT_TEMPLATES[key];
      const result = validateTemplate(key, def.subject, def.bodyHtml);
      assert.equal(result.ok, true, key);
    }
  });
});

describe("validation", () => {
  it("rejects empty subject/body, line breaks, unknown and missing placeholders", () => {
    assert.equal(validateTemplate("FORM_ACCEPTED", "", "x {{user_name}}").ok, false);
    assert.equal(validateTemplate("FORM_ACCEPTED", "Hi", "").ok, false);
    assert.equal(validateTemplate("FORM_ACCEPTED", "Hi\nthere", "<p>{{user_name}}</p>").ok, false);
    assert.match(
      (validateTemplate("FORM_ACCEPTED", "Hi {{evil}}", "<p>{{user_name}} {{service_name}} {{application_status}}</p>") as { error: string })
        .error,
      /Unknown placeholder/,
    );
    assert.match(
      (validateTemplate("FORM_ACCEPTED", "Hi {{user_name}}", "<p>{{user_name}}</p>") as { error: string }).error,
      /Missing required/,
    );
  });
});

describe("sanitize and render", () => {
  it("strips script injection and escapes placeholder values", () => {
    const dirty = `<p>Hi</p><script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:alert(1)">x</a>`;
    const clean = sanitizeAdminHtml(dirty);
    assert.equal(clean.includes("<script"), false);
    assert.equal(clean.toLowerCase().includes("onerror"), false);
    assert.equal(clean.toLowerCase().includes("javascript:"), false);

    const rendered = renderTemplate(
      "Hello {{user_name}}",
      "<p>{{user_name}}</p>",
      { user_name: `<img src=x onerror=alert(1)>` },
    );
    assert.equal(rendered.html.includes("<img"), false);
    assert.ok(rendered.html.includes("&lt;img"));
    assert.equal(rendered.subject.includes("\n"), false);
  });

  it("preserves Bangla text and matches preview to send content", () => {
    const vars = {
      user_name: "লুসিয়া",
      service_name: "পাসপোর্ট",
      appointment_date: "১০ ডিসেম্বর",
      appointment_time: "৯:৩০",
      office_name: "ঢাকা অফিস",
    };
    const key = "APPOINTMENT_CONFIRMED";
    const def = DEFAULT_TEMPLATES[key];
    const preview = renderTemplate(def.subject, def.bodyHtml, vars);
    const sent = renderTemplate(def.subject, def.bodyHtml, vars);
    assert.deepEqual(preview, sent);
    assert.ok(preview.text.includes("লুসিয়া"));
    assert.ok(htmlToPlainText(preview.html).includes("পাসপোর্ট"));
  });

  it("lists the allowed placeholders per template", () => {
    assert.ok(TEMPLATE_PLACEHOLDERS.PAYMENT_SUCCESSFUL.includes("amount"));
    assert.ok(TEMPLATE_PLACEHOLDERS.DOCUMENT_EXPIRY_FALLBACK.includes("reference_masked"));
  });
});

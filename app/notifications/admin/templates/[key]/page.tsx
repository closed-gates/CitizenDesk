import type { Metadata } from "next";
import { loadEmailTemplateEditor } from "@/controllers/notification-admin";
import { EmailTemplateEditorView } from "@/views/email-template-editor-view";

export const metadata: Metadata = { title: "Edit email template" };
export const instant = false;

export default async function EmailTemplateEditorPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const data = await loadEmailTemplateEditor(key);
  return (
    <EmailTemplateEditorView
      name={data.name}
      email={data.email}
      template={data.template}
      placeholders={data.placeholders}
    />
  );
}

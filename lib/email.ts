// Sends one plain-text message through Resend. Missing configuration skips the send
// so a visit can still be saved on a machine that has no mail account.

export async function sendEmail(to: string, subject: string, text: string): Promise<"sent" | "skipped" | "failed"> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || process.env.RESEND_FROM;
  if (!key || !from || !to) return "skipped";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
    });
    return response.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

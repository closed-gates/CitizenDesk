import { sslcommerzSettings, validateSslPayment, querySslPayment } from "@/lib/sslcommerz";
import { findSslFeePayment, recordSslPayment, recordSslUnpaid } from "@/models/fee-payments";

export async function handleSslCallback(request: Request) {
  const settings = sslcommerzSettings();
  if (!settings) return new Response(null, { status: 503 });
  const ipn = new URL(request.url).searchParams.get("ipn") === "1";
  const form = await request.formData().catch(() => null);
  const id = form?.get("tran_id");
  const validationId = form?.get("val_id");
  if (typeof id !== "string" || !/^[a-z0-9-]{1,30}$/i.test(id)) return new Response(null, { status: 400 });

  try {
    if (typeof validationId === "string" && /^[a-z0-9_-]{1,80}$/i.test(validationId)) {
      const verified = await validateSslPayment(settings, validationId);
      if (verified.tran_id !== id) return new Response(null, { status: 400 });
      await recordSslPayment(id, verified);
    } else {
      const payment = await findSslFeePayment(id);
      if (payment?.sslSessionId && payment.status === "PENDING") {
        const verified = await querySslPayment(settings, payment.sslSessionId);
        if (verified.tran_id === id) await recordSslUnpaid(id, verified.status);
      }
    }
  } catch {
    return new Response(null, { status: 502 });
  }

  return ipn ? new Response(null, { status: 204 }) :
    Response.redirect(settings.origin + "/fees/payments/" + id, 303);
}

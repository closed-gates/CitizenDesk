const gateway = "https://sandbox.sslcommerz.com";

export function sslcommerzSettings() {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const password = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  const appUrl = URL.parse(process.env.SSLCOMMERZ_APP_URL ?? "");
  if (!storeId || !password || !appUrl || appUrl.username || appUrl.password ||
      (appUrl.protocol !== "https:" && !(appUrl.protocol === "http:" && appUrl.hostname === "localhost"))) return null;
  return { storeId, password, origin: appUrl.origin };
}

type Settings = NonNullable<ReturnType<typeof sslcommerzSettings>>;

async function requestGateway<T>(url: URL, body?: URLSearchParams): Promise<T> {
  const response = await fetch(url, {
    method: body ? "POST" : "GET", body, redirect: "error", cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("Payment gateway request failed");
  return response.json();
}

export async function createSslCheckout(settings: Settings, payment: { id: string; totalCents: number }, customer: {
  name: string; email: string; phone: string; address: string; city: string; division: string; postcode: string;
}) {
  const callback = settings.origin + "/api/payments/sslcommerz";
  const result = await requestGateway<{ status?: string; sessionkey?: string; GatewayPageURL?: string }>(
    new URL("/gwprocess/v4/api.php", gateway),
    new URLSearchParams({
      store_id: settings.storeId, store_passwd: settings.password,
      total_amount: (payment.totalCents / 100).toFixed(2), currency: "BDT", tran_id: payment.id,
      success_url: callback, fail_url: callback, cancel_url: callback, ipn_url: callback + "?ipn=1",
      cus_name: customer.name, cus_email: customer.email, cus_phone: customer.phone,
      cus_add1: customer.address, cus_city: customer.city, cus_state: customer.division, cus_postcode: customer.postcode, cus_country: "Bangladesh",
      shipping_method: "NO", product_name: "CitizenDesk government fees", product_category: "Government services",
      product_profile: "non-physical-goods",
    }),
  );
  if (result.status === "FAILED") return null;
  const url = URL.parse(result.GatewayPageURL ?? "");
  if (result.status !== "SUCCESS" || !result.sessionkey || !url || url.username || url.password ||
      ![gateway, "https://sandbox-gw.sslcommerz.com"].includes(url.origin)) throw new Error("Invalid Checkout response");
  return { sessionId: result.sessionkey, url: url.href };
}

export type SslTransaction = {
  status?: string; tran_id?: string; amount?: string; currency?: string;
  bank_tran_id?: string; risk_level?: string | number; val_id?: string;
};

function validator(settings: Settings, endpoint: string, params: Record<string, string>) {
  const url = new URL("/validator/api/" + endpoint, gateway);
  url.search = new URLSearchParams({
    ...params, store_id: settings.storeId, store_passwd: settings.password, format: "json",
  }).toString();
  return url;
}

export const validateSslPayment = (settings: Settings, id: string) =>
  requestGateway<SslTransaction>(validator(settings, "validationserverAPI.php", { val_id: id }));

export async function querySslPayment(settings: Settings, sessionId: string) {
  const result = await requestGateway<SslTransaction & { APIConnect?: string; sessionkey?: string }>(
    validator(settings, "merchantTransIDvalidationAPI.php", { sessionkey: sessionId }),
  );
  if (result.APIConnect !== "DONE" || result.sessionkey !== sessionId) throw new Error("Unable to verify the gateway session");
  return result;
}

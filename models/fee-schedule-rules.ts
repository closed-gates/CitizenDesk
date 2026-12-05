import { z } from "zod";

const amount = z.number().int().min(0).max(2147483647);
const days = z.number().int().min(1).max(3650);
export const feeScheduleSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  currency: z.literal("BDT"),
  baseCents: amount,
  expressCents: amount,
  standardMin: days,
  standardMax: days,
  expressMin: days,
  expressMax: days,
  lateShortCents: amount,
  lateLongCents: amount,
  youthPercent: z.number().int().min(0).max(100),
  youthUnder: z.number().int().min(0).max(120),
  seniorFrom: z.number().int().min(0).max(121),
  sample: z.boolean(),
}).refine(input => input.baseCents + input.expressCents + Math.max(input.lateShortCents, input.lateLongCents) <= 2147483647, {
  message: "The maximum payable total exceeds the supported amount.", path: ["baseCents"],
}).refine(input => input.standardMax >= input.standardMin, {
  message: "The standard maximum must be at least its minimum.", path: ["standardMax"],
}).refine(input => input.expressMax >= input.expressMin, {
  message: "The express maximum must be at least its minimum.", path: ["expressMax"],
}).refine(input => input.seniorFrom >= input.youthUnder, {
  message: "The senior age must be at least the youth age limit.", path: ["seniorFrom"],
});
export type FeeScheduleInput = z.infer<typeof feeScheduleSchema>;

// Decimal strings avoid silently rounding extra digits when staff enter taka.
export function takaToMinorUnits(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return NaN;
  const [whole, fraction = ""] = value.trim().split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function feeScheduleForm(data: FormData) {
  return {
    slug: data.get("slug"), currency: "BDT",
    baseCents: takaToMinorUnits(data.get("baseFee")),
    expressCents: takaToMinorUnits(data.get("expressFee")),
    lateShortCents: takaToMinorUnits(data.get("lateShortFee")),
    lateLongCents: takaToMinorUnits(data.get("lateLongFee")),
    standardMin: Number(data.get("standardMin") || NaN),
    standardMax: Number(data.get("standardMax") || NaN),
    expressMin: Number(data.get("expressMin") || NaN),
    expressMax: Number(data.get("expressMax") || NaN),
    youthPercent: Number(data.get("youthPercent") || NaN),
    youthUnder: Number(data.get("youthUnder") || NaN),
    seniorFrom: Number(data.get("seniorFrom") || NaN),
    sample: data.has("sample"),
  };
}

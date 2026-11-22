// Sign-up input rules. Only import-free modules, so `npm test` can run it directly.
import { DEPARTMENTS, type Department } from "./departments.ts";

export const SIGNUP_ROLES = ["CITIZEN", "GOV_EMPLOYEE"] as const; // ADMIN is never self-selected
export type SignupRole = (typeof SIGNUP_ROLES)[number];

export type ProfileInput = { phone: string; role: SignupRole; department: Department | null };
export type SignupInput = ProfileInput & { name: string; email: string; password: string };

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const text = (raw: Record<string, unknown>, key: string) =>
  typeof raw[key] === "string" ? (raw[key] as string).trim() : "";

// The part every account needs, whether it signed up with a password or with Google.
export function validateProfile(raw: Record<string, unknown>): Result<ProfileInput> {
  const phone = text(raw, "phone");
  const role = text(raw, "role");
  const department = text(raw, "department");

  if (phone.replace(/\D/g, "").length < 7 || !/^\+?[\d\s()-]{7,20}$/.test(phone))
    return { ok: false, error: "Enter a valid phone number, for example 01712 345678." };
  if (!SIGNUP_ROLES.includes(role as SignupRole)) return { ok: false, error: "Choose an account type." };
  if (role === "GOV_EMPLOYEE" && !DEPARTMENTS.includes(department as Department))
    return { ok: false, error: "Choose the department you work for." };

  return {
    ok: true,
    data: { phone, role: role as SignupRole, department: role === "GOV_EMPLOYEE" ? (department as Department) : null },
  };
}

export function validateSignup(raw: Record<string, unknown>): Result<SignupInput> {
  const name = text(raw, "name");
  const email = text(raw, "email").toLowerCase();
  const password = typeof raw.password === "string" ? raw.password : "";

  if (name.length < 2) return { ok: false, error: "Enter your full name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid email address." };
  const profile = validateProfile(raw);
  if (!profile.ok) return profile;
  if (password.length < 8) return { ok: false, error: "Use a password of at least 8 characters." };

  return { ok: true, data: { name, email, password, ...profile.data } };
}

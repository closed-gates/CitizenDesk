import type { Metadata } from "next";
import { SignupView } from "@/views/signup-view";
import { loadSignup } from "@/controllers/signup";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage() {
  return <SignupView departments={await loadSignup()} />;
}

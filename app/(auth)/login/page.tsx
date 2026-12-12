import type { Metadata } from "next";
import { LoginView } from "@/views/login-view";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackURL?: string }>;
}) {
  const { callbackURL } = await searchParams;
  return <LoginView callbackURL={callbackURL} />;
}

import type { Metadata } from "next";
import { loadAccountPage } from "@/controllers/account-page";
import { AccountView } from "@/views/account-view";

export const metadata: Metadata = { title: "Account | CitizenDesk" };

export default async function AccountPage() {
  const { profile } = await loadAccountPage();
  return <AccountView profile={profile} />;
}

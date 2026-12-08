import type { Metadata } from "next";
import { loadAccountPage } from "@/controllers/account-page";
import { AccountView } from "@/views/account-view";

export const metadata: Metadata = { title: "Account | CitizenDesk" };
export const instant = false;

export default async function AccountPage() {
  return <AccountView {...await loadAccountPage()} />;
}

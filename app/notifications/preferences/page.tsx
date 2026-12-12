import { redirect } from "next/navigation";

export default function NotificationPreferencesRedirect() {
  redirect("/account#notifications");
}
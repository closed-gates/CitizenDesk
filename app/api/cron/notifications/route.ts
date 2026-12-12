import { runProtectedNotificationCron } from "@/controllers/notification-cron";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return runProtectedNotificationCron(request);
}

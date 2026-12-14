import { runProtectedNotificationCron } from "@/controllers/notification-cron";

export async function POST(request: Request) {
  return runProtectedNotificationCron(request);
}

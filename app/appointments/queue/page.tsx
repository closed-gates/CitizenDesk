import { loadQueue } from "@/controllers/queue";
import { QueueView } from "@/views/queue-view";

export const metadata = { title: "Office queue" };
export const instant = false;

export default async function Page({ searchParams }: { searchParams: Promise<{ history?: string; office?: string }> }) {
  return <QueueView {...await loadQueue(searchParams)} />;
}

